import './extra.css';
import { invoke } from '@tauri-apps/api/core';
import { h, btn } from './ui';

const gb = (n: number) => (n / 1024 ** 3).toFixed(1) + ' GB';
const p = (textContent: string) => h('p', { textContent });
const bar = (label: string, part: number, all: number, text: string) => h('div', {}, p(`${label}: ${text}`), h('progress', { max: all || 1, value: part }));
function every(box: Element, ms: number, run: () => void) {
  run();
  const t = setInterval(() => box.isConnected ? run() : clearInterval(t), ms);
}

export function dashboard(main: Element, names: string[], recent: string[], open: (n: string) => void) {
  const clock = h('h2'), stats = h('div', { className: 'row' });
  const tiles = (list: string[]) => h('div', { className: 'tiles' }, ...list.map(n => btn(n, () => open(n))));
  main.append(clock, stats,
    btn('Open bluverse.pages.dev ↗', () => invoke('open_site').catch(e => alert(e)), 'site'),
    ...(recent.length ? [h('h3', {}, 'Recently used'), tiles(recent)] : []),
    h('h3', {}, 'All tools'), tiles(names));
  every(clock, 1000, () => clock.textContent = new Date().toLocaleString());
  every(stats, 3000, () => invoke<any>('system_info').then(s => stats.replaceChildren(
    bar('CPU', s.load, 100, s.load.toFixed(0) + '%'), bar('RAM', s.used, s.total, `${gb(s.used)} / ${gb(s.total)}`),
    p(`Uptime: ${Math.floor(s.uptime / 3600)} h ${Math.floor(s.uptime / 60) % 60} min`))));
}

const units: Record<string, Record<string, number>> = {
  Length: { mm: .001, cm: .01, m: 1, km: 1000, inch: .0254, ft: .3048, mile: 1609.344 },
  Weight: { mg: 1e-6, g: .001, kg: 1, t: 1000, oz: .028349523125, lb: .45359237 },
  Temperature: { '°C': 1, '°F': 1, K: 1 },
  Storage: { B: 1, KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3, TB: 1024 ** 4 },
  'Data rate': { 'Kbps': 1e3, 'Mbps': 1e6, 'Gbps': 1e9, 'MB/s': 8e6 },
};
export function converter(main: Element) {
  const select = (items: string[]) => h('select', {}, ...items.map(x => h('option', {}, x)));
  const kind = select(Object.keys(units)), from = select([]), to = select([]);
  const input = h('input', { type: 'number', value: '1' }), out = h('h2');
  const run = () => {
    const v = input.valueAsNumber, a = from.value, b = to.value;
    let r: number;
    if (kind.value === 'Temperature') {
      const c = a === '°F' ? (v - 32) * 5 / 9 : a === 'K' ? v - 273.15 : v;
      r = b === '°F' ? c * 9 / 5 + 32 : b === 'K' ? c + 273.15 : c;
    } else r = v * units[kind.value][a] / units[kind.value][b];
    out.textContent = Number.isFinite(r) ? `${Number(r.toPrecision(12))} ${b}` : 'Enter a number';
  };
  const fill = () => {
    for (const s of [from, to]) s.replaceChildren(...Object.keys(units[kind.value]).map(x => h('option', {}, x)));
    to.selectedIndex = 1; run();
  };
  kind.onchange = fill; from.onchange = to.onchange = input.oninput = run;
  main.append(h('div', { className: 'col narrow' }, kind, input, from, btn('⇅ Swap', () => { [from.value, to.value] = [to.value, from.value]; run(); }), to, out));
  fill();
}

