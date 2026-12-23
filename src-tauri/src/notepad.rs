use std::{fs, path::PathBuf, process::Command};
use tauri::AppHandle;

fn text<E: ToString>(e: E) -> String { e.to_string() }
fn dir(_app: &AppHandle) -> Result<PathBuf, String> {
    // Next to the running program, so the files travel with it
    let exe = std::env::current_exe().map_err(text)?;
    let d = exe.parent().ok_or("Program folder not found")?.join("notepad");
    fs::create_dir_all(&d).map_err(text)?;
    Ok(d)
}
fn file(app: &AppHandle, name: &str) -> Result<PathBuf, String> {
    if name.is_empty() || name.ends_with('.') || name.contains(['\\', '/', ':', '*', '?', '"', '<', '>', '|']) {
        return Err("Enter a valid file name".into());
    }
    Ok(dir(app)?.join(format!("{name}.txt")))
}
fn launch(target: impl AsRef<std::ffi::OsStr>) -> Result<(), String> {
    let program = if cfg!(windows) { "explorer" } else if cfg!(target_os = "macos") { "open" } else { "xdg-open" };
    Command::new(program).arg(target).spawn().map(|_| ()).map_err(text)
}

#[tauri::command]
pub fn txt_list(app: AppHandle) -> Result<Vec<String>, String> {
    let mut names: Vec<String> = fs::read_dir(dir(&app)?).map_err(text)?.flatten().map(|e| e.path())
        .filter(|p| p.extension().is_some_and(|x| x == "txt"))
        .filter_map(|p| p.file_stem().map(|s| s.to_string_lossy().into_owned())).collect();
    names.sort();
    Ok(names)
}
#[tauri::command]
pub fn txt_read(app: AppHandle, name: String) -> Result<String, String> { fs::read_to_string(file(&app, &name)?).map_err(text) }
#[tauri::command]
pub fn txt_write(app: AppHandle, name: String, text: String) -> Result<(), String> { fs::write(file(&app, &name)?, text).map_err(|e| e.to_string()) }
#[tauri::command]
pub fn txt_folder(app: AppHandle) -> Result<(), String> { launch(dir(&app)?) }
#[tauri::command]
pub fn open_site() -> Result<(), String> { launch("https://bluverse.pages.dev/en") }
