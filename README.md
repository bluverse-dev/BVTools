# BVTools
 
A minimal desktop utility suite by [Bluverse](https://bluverse.pages.dev/en), built with Rust, Tauri 2 and TypeScript.
 
## Features
 
- **Dashboard**: clock, CPU and RAM load, uptime, recent tools and a link to the Bluverse website.
- **Calculator**: standard layout, keyboard input, history, and a converter for length, weight, temperature, storage and data rates.
- **Notepad**: plain `.txt` files saved in a `notepad` folder next to the program (`Ctrl+S`).
- **Notes**: categories, tags, search and automatic saving to a local SQLite database.
- **Password generator**: custom length and character sets, secure randomness.
- **PC monitor**: CPU and per-core load, RAM, swap, disks, network traffic and top processes.
- **Speed test**: live speedometer powered by the Ookla Speedtest CLI.
 
No account is required. Everything except the speed test and the website link works offline.
 
## Requirements
 
- Windows 10 or 11 with WebView2
- For the speed test: `winget install Ookla.Speedtest.CLI`. The CLI is not bundled; Ookla licenses it for personal, non-commercial use.
 
## Screenshots
 
### Dashboard
 
<img width="100%" alt="Dashboard" src="https://github.com/user-attachments/assets/39201d06-753c-4f41-a9a4-d8db37f418e7" />
 
### Calculator
 
<img width="100%" alt="Calculator" src="https://github.com/user-attachments/assets/5a5c9887-9e80-44db-8402-1a393deb8bc4" />
 
### Notepad
 
<img width="100%" alt="Notepad" src="https://github.com/user-attachments/assets/898f5e63-fd21-4a25-a882-0b1601808b44" />
 
### Notes
 
<img width="100%" alt="Notes" src="https://github.com/user-attachments/assets/8b923103-fd6e-4e69-b1a8-06da1ceefe22" />
 
### Password generator
 
<img width="100%" alt="Password generator" src="https://github.com/user-attachments/assets/5776ef28-931b-4063-a09e-177de52b2971" />
 
### PC monitor
 
<img width="100%" alt="PC monitor" src="https://github.com/user-attachments/assets/11946504-b6da-4f24-b497-eda7ae729dfc" />
 
### Speed test
 
<img width="100%" alt="Speed test" src="https://github.com/user-attachments/assets/89affd05-1f29-4763-8056-f6f74ec426a9" />
 
## Build from source
 
Install [Node.js](https://nodejs.org) LTS, [Rust](https://rustup.rs) (MSVC), Microsoft C++ Build Tools and the Tauri CLI:
 
```
cargo install tauri-cli --version "^2" --locked
```
 
Then run `build.bat`, or:
 
```
npm install
cargo tauri icon icon.svg
cargo tauri build
```
 
The executable is `src-tauri/target/release/BVTools.exe`; installers are in `src-tauri/target/release/bundle`. `build.bat` also copies the executable to the project root.
 
For development, run `cargo tauri dev`.
