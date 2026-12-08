use crate::concealed::Probe;
use crate::media;
use crate::storage::{ClipboardItem, Database};
use std::panic::{catch_unwind, AssertUnwindSafe};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter, Runtime};

pub const CHANGED_EVENT: &str = "clipboard://changed";

struct Monitor {
    clipboard: arboard::Clipboard,
    probe: Probe,
    last_text: String,
    last_image: String,
    was_paused: bool,
}

pub fn start_monitor<R: Runtime>(
    app: AppHandle<R>,
    db: Arc<Mutex<Database>>,
    paused: Arc<AtomicBool>,
) {
    std::thread::spawn(move || {
        let clipboard = match arboard::Clipboard::new() {
            Ok(c) => c,
            Err(e) => {
                eprintln!("[clipboard-manager] Failed to open clipboard: {e}");
                return;
            }
        };
        let mut monitor = Monitor {
            clipboard,
            probe: Probe::new(),
            last_text: String::new(),
            last_image: String::new(),
            was_paused: false,
        };
        loop {
            std::thread::sleep(Duration::from_millis(500));
            if paused.load(Ordering::Relaxed) {
                monitor.was_paused = true;
                continue;
            }
            let tick = catch_unwind(AssertUnwindSafe(|| monitor.tick(&app, &db)));
            if tick.is_err() {
                eprintln!("[clipboard-manager] capture step failed, carrying on");
            }
        }
    });
}

fn now_ms() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}

impl Monitor {
    fn tick<R: Runtime>(&mut self, app: &AppHandle<R>, db: &Arc<Mutex<Database>>) {
        let skip = std::mem::take(&mut self.was_paused);

        if let Ok(text) = self.clipboard.get_text() {
            if !text.trim().is_empty() {
                let hash = media::hash_text(&text);
                if hash != self.last_text {
                    self.last_text = hash.clone();
                    if !skip && !self.probe.is_concealed() {
                        let item = ClipboardItem {
                            id: 0,
                            content_type: media::detect_type(&text).to_string(),
                            preview: media::make_preview(&text),
                            content: text,
                            is_favorite: false,
                            created_at: now_ms(),
                            hash,
                            thumb: None,
                            width: None,
                            height: None,
                        };
                        store_and_emit(&item, db, app);
                    }
                }
            }
        }

        if let Ok(img) = self.clipboard.get_image() {
            if img.width == 0 || img.height == 0 {
                return;
            }
            let hash = media::hash_image(img.width, img.height, img.bytes.as_ref());
            if hash == self.last_image {
                return;
            }
            self.last_image = hash.clone();
            if skip || self.probe.is_concealed() {
                return;
            }
            let (w, h) = (img.width as u32, img.height as u32);
            match media::png_b64(w, h, img.bytes.as_ref()) {
                Ok(content) => {
                    let item = ClipboardItem {
                        id: 0,
                        content_type: "image".to_string(),
                        content,
                        preview: format!("Image {w}×{h}"),
                        is_favorite: false,
                        created_at: now_ms(),
                        hash,
                        thumb: media::thumbnail_b64(w, h, img.bytes.as_ref()),
                        width: Some(w),
                        height: Some(h),
                    };
                    store_and_emit(&item, db, app);
                }
                Err(e) => eprintln!("[clipboard-manager] Image encode error: {e}"),
            }
        }
    }
}

fn store_and_emit<R: Runtime>(item: &ClipboardItem, db: &Arc<Mutex<Database>>, app: &AppHandle<R>) {
    let db = db.lock().unwrap_or_else(|e| e.into_inner());
    match db.insert_item(item) {
        Ok(id) => {
            let max = db.get_settings().unwrap_or_default().max_history;
            db.prune_overflow(max).ok();
            drop(db);
            app.emit(CHANGED_EVENT, id).ok();
        }
        Err(e) => eprintln!("[clipboard-manager] could not store item: {e}"),
    }
}
