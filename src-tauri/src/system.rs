use std::sync::Mutex;
use sysinfo::{Disks, System};
use tauri::State;

pub struct Sys(pub Mutex<System>);

#[derive(serde::Serialize)]
pub struct Disk { mount: String, total: u64, free: u64 }
#[derive(serde::Serialize)]
pub struct Info { os: String, cpu: String, cores: usize, load: f32, total: u64, used: u64, disks: Vec<Disk> }

#[tauri::command]
pub fn system_info(sys: State<Sys>) -> Result<Info, String> {
    let mut s = sys.0.lock().map_err(|e| e.to_string())?;
    s.refresh_cpu_usage();
    s.refresh_memory();
    Ok(Info {
        os: System::long_os_version().unwrap_or_else(|| "Unknown".into()),
        cpu: s.cpus().first().map(|c| c.brand().to_string()).unwrap_or_default(),
        cores: s.cpus().len(),
        load: s.global_cpu_usage(),
        total: s.total_memory(),
        used: s.used_memory(),
        disks: Disks::new_with_refreshed_list().iter().map(|d| Disk {
            mount: d.mount_point().display().to_string(), total: d.total_space(), free: d.available_space(),
        }).collect(),
    })
}
