use rusqlite::{params, Connection};
use std::{path::Path, sync::Mutex};
use tauri::State;

pub struct Db(pub Mutex<Connection>);

#[derive(serde::Serialize, serde::Deserialize)]
pub struct Note { id: Option<i64>, title: String, category: String, tags: String, body: String }

pub fn open(path: &Path) -> rusqlite::Result<Connection> {
    let c = Connection::open(path)?;
    c.execute("CREATE TABLE IF NOT EXISTS notes(id INTEGER PRIMARY KEY, title TEXT, category TEXT, tags TEXT, body TEXT)", [])?;
    Ok(c)
}

fn text<E: ToString>(e: E) -> String { e.to_string() }

#[tauri::command]
pub fn notes_list(db: State<Db>, query: String) -> Result<Vec<Note>, String> {
    let c = db.0.lock().map_err(text)?;
    let mut s = c.prepare("SELECT id,title,category,tags,body FROM notes ORDER BY id DESC").map_err(text)?;
    let rows = s.query_map([], |r| Ok(Note { id: r.get(0)?, title: r.get(1)?, category: r.get(2)?, tags: r.get(3)?, body: r.get(4)? })).map_err(text)?;
    let all = rows.collect::<Result<Vec<_>, _>>().map_err(text)?;
    // Filtered in Rust so that Cyrillic search ignores case too
    let q = query.to_lowercase();
    Ok(all.into_iter().filter(|n| format!("{} {} {} {}", n.title, n.category, n.tags, n.body).to_lowercase().contains(&q)).collect())
}

#[tauri::command]
pub fn note_save(db: State<Db>, note: Note) -> Result<i64, String> {
    let c = db.0.lock().map_err(text)?;
    c.execute("INSERT OR REPLACE INTO notes VALUES(?1,?2,?3,?4,?5)", params![note.id, note.title, note.category, note.tags, note.body]).map_err(text)?;
    Ok(note.id.unwrap_or_else(|| c.last_insert_rowid()))
}

#[tauri::command]
pub fn note_delete(db: State<Db>, id: i64) -> Result<(), String> {
    db.0.lock().map_err(text)?.execute("DELETE FROM notes WHERE id=?1", [id]).map_err(text)?;
    Ok(())
}
