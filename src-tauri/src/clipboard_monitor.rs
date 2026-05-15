use crate::storage::{ClipboardItem, Database};
use base64::{engine::general_purpose::STANDARD as B64, Engine};
use sha2::{Digest, Sha256};
use std::sync::{Arc, Mutex};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter};

pub fn start_monitor(app: AppHandle, db: Arc<Mutex<Database>>) {
    std::thread::spawn(move || {
        let mut clipboard = match arboard::Clipboard::new() {
            Ok(c) => c,
            Err(e) => {
                eprintln!("[clipboard-manager] Failed to open clipboard: {e}");
                return;
            }
        };

        let mut last_text_hash = String::new();
        let mut last_image_hash = String::new();

        loop {
            std::thread::sleep(Duration::from_millis(500));

            let now_ms = SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map(|d| d.as_millis() as i64)
                .unwrap_or(0);


            if let Ok(text) = clipboard.get_text() {
                let trimmed = text.trim();
                if !trimmed.is_empty() {
                    let hash = hash_str(trimmed);
                    if hash != last_text_hash {
                        last_text_hash = hash.clone();
                        let content_type = detect_type(trimmed);
                        let preview = make_preview(trimmed);
                        let item = ClipboardItem {
                            id: 0,
                            content_type,
                            content: trimmed.to_string(),
                            preview,
                            is_favorite: false,
                            created_at: now_ms,
                            hash,
                        };
                        store_and_emit(&item, &db, &app);
                    }
                }
            }


            if let Ok(img) = clipboard.get_image() {
                let hash = hash_bytes_fast(img.bytes.as_ref(), img.bytes.len());
                if hash != last_image_hash {
                    last_image_hash = hash.clone();
                    match encode_image_to_b64(&img) {
                        Ok(b64) => {
                            let preview = format!("Image {}×{}", img.width, img.height);
                            let item = ClipboardItem {
                                id: 0,
                                content_type: "image".to_string(),
                                content: b64,
                                preview,
                                is_favorite: false,
                                created_at: now_ms,
                                hash,
                            };
                            store_and_emit(&item, &db, &app);
                        }
                        Err(e) => eprintln!("[clipboard-manager] Image encode error: {e}"),
                    }
                }
            }
        }
    });
}

fn store_and_emit(item: &ClipboardItem, db: &Arc<Mutex<Database>>, app: &AppHandle) {
    let db_lock = db.lock().unwrap();
    match db_lock.insert_item(item) {
        Ok(Some(id)) => {
            let mut inserted = item.clone();
            inserted.id = id;
            let settings = db_lock.get_settings().unwrap_or_default();
            db_lock.prune_overflow(settings.max_history).ok();
            drop(db_lock);
            app.emit("clipboard://new-item", &inserted).ok();
        }
        _ => {}
    }
}

fn encode_image_to_b64(img: &arboard::ImageData) -> Result<String, Box<dyn std::error::Error>> {
    use image::{ImageEncoder, codecs::png::PngEncoder, ColorType};
    let mut buf = Vec::new();
    let encoder = PngEncoder::new(&mut buf);
    encoder.write_image(
        img.bytes.as_ref(),
        img.width as u32,
        img.height as u32,
        ColorType::Rgba8.into(),
    )?;
    Ok(B64.encode(&buf))
}

fn detect_type(text: &str) -> String {
    if text.starts_with("http://") || text.starts_with("https://") || text.starts_with("ftp://") {
        return "url".to_string();
    }
    if text.contains('<') && (text.contains("</") || text.contains("/>")) {
        return "html".to_string();
    }
    let mut score = 0u32;
    if text.contains("fn ") || text.contains("def ") || text.contains("function ") { score += 2; }
    if text.contains("class ") || text.contains("import ") || text.contains("use ") { score += 1; }
    if text.contains('{') && text.contains('}') { score += 2; }
    if text.contains("=>") || text.contains("->") { score += 1; }
    if text.lines().count() > 3 && text.contains(';') { score += 1; }
    if score >= 3 { return "code".to_string(); }
    "text".to_string()
}

fn make_preview(text: &str) -> String {
    if text.len() <= 200 {
        text.to_string()
    } else {
        format!("{}…", &text[..197])
    }
}

fn hash_str(s: &str) -> String {
    let mut h = Sha256::new();
    h.update(s.as_bytes());
    hex::encode(h.finalize())
}

fn hash_bytes_fast(bytes: &[u8], total_len: usize) -> String {
    let sample = bytes.len().min(2048);
    let mut h = Sha256::new();
    h.update(&bytes[..sample]);
    h.update(total_len.to_le_bytes());
    hex::encode(h.finalize())
}
