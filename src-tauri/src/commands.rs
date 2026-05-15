use crate::storage::{ClipboardItem, Database, Settings};
use std::sync::{Arc, Mutex};
use tauri::State;

pub struct DbState(pub Arc<Mutex<Database>>);

#[tauri::command]
pub fn get_history(
    state: State<DbState>,
    filter: Option<String>,
    query: Option<String>,
) -> Result<Vec<ClipboardItem>, String> {
    let db = state.0.lock().map_err(|e| e.to_string())?;
    db.get_history(filter.as_deref(), query.as_deref())
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn delete_item(state: State<DbState>, id: i64) -> Result<(), String> {
    let db = state.0.lock().map_err(|e| e.to_string())?;
    db.delete_item(id).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn toggle_favorite(state: State<DbState>, id: i64) -> Result<bool, String> {
    let db = state.0.lock().map_err(|e| e.to_string())?;
    db.toggle_favorite(id).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn copy_item(state: State<DbState>, id: i64) -> Result<(), String> {
    let db = state.0.lock().map_err(|e| e.to_string())?;
    let item = db
        .get_item_by_id(id)
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "Item not found".to_string())?;
    drop(db);
    write_to_clipboard(&item.content, &item.content_type)
}

#[tauri::command]
pub fn clear_history(state: State<DbState>, keep_favorites: bool) -> Result<(), String> {
    let db = state.0.lock().map_err(|e| e.to_string())?;
    db.clear_history(keep_favorites).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_settings(state: State<DbState>) -> Result<Settings, String> {
    let db = state.0.lock().map_err(|e| e.to_string())?;
    db.get_settings().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn save_settings(state: State<DbState>, settings: Settings) -> Result<(), String> {
    let db = state.0.lock().map_err(|e| e.to_string())?;
    db.save_settings(&settings).map_err(|e| e.to_string())
}

fn write_to_clipboard(content: &str, content_type: &str) -> Result<(), String> {
    let mut clipboard = arboard::Clipboard::new().map_err(|e| e.to_string())?;

    if content_type == "image" {
        use base64::{engine::general_purpose::STANDARD as B64, Engine};
        let png_bytes = B64.decode(content).map_err(|e| e.to_string())?;
        let img = image::load_from_memory(&png_bytes).map_err(|e| e.to_string())?;
        let rgba = img.to_rgba8();
        let (width, height) = rgba.dimensions();
        let image_data = arboard::ImageData {
            width: width as usize,
            height: height as usize,
            bytes: rgba.into_raw().into(),
        };
        clipboard.set_image(image_data).map_err(|e| e.to_string())?;
    } else {
        clipboard.set_text(content).map_err(|e| e.to_string())?;
    }

    Ok(())
}
