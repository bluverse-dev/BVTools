use std::sync::Mutex;
use sysinfo::{Disks, Networks, ProcessesToUpdate, System};
use tauri::State;

pub struct Sys(pub Mutex<System>);

#[derive(serde::Serialize)]
pub struct Disk { mount: String, kind: String, fs: String, total: u64, free: u64 }
#[derive(serde::Serialize)]
pub struct Proc { pid: u32, name: String, cpu: f32, memory: u64 }
#[derive(serde::Serialize)]
pub struct Info {
    os: String, cpu: String, mhz: u64, physical: usize, cores: Vec<f32>, load: f32, uptime: u64,
    total: u64, used: u64, available: u64, swap_total: u64, swap_used: u64,
    received: u64, sent: u64, disks: Vec<Disk>, processes: Vec<Proc>,
}

#[tauri::command]
pub async fn system_info(sys: State<'_, Sys>) -> Result<Info, String> {
    let mut s = sys.0.lock().map_err(|e| e.to_string())?;
    s.refresh_cpu_all();
    s.refresh_memory();
    s.refresh_processes(ProcessesToUpdate::All, true);
    let threads = s.cpus().len().max(1);
    let net = Networks::new_with_refreshed_list();
    Ok(Info {
        os: System::long_os_version().unwrap_or_else(|| "Unknown".into()),
        cpu: s.cpus().first().map(|c| c.brand().to_string()).unwrap_or_default(),
        mhz: s.cpus().first().map(|c| c.frequency()).unwrap_or(0),
        physical: s.physical_core_count().unwrap_or(0),
        cores: s.cpus().iter().map(|c| c.cpu_usage()).collect(),
        load: s.global_cpu_usage(),
        uptime: System::uptime(),
        total: s.total_memory(), used: s.used_memory(), available: s.available_memory(),
        swap_total: s.total_swap(), swap_used: s.used_swap(),
        received: net.iter().map(|(_, n)| n.total_received()).sum(),
        sent: net.iter().map(|(_, n)| n.total_transmitted()).sum(),
        disks: Disks::new_with_refreshed_list().iter().map(|d| Disk {
            mount: d.mount_point().display().to_string(), kind: format!("{:?}", d.kind()),
            fs: d.file_system().to_string_lossy().into_owned(), total: d.total_space(), free: d.available_space(),
        }).collect(),
        processes: s.processes().values().filter(|p| p.thread_kind().is_none()).map(|p| Proc {
            pid: p.pid().as_u32(), name: p.name().to_string_lossy().into_owned(),
            cpu: p.cpu_usage() / threads as f32, memory: p.memory(),
        }).collect(),
    })
}
