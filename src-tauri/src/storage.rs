use rusqlite::{Connection, Result, params};
use serde::{Deserialize, Serialize};
use std::path::PathBuf;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ClipboardItem {
    pub id: i64,
    pub content_type: String,
    pub content: String,
    pub preview: String,
    pub is_favorite: bool,
    pub created_at: i64,
    pub hash: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Settings {
    pub max_history: u32,
    pub shortcut: String,
    pub start_minimized: bool,
    pub play_sound: bool,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            max_history: 500,
            shortcut: "CommandOrControl+Shift+V".to_string(),
            start_minimized: false,
            play_sound: false,
        }
    }
}

pub struct Database {
    conn: Connection,
}


fn map_row(row: &rusqlite::Row<'_>) -> rusqlite::Result<ClipboardItem> {
    Ok(ClipboardItem {
        id: row.get(0)?,
        content_type: row.get(1)?,
        content: row.get(2)?,
        preview: row.get(3)?,
        is_favorite: row.get::<_, i32>(4)? != 0,
        created_at: row.get(5)?,
        hash: row.get(6)?,
    })
}

const SELECT: &str = "SELECT id, content_type, content, preview, is_favorite, created_at, hash FROM clipboard_items";
const ORDER: &str = "ORDER BY created_at DESC LIMIT 1000";

impl Database {
    pub fn open() -> Result<Self> {
        let db_path = get_db_path();
        if let Some(parent) = db_path.parent() {
            std::fs::create_dir_all(parent).ok();
        }
        let conn = Connection::open(&db_path)?;
        let db = Self { conn };
        db.migrate()?;
        Ok(db)
    }

    fn migrate(&self) -> Result<()> {
        self.conn.execute_batch("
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
            );
        ")?;
        Ok(())
    }

    pub fn insert_item(&self, item: &ClipboardItem) -> Result<Option<i64>> {
        let rows = self.conn.execute(
            "INSERT OR IGNORE INTO clipboard_items \
             (content_type, content, preview, is_favorite, created_at, hash) \
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            params![
                item.content_type,
                item.content,
                item.preview,
                item.is_favorite as i32,
                item.created_at,
                item.hash,
            ],
        )?;
        if rows == 1 {
            Ok(Some(self.conn.last_insert_rowid()))
        } else {
            Ok(None)
        }
    }


    pub fn get_history(&self, filter: Option<&str>, query: Option<&str>) -> Result<Vec<ClipboardItem>> {
        let filter = filter.filter(|f| !f.is_empty() && *f != "all");
        let query  = query.filter(|q| !q.trim().is_empty());


        match (filter, query) {
            (None, None) => {
                let sql = format!("{SELECT} {ORDER}");
                let mut s = self.conn.prepare(&sql)?;
                let r: Result<Vec<_>> = s.query_map([], map_row)?.collect(); r
            }
            (None, Some(q)) => {
                let like = format!("%{q}%");
                let sql = format!("{SELECT} WHERE preview LIKE ?1 OR content LIKE ?1 {ORDER}");
                let mut s = self.conn.prepare(&sql)?;
                let r: Result<Vec<_>> = s.query_map(params![like], map_row)?.collect(); r
            }
            (Some("favorites"), None) => {
                let sql = format!("{SELECT} WHERE is_favorite = 1 {ORDER}");
                let mut s = self.conn.prepare(&sql)?;
                let r: Result<Vec<_>> = s.query_map([], map_row)?.collect(); r
            }
            (Some("favorites"), Some(q)) => {
                let like = format!("%{q}%");
                let sql = format!("{SELECT} WHERE is_favorite = 1 AND (preview LIKE ?1 OR content LIKE ?1) {ORDER}");
                let mut s = self.conn.prepare(&sql)?;
                let r: Result<Vec<_>> = s.query_map(params![like], map_row)?.collect(); r
            }
            (Some(f), None) => {
                let sql = format!("{SELECT} WHERE content_type = ?1 {ORDER}");
                let mut s = self.conn.prepare(&sql)?;
                let r: Result<Vec<_>> = s.query_map(params![f], map_row)?.collect(); r
            }
            (Some(f), Some(q)) => {
                let like = format!("%{q}%");
                let sql = format!("{SELECT} WHERE content_type = ?1 AND (preview LIKE ?2 OR content LIKE ?2) {ORDER}");
                let mut s = self.conn.prepare(&sql)?;
                let r: Result<Vec<_>> = s.query_map(params![f, like], map_row)?.collect(); r
            }
        }
    }

    pub fn get_item_by_id(&self, id: i64) -> Result<Option<ClipboardItem>> {

        match self.conn.query_row(
            &format!("{SELECT} WHERE id = ?1"),
            params![id],
            map_row,
        ) {
            Ok(item) => Ok(Some(item)),
            Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
            Err(e) => Err(e),
        }
    }

    pub fn delete_item(&self, id: i64) -> Result<()> {
        self.conn.execute("DELETE FROM clipboard_items WHERE id = ?1", params![id])?;
        Ok(())
    }

    pub fn toggle_favorite(&self, id: i64) -> Result<bool> {
        let current: i32 = self.conn.query_row(
            "SELECT is_favorite FROM clipboard_items WHERE id = ?1",
            params![id],
            |row| row.get(0),
        )?;
        let new_val = if current == 0 { 1 } else { 0 };
        self.conn.execute(
            "UPDATE clipboard_items SET is_favorite = ?1 WHERE id = ?2",
            params![new_val, id],
        )?;
        Ok(new_val != 0)
    }

    pub fn clear_history(&self, keep_favorites: bool) -> Result<()> {
        if keep_favorites {
            self.conn.execute("DELETE FROM clipboard_items WHERE is_favorite = 0", [])?;
        } else {
            self.conn.execute("DELETE FROM clipboard_items", [])?;
        }
        Ok(())
    }

    pub fn prune_overflow(&self, max_history: u32) -> Result<()> {
        self.conn.execute(
            "DELETE FROM clipboard_items WHERE id IN (
                SELECT id FROM clipboard_items WHERE is_favorite = 0
                ORDER BY created_at DESC LIMIT -1 OFFSET ?1
            )",
            params![max_history as i64],
        )?;
        Ok(())
    }

    pub fn get_settings(&self) -> Result<Settings> {
        let mut s = self.conn.prepare("SELECT value FROM settings WHERE key = 'settings'")?;
        let mut rows = s.query([])?;
        if let Some(row) = rows.next()? {
            let json: String = row.get(0)?;
            Ok(serde_json::from_str(&json).unwrap_or_default())
        } else {
            Ok(Settings::default())
        }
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

fn get_db_path() -> PathBuf {
    data_dir().join("history.db")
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
