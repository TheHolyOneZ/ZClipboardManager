use crate::storage::{Counts, Database, HistoryEntry, HistoryQuery, Settings};
use std::sync::{Arc, Mutex, MutexGuard};
use tauri::{AppHandle, State};

pub struct DbState(pub Arc<Mutex<Database>>);

impl DbState {
    fn lock(&self) -> MutexGuard<'_, Database> {
        self.0.lock().unwrap_or_else(|e| e.into_inner())
    }
}

fn err(e: impl std::fmt::Display) -> String {
    e.to_string()
}

#[tauri::command]
pub fn get_history(
    state: State<DbState>,
    filter: Option<String>,
    query: Option<String>,
    offset: Option<u32>,
    limit: Option<u32>,
) -> Result<Vec<HistoryEntry>, String> {
    let db = state.lock();
    let mut entries = db
        .get_history(&HistoryQuery {
            filter: filter.as_deref(),
            query: query.as_deref(),
            offset: offset.unwrap_or(0),
            limit: limit.unwrap_or(100),
        })
        .map_err(err)?;
    db.fill_missing_thumbs(&mut entries);
    Ok(entries)
}

#[tauri::command]
pub fn get_counts(state: State<DbState>) -> Result<Counts, String> {
    state.lock().get_counts().map_err(err)
}

#[tauri::command]
pub fn delete_item(state: State<DbState>, id: i64) -> Result<(), String> {
    state.lock().trash_items(&[id]).map(|_| ()).map_err(err)
}

#[tauri::command]
pub fn restore_items(state: State<DbState>, ids: Vec<i64>) -> Result<usize, String> {
    state.lock().restore_items(&ids).map_err(err)
}

#[tauri::command]
pub fn purge_trash(state: State<DbState>, ids: Vec<i64>) -> Result<(), String> {
    state.lock().purge_trash(&ids).map_err(err)
}

#[tauri::command]
pub fn toggle_favorite(state: State<DbState>, id: i64) -> Result<bool, String> {
    state.lock().toggle_favorite(id).map_err(err)
}

#[tauri::command]
pub fn copy_item(state: State<DbState>, id: i64) -> Result<(), String> {
    let item = state
        .lock()
        .get_item_by_id(id)
        .map_err(err)?
        .ok_or_else(|| "That item is no longer in your history.".to_string())?;
    let mut clipboard = arboard::Clipboard::new().map_err(err)?;
    if item.content_type == "image" {
        let (width, height, rgba) = crate::media::decode_png_b64(&item.content)?;
        clipboard
            .set_image(arboard::ImageData {
                width: width as usize,
                height: height as usize,
                bytes: rgba.into(),
            })
            .map_err(err)
    } else {
        clipboard.set_text(item.content).map_err(err)
    }
}

#[tauri::command]
pub fn clear_history(state: State<DbState>, keep_favorites: bool) -> Result<Vec<i64>, String> {
    state.lock().clear_history(keep_favorites).map_err(err)
}

#[tauri::command]
pub fn get_settings(state: State<DbState>) -> Result<Settings, String> {
    state.lock().get_settings().map_err(err)
}

#[tauri::command]
pub fn save_settings(
    app: AppHandle,
    state: State<DbState>,
    settings: Settings,
) -> Result<Settings, String> {
    let settings = settings.normalized();
    crate::hotkey::replace(&app, &settings.shortcut)?;
    state.lock().save_settings(&settings).map_err(err)?;
    Ok(settings)
}

#[tauri::command]
pub fn suspend_shortcut(app: AppHandle, suspended: bool) {
    crate::hotkey::suspend(&app, suspended);
}

#[tauri::command]
pub fn get_capture_paused(app: AppHandle) -> bool {
    crate::capture_paused(&app)
}

#[tauri::command]
pub fn set_capture_paused(app: AppHandle, paused: bool) {
    crate::set_capture_paused(&app, paused);
}

