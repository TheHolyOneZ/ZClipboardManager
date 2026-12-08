use rusqlite::{params, params_from_iter, types::Value, Connection, OptionalExtension, Result};
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};

pub const MIN_HISTORY: u32 = 50;
pub const MAX_HISTORY: u32 = 2000;
pub const DEFAULT_SHORTCUT: &str = "CommandOrControl+Shift+V";

#[derive(Debug, Clone, PartialEq)]
pub struct ClipboardItem {
    pub id: i64,
    pub content_type: String,
    pub content: String,
    pub preview: String,
    pub is_favorite: bool,
    pub created_at: i64,
    pub hash: String,
    pub thumb: Option<String>,
    pub width: Option<u32>,
    pub height: Option<u32>,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct HistoryEntry {
    pub id: i64,
    pub content_type: String,
    pub preview: String,
    pub is_favorite: bool,
    pub created_at: i64,
    pub thumb: Option<String>,
    pub width: Option<u32>,
    pub height: Option<u32>,
}

#[derive(Debug, Clone, Default, PartialEq, Serialize)]
pub struct Counts {
    pub all: i64,
    pub text: i64,
    pub url: i64,
    pub code: i64,
    pub html: i64,
    pub image: i64,
    pub favorites: i64,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Settings {
    pub max_history: u32,
    pub shortcut: String,
    pub start_minimized: bool,
    pub hide_on_enter: bool,
    pub theme: String,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            max_history: 500,
            shortcut: DEFAULT_SHORTCUT.to_string(),
            start_minimized: false,
            hide_on_enter: false,
            theme: "system".to_string(),
        }
    }
}

impl Settings {
    pub fn normalized(mut self) -> Self {
        self.max_history = self.max_history.clamp(MIN_HISTORY, MAX_HISTORY);
        self.shortcut = self.shortcut.trim().to_string();
        if self.shortcut.is_empty() {
            self.shortcut = DEFAULT_SHORTCUT.to_string();
        }
        if !matches!(self.theme.as_str(), "system" | "light" | "dark") {
            self.theme = "system".to_string();
        }
        self
    }
}

#[derive(Debug, Default, Clone)]
pub struct HistoryQuery<'a> {
    pub filter: Option<&'a str>,
    pub query: Option<&'a str>,
    pub offset: u32,
    pub limit: u32,
}

pub struct Database {
    conn: Connection,
}

const ENTRY_COLUMNS: &str =
    "id, content_type, preview, is_favorite, created_at, thumb, width, height";

fn map_entry(row: &rusqlite::Row<'_>) -> Result<HistoryEntry> {
    Ok(HistoryEntry {
        id: row.get(0)?,
        content_type: row.get(1)?,
        preview: row.get(2)?,
        is_favorite: row.get::<_, i64>(3)? != 0,
        created_at: row.get(4)?,
        thumb: row.get(5)?,
        width: row.get(6)?,
        height: row.get(7)?,
    })
}

fn map_item(row: &rusqlite::Row<'_>) -> Result<ClipboardItem> {
    Ok(ClipboardItem {
        id: row.get(0)?,
        content_type: row.get(1)?,
        content: row.get(2)?,
        preview: row.get(3)?,
        is_favorite: row.get::<_, i64>(4)? != 0,
        created_at: row.get(5)?,
        hash: row.get(6)?,
        thumb: row.get(7)?,
        width: row.get(8)?,
        height: row.get(9)?,
    })
}

pub fn like_pattern(query: &str) -> String {
    let mut out = String::with_capacity(query.len() + 2);
    out.push('%');
    for c in query.chars() {
        if matches!(c, '\\' | '%' | '_') {
            out.push('\\');
        }
        out.push(c);
    }
    out.push('%');
    out
}

impl Database {
    pub fn open() -> Result<Self> {
        let path = db_path();
        if let Some(dir) = path.parent() {
            prepare_private_dir(dir);
        }
        prepare_private_file(&path);
        Self::with_connection(Connection::open(&path)?)
    }

