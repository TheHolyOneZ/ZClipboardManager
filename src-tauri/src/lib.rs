mod clipboard_monitor;
mod commands;
mod concealed;
mod hotkey;
mod media;
mod storage;

use commands::DbState;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use storage::Database;
use tauri::{
    menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, Runtime, Wry,
};

pub const SUMMONED_EVENT: &str = "app://summoned";
pub const PAUSED_EVENT: &str = "capture://paused";
const TRAY_TOOLTIP: &str = "Clipboard Manager";
const TRAY_TOOLTIP_PAUSED: &str = "Clipboard Manager, capture paused";

pub struct Capture {
    paused: Arc<AtomicBool>,
    menu_item: Mutex<Option<CheckMenuItem<Wry>>>,
}

pub fn capture_paused<R: Runtime>(app: &AppHandle<R>) -> bool {
    app.state::<Capture>().paused.load(Ordering::Relaxed)
}

pub fn set_capture_paused<R: Runtime>(app: &AppHandle<R>, paused: bool) {
    let capture = app.state::<Capture>();
    capture.paused.store(paused, Ordering::Relaxed);
    if let Some(item) = capture
        .menu_item
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .as_ref()
    {
        item.set_checked(paused).ok();
    }
    if let Some(tray) = app.tray_by_id("main") {
        tray.set_tooltip(Some(if paused {
            TRAY_TOOLTIP_PAUSED
        } else {
            TRAY_TOOLTIP
        }))
        .ok();
    }
    app.emit(PAUSED_EVENT, paused).ok();
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let db = Arc::new(Mutex::new(
        Database::open().expect("Failed to open database"),
    ));
    let paused = Arc::new(AtomicBool::new(false));
    let db_setup = Arc::clone(&db);
    let paused_monitor = Arc::clone(&paused);

    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .manage(DbState(Arc::clone(&db)))
        .manage(Capture {
            paused,
            menu_item: Mutex::new(None),
        })
        .manage(hotkey::Hotkey::default())
        .setup(move |app| {
            let settings = db_setup
                .lock()
                .unwrap_or_else(|e| e.into_inner())
                .get_settings()
                .unwrap_or_default();

            build_tray(app)?;
            hotkey::install(app.handle(), &settings.shortcut);

            if let Some(window) = app.get_webview_window("main") {
                if !settings.start_minimized {
                    window.show().ok();
                    window.set_focus().ok();
                }
            }

            clipboard_monitor::start_monitor(
                app.handle().clone(),
                db_setup.clone(),
                paused_monitor.clone(),
            );
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_history,
            commands::get_counts,
            commands::delete_item,
            commands::restore_items,
            commands::purge_trash,
            commands::toggle_favorite,
            commands::copy_item,
            commands::clear_history,
            commands::get_settings,
            commands::save_settings,
            commands::suspend_shortcut,
            commands::get_capture_paused,
            commands::set_capture_paused,
            commands::get_data_path,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

fn build_tray(app: &tauri::App) -> tauri::Result<()> {
    let show = MenuItem::with_id(app, "show", "Show or hide", true, None::<&str>)?;
    let pause = CheckMenuItem::with_id(app, "pause", "Pause capture", true, false, None::<&str>)?;
    let separator = PredefinedMenuItem::separator(app)?;
    let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&show, &pause, &separator, &quit])?;
    *app.state::<Capture>()
        .menu_item
        .lock()
        .unwrap_or_else(|e| e.into_inner()) = Some(pause);

    let mut tray = TrayIconBuilder::with_id("main")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .tooltip(TRAY_TOOLTIP)
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                toggle_window(tray.app_handle());
            }
        })
        .on_menu_event(|app, event| match event.id.as_ref() {
            "quit" => app.exit(0),
            "show" => toggle_window(app),
            "pause" => set_capture_paused(app, !capture_paused(app)),
            _ => {}
        });
    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }
    tray.build(app)?;
    Ok(())
}

pub(crate) fn toggle_window<R: Runtime>(app: &AppHandle<R>) {
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    let visible = window.is_visible().unwrap_or(false);
    let minimized = window.is_minimized().unwrap_or(false);
    if visible && !minimized {
        window.hide().ok();
    } else {
        window.unminimize().ok();
        window.show().ok();
        window.set_focus().ok();
        app.emit(SUMMONED_EVENT, ()).ok();
    }
}
