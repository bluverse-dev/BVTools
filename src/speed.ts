import './speed.css';
import { invoke, Channel } from '@tauri-apps/api/core';

const stops = [0, 10, 50, 100, 250, 500, 1000];
// Stops are evenly spaced on the dial, so slow connections stay readable
function angle(v: number) {
  const i = Math.max(1, stops.findIndex(s => s >= v));
  const at = v >= 1000 ? 6 : i - 1 + (v - stops[i - 1]) / (stops[i] - stops[i - 1]);
  return -135 + at * 45;
}
const point = (deg: number, r: number) => [150 + r * Math.sin(deg * Math.PI / 180), 150 - r * Math.cos(deg * Math.PI / 180)];
const arc = `M${point(-135, 120)}A120 120 0 1 1 ${point(135, 120)}`;

const state = { running: false, value: 0, phase: 'Ready', ping: '–', down: '–', up: '–', info: '' };
let paint = () => {};

function read(line: string) {
  const r = JSON.parse(line);
  const mbps = (x: any) => x.bandwidth * 8 / 1e6;
  if (r.type === 'ping') { state.phase = 'Ping'; state.ping = `${r.ping.latency.toFixed(0)} ms`; }
  if (r.type === 'download') { state.phase = 'Download'; state.value = mbps(r.download); state.down = state.value.toFixed(1); }
  if (r.type === 'upload') { state.phase = 'Upload'; state.value = mbps(r.upload); state.up = state.value.toFixed(1); }
  if (r.type === 'result') {
    Object.assign(state, { phase: 'Done', value: 0, down: mbps(r.download).toFixed(1), up: mbps(r.upload).toFixed(1), ping: `${r.ping.latency.toFixed(0)} ms`, info: `${r.isp}, server ${r.server.name} (${r.server.location})` });
  }
  paint();
}

async function start() {
  Object.assign(state, { running: true, value: 0, phase: 'Connecting', ping: '–', down: '–', up: '–', info: '' });
  paint();
  const onLine = new Channel<string>();
  onLine.onmessage = read;
  try { await invoke('speed_test', { onLine }); }
  catch (e) { state.phase = 'Failed'; state.info = String(e); }
  state.running = false;
  state.value = 0;
  paint();
}

export function speed(main: Element) {
  const box = document.createElement('div');
  box.className = 'speed';
  const labels = stops.map((s, i) => { const [x, y] = point(-135 + i * 45, 95); return `<text x="${x}" y="${y + 4}">${s}</text>`; }).join('');
  box.innerHTML = `<svg viewBox="0 0 300 260" role="img" aria-label="Speedometer">
    <path class="track" d="${arc}"/><path class="fill" d="${arc}" pathLength="270"/>${labels}
    <line class="needle" x1="150" y1="150" x2="150" y2="48"/><circle cx="150" cy="150" r="7"/>
    <text class="value" x="150" y="215"></text><text class="unit" x="150" y="237"></text></svg>
    <button></button><dl><div><dt>Ping</dt><dd></dd></div><div><dt>Download, Mbps</dt><dd></dd></div><div><dt>Upload, Mbps</dt><dd></dd></div></dl>
    <p></p><small>Speedtest CLI by Ookla, personal non-commercial use. Starting a test accepts its license, terms and privacy policy (speedtest.net/about).</small>`;
  const q = <T extends Element = HTMLElement>(s: string) => box.querySelector(s) as unknown as T;
  q<HTMLButtonElement>('button').onclick = start;
  paint = () => {
    const a = angle(state.value);
    q<SVGElement>('.needle').style.transform = `rotate(${a}deg)`;
    q<SVGElement>('.fill').style.strokeDasharray = `${a + 135} 270`;
    q('.value').textContent = state.value.toFixed(1);
    q('.unit').textContent = `${state.phase}, Mbps`;
    q<HTMLButtonElement>('button').disabled = state.running;
    q('button').textContent = state.running ? 'Testing…' : 'Start test';
    box.querySelectorAll('dd').forEach((d, i) => d.textContent = [state.ping, state.down, state.up][i]);
    q('p').textContent = state.info;
  };
  main.append(box);
  paint();
}
