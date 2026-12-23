#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod notepad;
mod notes;
mod speed;
mod system;
use std::sync::Mutex;
use tauri::Manager;

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let dir = app.path().app_data_dir()?;
            std::fs::create_dir_all(&dir)?;
            // Carry notes over from the app's previous name
            let (old, new) = (dir.with_file_name("dev.bluverse.blutools").join("blutools.db"), dir.join("bvtools.db"));
            if old.exists() && !new.exists() {
                std::fs::copy(old, new)?;
            }
            app.manage(notes::Db(Mutex::new(notes::open(&dir.join("bvtools.db"))?)));
            app.manage(system::Sys(Mutex::new(sysinfo::System::new_all())));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![notes::notes_list, notes::note_save, notes::note_delete, system::system_info, speed::speed_test, notepad::txt_list, notepad::txt_read, notepad::txt_write, notepad::txt_folder, notepad::open_site])
        .run(tauri::generate_context!())
        .expect("failed to start BVTools");
}