    #[cfg(test)]
    pub fn open_in_memory() -> Result<Self> {
        Self::with_connection(Connection::open_in_memory()?)
    }

    fn with_connection(conn: Connection) -> Result<Self> {
        let db = Self { conn };
        db.migrate()?;
        Ok(db)
    }

    fn has_column(&self, table: &str, column: &str) -> Result<bool> {
        let mut s = self.conn.prepare(&format!("PRAGMA table_info({table})"))?;
        let names: Result<Vec<String>> = s.query_map([], |r| r.get(1))?.collect();
        Ok(names?.iter().any(|n| n == column))
    }

    fn migrate(&self) -> Result<()> {
        self.conn.execute_batch(
            "PRAGMA secure_delete = ON;
            CREATE TABLE IF NOT EXISTS clipboard_items (
                id           INTEGER PRIMARY KEY AUTOINCREMENT,
                content_type TEXT    NOT NULL,
                content      TEXT    NOT NULL,
                preview      TEXT    NOT NULL DEFAULT '',
                is_favorite  INTEGER NOT NULL DEFAULT 0,
                created_at   INTEGER NOT NULL,
                hash         TEXT    UNIQUE NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_created_at ON clipboard_items(created_at DESC);
            CREATE INDEX IF NOT EXISTS idx_favorite   ON clipboard_items(is_favorite);
            CREATE TABLE IF NOT EXISTS settings (
                key   TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );",
        )?;
        for (column, kind) in [
            ("thumb", "TEXT"),
            ("width", "INTEGER"),
            ("height", "INTEGER"),
        ] {
            if !self.has_column("clipboard_items", column)? {
                self.conn.execute(
                    &format!("ALTER TABLE clipboard_items ADD COLUMN {column} {kind}"),
                    [],
                )?;
            }
        }
        self.conn.execute_batch(
            "DROP TABLE IF EXISTS trash;
            CREATE TABLE trash AS SELECT * FROM clipboard_items WHERE 0;",
        )?;
        Ok(())
    }

    pub fn insert_item(&self, item: &ClipboardItem) -> Result<i64> {
        self.conn.query_row(
            "INSERT INTO clipboard_items
                (content_type, content, preview, is_favorite, created_at, hash, thumb, width, height)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
             ON CONFLICT(hash) DO UPDATE SET
                created_at = MAX(clipboard_items.created_at, excluded.created_at)
             RETURNING id",
            params![
                item.content_type,
                item.content,
                item.preview,
                item.is_favorite as i64,
                item.created_at,
                item.hash,
                item.thumb,
                item.width,
                item.height,
            ],
            |r| r.get(0),
        )
    }

    pub fn get_history(&self, q: &HistoryQuery<'_>) -> Result<Vec<HistoryEntry>> {
        let mut clauses: Vec<String> = Vec::new();
        let mut args: Vec<Value> = Vec::new();
        match q.filter.map(str::trim) {
            Some("favorites") => clauses.push("is_favorite = 1".into()),
            Some(kind) if !kind.is_empty() && kind != "all" => {
                args.push(Value::Text(kind.to_string()));
                clauses.push(format!("content_type = ?{}", args.len()));
            }
            _ => {}
        }
        if let Some(text) = q.query.map(str::trim).filter(|t| !t.is_empty()) {
            args.push(Value::Text(like_pattern(text)));
            let n = args.len();
            clauses.push(format!(
                "(preview LIKE ?{n} ESCAPE '\\' OR (content_type <> 'image' AND content LIKE ?{n} ESCAPE '\\'))"
            ));
        }
        let where_sql = if clauses.is_empty() {
            String::new()
        } else {
            format!("WHERE {}", clauses.join(" AND "))
        };
        let limit = q.limit.clamp(1, MAX_HISTORY);
        args.push(Value::Integer(limit as i64));
        args.push(Value::Integer(q.offset as i64));
        let sql = format!(
            "SELECT {ENTRY_COLUMNS} FROM clipboard_items {where_sql}
             ORDER BY created_at DESC, id DESC LIMIT ?{} OFFSET ?{}",
            args.len() - 1,
            args.len()
        );
        let mut s = self.conn.prepare(&sql)?;
        let rows: Result<Vec<HistoryEntry>> =
            s.query_map(params_from_iter(args), map_entry)?.collect();
        rows
    }

    pub fn fill_missing_thumbs(&self, entries: &mut [HistoryEntry]) {
        for entry in entries.iter_mut() {
            if entry.content_type != "image" || entry.thumb.is_some() {
                continue;
            }
            let Ok(Some(content)) = self
                .conn
                .query_row(
                    "SELECT content FROM clipboard_items WHERE id = ?1",
                    params![entry.id],
                    |r| r.get::<_, String>(0),
                )
                .optional()
            else {
                continue;
            };
            if let Some((thumb, w, h)) = crate::media::thumbnail_from_png_b64(&content) {
                self.conn
                    .execute(
                        "UPDATE clipboard_items SET thumb = ?1, width = ?2, height = ?3 WHERE id = ?4",
                        params![thumb, w, h, entry.id],
                    )
                    .ok();
                entry.thumb = Some(thumb);
                entry.width = Some(w);
                entry.height = Some(h);
            }
        }
    }

    pub fn get_counts(&self) -> Result<Counts> {
        let mut counts = Counts::default();
        let mut s = self
            .conn
            .prepare("SELECT content_type, COUNT(*) FROM clipboard_items GROUP BY content_type")?;
        let rows = s.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, i64>(1)?)))?;
        for row in rows {
            let (kind, n) = row?;
            counts.all += n;
            match kind.as_str() {
                "text" => counts.text = n,
                "url" => counts.url = n,
                "code" => counts.code = n,
                "html" => counts.html = n,
                "image" => counts.image = n,
                _ => {}
            }
        }
        counts.favorites = self.conn.query_row(
            "SELECT COUNT(*) FROM clipboard_items WHERE is_favorite = 1",
            [],
            |r| r.get(0),
        )?;
        Ok(counts)
    }

    pub fn get_item_by_id(&self, id: i64) -> Result<Option<ClipboardItem>> {
        self.conn
            .query_row(
                "SELECT id, content_type, content, preview, is_favorite, created_at, hash, thumb, width, height
                 FROM clipboard_items WHERE id = ?1",
                params![id],
                map_item,
            )
            .optional()
    }

    pub fn toggle_favorite(&self, id: i64) -> Result<bool> {
        self.conn.query_row(
            "UPDATE clipboard_items SET is_favorite = 1 - is_favorite WHERE id = ?1 RETURNING is_favorite",
            params![id],
            |r| Ok(r.get::<_, i64>(0)? != 0),
        )
    }

    pub fn trash_items(&self, ids: &[i64]) -> Result<usize> {
        let tx = self.conn.unchecked_transaction()?;
        let mut moved = 0;
        for id in ids {
            tx.execute(
                "INSERT INTO trash SELECT * FROM clipboard_items WHERE id = ?1",
                params![id],
            )?;
            moved += tx.execute("DELETE FROM clipboard_items WHERE id = ?1", params![id])?;
        }
        tx.commit()?;
        Ok(moved)
    }

    pub fn restore_items(&self, ids: &[i64]) -> Result<usize> {
        let tx = self.conn.unchecked_transaction()?;
        let mut restored = 0;
        for id in ids {
            restored += tx.execute(
                "INSERT OR IGNORE INTO clipboard_items SELECT * FROM trash WHERE id = ?1",
                params![id],
            )?;
            tx.execute("DELETE FROM trash WHERE id = ?1", params![id])?;
        }
        tx.commit()?;
        Ok(restored)
    }

    pub fn purge_trash(&self, ids: &[i64]) -> Result<()> {
        let tx = self.conn.unchecked_transaction()?;
        for id in ids {
            tx.execute("DELETE FROM trash WHERE id = ?1", params![id])?;
        }
        tx.commit()
    }

    pub fn clear_history(&self, keep_favorites: bool) -> Result<Vec<i64>> {
        let sql = if keep_favorites {
            "SELECT id FROM clipboard_items WHERE is_favorite = 0"
        } else {
            "SELECT id FROM clipboard_items"
        };
        let ids: Vec<i64> = {
            let mut s = self.conn.prepare(sql)?;
            let rows: Result<Vec<i64>> = s.query_map([], |r| r.get(0))?.collect();
            rows?
        };
        self.trash_items(&ids)?;
        Ok(ids)
    }

    pub fn prune_overflow(&self, max_history: u32) -> Result<usize> {
        self.conn.execute(
            "DELETE FROM clipboard_items WHERE id IN (
                SELECT id FROM clipboard_items WHERE is_favorite = 0
                ORDER BY created_at DESC, id DESC LIMIT -1 OFFSET ?1
            )",
            params![max_history.clamp(MIN_HISTORY, MAX_HISTORY) as i64],
        )
    }

    pub fn get_settings(&self) -> Result<Settings> {
        let json: Option<String> = self
            .conn
            .query_row(
                "SELECT value FROM settings WHERE key = 'settings'",
                [],
                |r| r.get(0),
            )
            .optional()?;
        Ok(json
            .and_then(|j| serde_json::from_str::<Settings>(&j).ok())
            .unwrap_or_default()
            .normalized())
    }

    pub fn save_settings(&self, settings: &Settings) -> Result<()> {
        let json = serde_json::to_string(settings).unwrap_or_default();
        self.conn.execute(
            "INSERT OR REPLACE INTO settings (key, value) VALUES ('settings', ?1)",
            params![json],
        )?;
        Ok(())
    }
}

