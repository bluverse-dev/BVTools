use std::io::{BufRead, BufReader, Read};
use std::process::{Command, Stdio};
use tauri::ipc::Channel;

fn run(on_line: Channel<String>) -> Result<(), String> {
    let mut cmd = Command::new("speedtest");
    cmd.args(["--format=jsonl", "--progress=yes", "--accept-license", "--accept-gdpr"])
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x08000000); // no console window
    }
    let mut child = cmd.spawn().map_err(|e| format!("Could not start Speedtest CLI. Is it installed? {e}"))?;
    let out = child.stdout.take().ok_or("No output from Speedtest CLI")?;
    for line in BufReader::new(out).lines() {
        let _ = on_line.send(line.map_err(|e| e.to_string())?);
    }
    let mut error = String::new();
    if let Some(mut pipe) = child.stderr.take() {
        let _ = pipe.read_to_string(&mut error);
    }
    if child.wait().map_err(|e| e.to_string())?.success() { Ok(()) } else { Err(error) }
}

#[tauri::command]
pub async fn speed_test(on_line: Channel<String>) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || run(on_line)).await.map_err(|e| e.to_string())?
}