#[tauri::command]
pub fn get_data_path() -> String {
    crate::storage::db_path().display().to_string()
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::{json, Value};
    use tauri::ipc::{CallbackFn, InvokeBody};
    use tauri::test::{
        get_ipc_response, mock_builder, mock_context, noop_assets, MockRuntime, INVOKE_KEY,
    };
    use tauri::webview::InvokeRequest;
    use tauri::WebviewWindow;

    fn webview() -> (
        tauri::App<MockRuntime>,
        WebviewWindow<MockRuntime>,
        Arc<Mutex<Database>>,
    ) {
        let db = Arc::new(Mutex::new(Database::open_in_memory().unwrap()));
        let app = mock_builder()
            .manage(DbState(Arc::clone(&db)))
            .invoke_handler(tauri::generate_handler![
                get_history,
                get_counts,
                delete_item,
                restore_items,
                purge_trash,
                toggle_favorite,
                clear_history
            ])
            .build(mock_context(noop_assets()))
            .unwrap();
        let webview = tauri::WebviewWindowBuilder::new(&app, "main", Default::default())
            .build()
            .unwrap();
        (app, webview, db)
    }

    fn call(webview: &WebviewWindow<MockRuntime>, cmd: &str, args: Value) -> Result<Value, Value> {
        get_ipc_response(
            webview,
            InvokeRequest {
                cmd: cmd.into(),
                callback: CallbackFn(0),
                error: CallbackFn(1),
                url: if cfg!(windows) {
                    "http://tauri.localhost"
                } else {
                    "tauri://localhost"
                }
                .parse()
                .unwrap(),
                body: InvokeBody::Json(args),
                headers: Default::default(),
                invoke_key: INVOKE_KEY.to_string(),
            },
        )
        .map(|b| b.deserialize::<Value>().unwrap())
    }

    fn seed(db: &Arc<Mutex<Database>>, texts: &[&str]) -> Vec<i64> {
        let db = db.lock().unwrap();
        texts
            .iter()
            .enumerate()
            .map(|(i, t)| {
                db.insert_item(&crate::storage::ClipboardItem {
                    id: 0,
                    content_type: "text".into(),
                    content: t.to_string(),
                    preview: t.to_string(),
                    is_favorite: false,
                    created_at: i as i64,
                    hash: crate::media::hash_text(t),
                    thumb: None,
                    width: None,
                    height: None,
                })
                .unwrap()
            })
            .collect()
    }

    #[test]
    fn clear_history_reads_the_camel_case_argument_the_frontend_sends() {
        let (_app, webview, db) = webview();
        let ids = seed(&db, &["a", "b", "c"]);
        call(&webview, "toggle_favorite", json!({ "id": ids[0] })).unwrap();
        assert!(call(&webview, "clear_history", json!({ "keep_favorites": true })).is_err());
        let cleared = call(&webview, "clear_history", json!({ "keepFavorites": true })).unwrap();
        assert_eq!(cleared, json!([ids[1], ids[2]]));
        let counts = call(&webview, "get_counts", json!({})).unwrap();
        assert_eq!(counts["all"], 1);
        assert_eq!(counts["favorites"], 1);
        call(&webview, "restore_items", json!({ "ids": cleared })).unwrap();
        assert_eq!(call(&webview, "get_counts", json!({})).unwrap()["all"], 3);
        let everything =
            call(&webview, "clear_history", json!({ "keepFavorites": false })).unwrap();
        assert_eq!(everything.as_array().unwrap().len(), 3);
    }

    #[test]
    fn history_pages_without_sending_full_content() {
        let (_app, webview, db) = webview();
        seed(&db, &["one", "two", "three"]);
        let page = call(
            &webview,
            "get_history",
            json!({ "filter": null, "query": "t", "offset": 0, "limit": 1 }),
        )
        .unwrap();
        let rows = page.as_array().unwrap();
        assert_eq!(rows.len(), 1);
        assert_eq!(rows[0]["preview"], "three");
        assert!(rows[0].get("content").is_none());
        assert!(rows[0].get("hash").is_none());
    }

    #[test]
    fn delete_then_purge_cannot_be_undone() {
        let (_app, webview, db) = webview();
        let ids = seed(&db, &["x"]);
        call(&webview, "delete_item", json!({ "id": ids[0] })).unwrap();
        call(&webview, "purge_trash", json!({ "ids": ids })).unwrap();
        assert_eq!(
            call(&webview, "restore_items", json!({ "ids": ids })).unwrap(),
            0
        );
    }
}