// Kept outside the function so that switching tabs does not lose unsaved text
const doc = { name: '', text: '', saved: '', opened: '' };
export function notepad(main: Element) {
  const name = h('input', { value: doc.name, placeholder: 'File name' }), area = h('textarea', { value: doc.text, spellcheck: false });
  const status = h('small'), list = h('div', { className: 'col' });
  let armed = '';
  const info = (msg = '') => status.textContent = msg || `${doc.text !== doc.saved ? 'Unsaved • ' : ''}${doc.text.split('\n').length} lines, ${doc.text.length} characters • notepad folder next to BVTools.exe`;
  const confirmed = (key: string, msg: string) => { if (armed === key) return true; armed = key; info(msg); return false; };
  const refresh = () => invoke<string[]>('txt_list').then(l => list.replaceChildren(...l.map(n => btn(n + '.txt', () => load(n))))).catch(e => info(String(e)));
  const set = (n: string, text: string) => { Object.assign(doc, { name: n, opened: n, text, saved: text }); name.value = n; area.value = text; armed = ''; info(); };
  const discard = (key: string) => doc.text === doc.saved || confirmed(key, 'Unsaved changes. Click again to discard them.');
  const load = async (n: string) => { if (discard('open' + n)) try { set(n, await invoke<string>('txt_read', { name: n })); } catch (e) { info(String(e)); } };
  const save = async () => {
    const n = name.value.trim(), text = area.value;
    try {
      if (n !== doc.opened && (await invoke<string[]>('txt_list')).some(x => x.toLowerCase() === n.toLowerCase()) && !confirmed('over' + n, 'This file exists. Save again to overwrite.')) return;
      await invoke('txt_write', { name: n, text });
      doc.saved = text; doc.opened = n; armed = ''; info(); refresh();
    } catch (e) { info(String(e)); }
  };
  name.oninput = () => doc.name = name.value;
  area.oninput = () => { doc.text = area.value; info(); };
  const box = h('div', { className: 'col grow', onkeydown: (e: KeyboardEvent) => { if (e.ctrlKey && e.code === 'KeyS') { e.preventDefault(); save(); } } },
    h('div', { className: 'row' }, btn('New', () => { if (discard('new')) set('', ''); }), name, btn('Save (Ctrl+S)', save), btn('Open folder', () => invoke('txt_folder').catch(e => info(String(e))))), area, status);
  main.append(h('div', { className: 'row' }, box, list));
  info(); refresh();
}

export function monitor(main: Element) {
  const box = h('div'), history: number[] = [];
  let last: any, sort = 'memory';
  main.append(h('div', { className: 'row' }, btn('Sort by memory', () => sort = 'memory'), btn('Sort by CPU', () => sort = 'cpu')), box);
  every(box, 2000, () => invoke<any>('system_info').then(s => {
    history.push(s.load); if (history.length > 30) history.shift();
    const now = Date.now(), rate = (k: string) => last ? (Math.max(0, s[k] - last[k]) * 8 / 1e6 / ((now - last.at) / 1000)).toFixed(2) : '0.00';
    const graph = h('div', { innerHTML: `<svg class="graph" viewBox="0 0 290 100" preserveAspectRatio="none"><polyline points="${history.map((v, i) => `${i * 10},${100 - v}`).join(' ')}"/></svg>` });
    const net = p(`Network: ↓ ${rate('received')} Mbps, ↑ ${rate('sent')} Mbps`);
    last = { ...s, at: now };
    const rows = s.processes.sort((a: any, b: any) => b[sort] - a[sort]).slice(0, 15).map((x: any) => h('tr', {}, ...[x.name, x.pid, x.cpu.toFixed(1) + '%', (x.memory / 1024 ** 2).toFixed(0) + ' MB'].map(v => h('td', {}, String(v)))));
    box.replaceChildren(p(`${s.os} • ${s.cpu}`),
      bar('CPU', s.load, 100, `${s.load.toFixed(0)}%, ${(s.mhz / 1000).toFixed(2)} GHz, ${s.physical} cores, ${s.cores.length} threads`), graph,
      h('div', { className: 'tiles' }, ...s.cores.map((c: number, i: number) => bar(`Core ${i}`, c, 100, c.toFixed(0) + '%'))),
      bar('RAM', s.used, s.total, `${gb(s.used)} / ${gb(s.total)}, ${gb(s.available)} available`),
      bar('Swap', s.swap_used, s.swap_total, `${gb(s.swap_used)} / ${gb(s.swap_total)}`),
      ...s.disks.map((d: any) => bar(`Disk ${d.mount} (${d.kind}, ${d.fs})`, d.total - d.free, d.total, `${gb(d.free)} free of ${gb(d.total)}`)),
      net, p(`Processes: ${s.processes.length} • Uptime: ${(s.uptime / 3600).toFixed(1)} h`),
      h('table', {}, h('tr', {}, ...['Name', 'PID', 'CPU', 'Memory'].map(v => h('th', {}, v))), ...rows));
  }).catch(e => box.replaceChildren(p(String(e)))));
}