pub fn db_path() -> PathBuf {
    data_dir().join("history.db")
}

fn prepare_private_dir(dir: &Path) {
    #[cfg(unix)]
    {
        use std::os::unix::fs::{DirBuilderExt, PermissionsExt};
        if let Some(parent) = dir.parent() {
            std::fs::create_dir_all(parent).ok();
        }
        std::fs::DirBuilder::new().mode(0o700).create(dir).ok();
        std::fs::set_permissions(dir, std::fs::Permissions::from_mode(0o700)).ok();
    }
    #[cfg(not(unix))]
    {
        std::fs::create_dir_all(dir).ok();
    }
}

fn prepare_private_file(path: &Path) {
    #[cfg(unix)]
    {
        use std::os::unix::fs::{OpenOptionsExt, PermissionsExt};
        std::fs::OpenOptions::new()
            .create(true)
            .append(true)
            .mode(0o600)
            .open(path)
            .ok();
        for suffix in ["", "-journal", "-wal", "-shm"] {
            let p = PathBuf::from(format!("{}{suffix}", path.display()));
            if p.exists() {
                std::fs::set_permissions(&p, std::fs::Permissions::from_mode(0o600)).ok();
            }
        }
    }
    #[cfg(not(unix))]
    {
        let _ = path;
    }
}

