use crate::storage::DEFAULT_SHORTCUT;
use std::sync::Mutex;
use tauri::{AppHandle, Manager, Runtime};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut, ShortcutState};

#[derive(Default)]
pub struct Hotkey(pub Mutex<Option<Shortcut>>);

pub fn parse(text: &str) -> Result<Shortcut, String> {
    let shortcut: Shortcut = text
        .trim()
        .parse()
        .map_err(|_| format!("{text} is not a shortcut the app can use."))?;
    if shortcut.mods.is_empty() && !is_function_key(text) {
        return Err("Add Ctrl, Alt, Shift or Super, so normal typing is not caught.".into());
    }
    Ok(shortcut)
}

fn is_function_key(text: &str) -> bool {
    let key = text
        .rsplit('+')
        .next()
        .unwrap_or("")
        .trim()
        .to_ascii_uppercase();
    key.len() >= 2 && key.starts_with('F') && key[1..].chars().all(|c| c.is_ascii_digit())
}

fn bind<R: Runtime>(app: &AppHandle<R>, shortcut: Shortcut) -> Result<(), String> {
    app.global_shortcut()
        .on_shortcut(shortcut, |app, _shortcut, event| {
            if event.state() == ShortcutState::Pressed {
                crate::toggle_window(app);
            }
        })
        .map_err(|e| e.to_string())
}

pub fn install<R: Runtime>(app: &AppHandle<R>, wanted: &str) {
    let state = app.state::<Hotkey>();
    let mut current = state.0.lock().unwrap_or_else(|e| e.into_inner());
    for candidate in [wanted, DEFAULT_SHORTCUT] {
        let Ok(shortcut) = parse(candidate) else {
            eprintln!("[clipboard-manager] ignoring shortcut {candidate}: not valid");
            continue;
        };
        match bind(app, shortcut) {
            Ok(()) => {
                *current = Some(shortcut);
                return;
            }
            Err(e) => eprintln!("[clipboard-manager] could not register {candidate}: {e}"),
        }
    }
}

pub fn replace<R: Runtime>(app: &AppHandle<R>, wanted: &str) -> Result<(), String> {
    let next = parse(wanted)?;
    let state = app.state::<Hotkey>();
    let mut current = state.0.lock().unwrap_or_else(|e| e.into_inner());
    let gs = app.global_shortcut();
    if let Some(old) = *current {
        if old == next && gs.is_registered(old) {
            return Ok(());
        }
        gs.unregister(old).ok();
    }
    match bind(app, next) {
        Ok(()) => {
            *current = Some(next);
            Ok(())
        }
        Err(_) => {
            if let Some(old) = *current {
                bind(app, old).ok();
            }
            Err(format!(
                "{wanted} could not be registered. Another app may already use it."
            ))
        }
    }
}

pub fn suspend<R: Runtime>(app: &AppHandle<R>, suspended: bool) {
    let state = app.state::<Hotkey>();
    let current = state.0.lock().unwrap_or_else(|e| e.into_inner());
    let Some(shortcut) = *current else { return };
    let gs = app.global_shortcut();
    if suspended {
        gs.unregister(shortcut).ok();
    } else if !gs.is_registered(shortcut) {
        bind(app, shortcut).ok();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_the_shortcuts_the_recorder_writes() {
        for s in [
            "CommandOrControl+Shift+V",
            "Ctrl+Alt+H",
            "Super+Shift+Digit5",
            "Alt+Space",
            "F9",
            "Shift+F12",
            "Ctrl+Backquote",
        ] {
            assert!(parse(s).is_ok(), "{s}");
        }
    }

    #[test]
    fn rejects_bad_or_bare_shortcuts() {
        assert!(parse("").is_err());
        assert!(parse("Ctrl+").is_err());
        assert!(parse("Ctrl+Shift").is_err());
        assert!(parse("Hyper+V").is_err());
        assert!(parse("V").is_err());
        assert!(parse("Shift+V+B").is_err());
    }

    #[test]
    fn function_keys_alone_are_allowed() {
        assert!(is_function_key("F9"));
        assert!(is_function_key("f12"));
        assert!(!is_function_key("Fx"));
        assert!(!is_function_key("F"));
        assert!(!is_function_key("KeyF"));
    }
}