fn data_dir() -> PathBuf {
    #[cfg(target_os = "windows")]
    {
        let appdata = std::env::var("APPDATA").unwrap_or_else(|_| ".".into());
        PathBuf::from(appdata).join("clipboard-manager")
    }
    #[cfg(target_os = "macos")]
    {
        let home = std::env::var("HOME").unwrap_or_else(|_| ".".into());
        PathBuf::from(home)
            .join("Library")
            .join("Application Support")
            .join("clipboard-manager")
    }
    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    {
        let home = std::env::var("HOME").unwrap_or_else(|_| ".".into());
        PathBuf::from(home)
            .join(".local")
            .join("share")
            .join("clipboard-manager")
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn text_item(content: &str, created_at: i64) -> ClipboardItem {
        ClipboardItem {
            id: 0,
            content_type: crate::media::detect_type(content).to_string(),
            content: content.to_string(),
            preview: crate::media::make_preview(content),
            is_favorite: false,
            created_at,
            hash: crate::media::hash_text(content),
            thumb: None,
            width: None,
            height: None,
        }
    }

    fn image_item(content: &str, created_at: i64) -> ClipboardItem {
        ClipboardItem {
            id: 0,
            content_type: "image".into(),
            content: content.into(),
            preview: "Image 10×10".into(),
            is_favorite: false,
            created_at,
            hash: crate::media::hash_text(&format!("img{content}")),
            thumb: Some("thumb".into()),
            width: Some(10),
            height: Some(10),
        }
    }

    fn all(db: &Database) -> Vec<HistoryEntry> {
        db.get_history(&HistoryQuery {
            limit: 2000,
            ..Default::default()
        })
        .unwrap()
    }

    fn search(db: &Database, q: &str) -> Vec<String> {
        db.get_history(&HistoryQuery {
            query: Some(q),
            limit: 100,
            ..Default::default()
        })
        .unwrap()
        .into_iter()
        .map(|e| e.preview)
        .collect()
    }

    #[test]
    fn recopying_moves_an_item_to_the_top_without_a_duplicate() {
        let db = Database::open_in_memory().unwrap();
        let first = db.insert_item(&text_item("alpha", 1)).unwrap();
        db.insert_item(&text_item("beta", 2)).unwrap();
        let again = db.insert_item(&text_item("alpha", 3)).unwrap();
        assert_eq!(first, again);
        let list = all(&db);
        assert_eq!(list.len(), 2);
        assert_eq!(list[0].preview, "alpha");
        assert_eq!(list[0].created_at, 3);
    }

    #[test]
    fn search_skips_image_data_and_escapes_wildcards() {
        let db = Database::open_in_memory().unwrap();
        db.insert_item(&image_item("iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB", 1))
            .unwrap();
        db.insert_item(&text_item("50% off", 2)).unwrap();
        db.insert_item(&text_item("5000 items", 3)).unwrap();
        db.insert_item(&text_item("snake_case", 4)).unwrap();
        db.insert_item(&text_item("snakeXcase", 5)).unwrap();
        assert!(search(&db, "AAAA").is_empty());
        assert!(search(&db, "KGgo").is_empty());
        assert_eq!(search(&db, "0%"), vec!["50% off"]);
        assert_eq!(search(&db, "e_c"), vec!["snake_case"]);
        assert_eq!(search(&db, "image"), vec!["Image 10×10"]);
    }

    #[test]
    fn search_matches_full_text_beyond_the_preview() {
        let db = Database::open_in_memory().unwrap();
        let long = format!("{}needle", "x".repeat(500));
        db.insert_item(&text_item(&long, 1)).unwrap();
        assert_eq!(search(&db, "needle").len(), 1);
    }

    #[test]
    fn filters_and_paging() {
        let db = Database::open_in_memory().unwrap();
        for i in 0..30 {
            db.insert_item(&text_item(&format!("note {i}"), i)).unwrap();
        }
        db.insert_item(&text_item("https://example.com", 100))
            .unwrap();
        let urls = db
            .get_history(&HistoryQuery {
                filter: Some("url"),
                limit: 50,
                ..Default::default()
            })
            .unwrap();
        assert_eq!(urls.len(), 1);
        let page = db
            .get_history(&HistoryQuery {
                filter: Some("text"),
                offset: 10,
                limit: 10,
                ..Default::default()
            })
            .unwrap();
        assert_eq!(page.len(), 10);
        assert_eq!(page[0].preview, "note 19");
    }

    #[test]
    fn counts_are_totals_per_type() {
        let db = Database::open_in_memory().unwrap();
        db.insert_item(&text_item("hello", 1)).unwrap();
        db.insert_item(&text_item("world", 2)).unwrap();
        let url = db
            .insert_item(&text_item("https://example.com", 3))
            .unwrap();
        db.insert_item(&image_item("abc", 4)).unwrap();
        db.toggle_favorite(url).unwrap();
        let c = db.get_counts().unwrap();
        assert_eq!(
            c,
            Counts {
                all: 4,
                text: 2,
                url: 1,
                code: 0,
                html: 0,
                image: 1,
                favorites: 1
            }
        );
    }

    #[test]
    fn toggle_favorite_flips() {
        let db = Database::open_in_memory().unwrap();
        let id = db.insert_item(&text_item("a", 1)).unwrap();
        assert!(db.toggle_favorite(id).unwrap());
        assert!(!db.toggle_favorite(id).unwrap());
        assert!(db.toggle_favorite(999).is_err());
    }

    #[test]
    fn delete_can_be_undone_until_purged() {
        let db = Database::open_in_memory().unwrap();
        let a = db.insert_item(&text_item("a", 1)).unwrap();
        let b = db.insert_item(&text_item("b", 2)).unwrap();
        assert_eq!(db.trash_items(&[a]).unwrap(), 1);
        assert_eq!(all(&db).len(), 1);
        assert_eq!(db.restore_items(&[a]).unwrap(), 1);
        let list = all(&db);
        assert_eq!(list.iter().map(|e| e.id).collect::<Vec<_>>(), vec![b, a]);
        db.trash_items(&[b]).unwrap();
        db.purge_trash(&[b]).unwrap();
        assert_eq!(db.restore_items(&[b]).unwrap(), 0);
        assert_eq!(all(&db).len(), 1);
    }

    #[test]
    fn clear_keeps_favourites_when_asked_and_can_be_undone() {
        let db = Database::open_in_memory().unwrap();
        let fav = db.insert_item(&text_item("keep me", 1)).unwrap();
        db.insert_item(&text_item("drop me", 2)).unwrap();
        db.insert_item(&image_item("img", 3)).unwrap();
        db.toggle_favorite(fav).unwrap();
        let cleared = db.clear_history(true).unwrap();
        assert_eq!(cleared.len(), 2);
        assert_eq!(all(&db).iter().map(|e| e.id).collect::<Vec<_>>(), vec![fav]);
        db.restore_items(&cleared).unwrap();
        assert_eq!(all(&db).len(), 3);
        let everything = db.clear_history(false).unwrap();
        assert_eq!(everything.len(), 3);
        assert!(all(&db).is_empty());
    }

    #[test]
    fn restore_does_not_clash_with_a_recaptured_copy() {
        let db = Database::open_in_memory().unwrap();
        let a = db.insert_item(&text_item("same", 1)).unwrap();
        db.trash_items(&[a]).unwrap();
        let again = db.insert_item(&text_item("same", 5)).unwrap();
        assert_ne!(a, again);
        assert_eq!(db.restore_items(&[a]).unwrap(), 0);
        assert_eq!(all(&db).len(), 1);
    }

    #[test]
    fn prune_spares_favourites() {
        let db = Database::open_in_memory().unwrap();
        let old_fav = db.insert_item(&text_item("old favourite", 0)).unwrap();
        db.toggle_favorite(old_fav).unwrap();
        for i in 1..=60 {
            db.insert_item(&text_item(&format!("n{i}"), i)).unwrap();
        }
        db.prune_overflow(50).unwrap();
        let list = all(&db);
        assert_eq!(list.len(), 51);
        assert!(list.iter().any(|e| e.id == old_fav));
        assert!(!list.iter().any(|e| e.preview == "n10"));
    }

    #[test]
    fn missing_thumbs_are_filled_from_the_stored_png() {
        let db = Database::open_in_memory().unwrap();
        let rgba = vec![200u8; 64 * 32 * 4];
        let png = crate::media::png_b64(64, 32, &rgba).unwrap();
        let mut item = image_item(&png, 1);
        item.thumb = None;
        item.width = None;
        item.height = None;
        db.insert_item(&item).unwrap();
        let mut list = all(&db);
        assert!(list[0].thumb.is_none());
        db.fill_missing_thumbs(&mut list);
        assert!(list[0].thumb.is_some());
        assert_eq!((list[0].width, list[0].height), (Some(64), Some(32)));
        assert!(all(&db)[0].thumb.is_some());
    }

    #[test]
    fn old_settings_json_still_loads() {
        let db = Database::open_in_memory().unwrap();
        db.conn
            .execute(
                "INSERT INTO settings (key, value) VALUES ('settings', ?1)",
                params![r#"{"max_history":5000,"shortcut":"Ctrl+Alt+H","start_minimized":true,"play_sound":true}"#],
            )
            .unwrap();
        let s = db.get_settings().unwrap();
        assert_eq!(s.max_history, MAX_HISTORY);
        assert_eq!(s.shortcut, "Ctrl+Alt+H");
        assert!(s.start_minimized);
        assert!(!s.hide_on_enter);
        assert_eq!(s.theme, "system");
    }

    #[test]
    fn hiding_after_copy_is_off_unless_turned_on() {
        let db = Database::open_in_memory().unwrap();
        assert!(!db.get_settings().unwrap().hide_on_enter);
        db.conn
            .execute(
                "INSERT OR REPLACE INTO settings (key, value) VALUES ('settings', ?1)",
                params![r#"{"max_history":500,"shortcut":"Ctrl+Shift+V","start_minimized":false,"hide_after_copy":true,"theme":"dark"}"#],
            )
            .unwrap();
        assert!(!db.get_settings().unwrap().hide_on_enter);
        let on = Settings {
            hide_on_enter: true,
            ..Settings::default()
        };
        db.save_settings(&on).unwrap();
        assert!(db.get_settings().unwrap().hide_on_enter);
    }

    #[test]
    fn migrates_a_version_1_0_0_database() {
        let conn = Connection::open_in_memory().unwrap();
        conn.execute_batch(
            "CREATE TABLE clipboard_items (
                id INTEGER PRIMARY KEY AUTOINCREMENT, content_type TEXT NOT NULL, content TEXT NOT NULL,
                preview TEXT NOT NULL DEFAULT '', is_favorite INTEGER NOT NULL DEFAULT 0,
                created_at INTEGER NOT NULL, hash TEXT UNIQUE NOT NULL);
             INSERT INTO clipboard_items (content_type, content, preview, created_at, hash)
             VALUES ('text', 'hello', 'hello', 1, 'h1');",
        )
        .unwrap();
        let db = Database::with_connection(conn).unwrap();
        let list = all(&db);
        assert_eq!(list.len(), 1);
        assert_eq!(list[0].thumb, None);
        let id = list[0].id;
        db.trash_items(&[id]).unwrap();
        db.restore_items(&[id]).unwrap();
        assert_eq!(all(&db).len(), 1);
    }

    #[cfg(unix)]
    #[test]
    fn data_dir_and_file_are_private() {
        use std::os::unix::fs::PermissionsExt;
        let base = std::env::temp_dir().join(format!("zcm-perm-{}", std::process::id()));
        let dir = base.join("clipboard-manager");
        let file = dir.join("history.db");
        prepare_private_dir(&dir);
        prepare_private_file(&file);
        let dmode = std::fs::metadata(&dir).unwrap().permissions().mode() & 0o777;
        let fmode = std::fs::metadata(&file).unwrap().permissions().mode() & 0o777;
        std::fs::remove_dir_all(&base).ok();
        assert_eq!(dmode, 0o700);
        assert_eq!(fmode, 0o600);
    }
}
