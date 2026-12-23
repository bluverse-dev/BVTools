import './style.css';
import { speed } from './speed';
import { invoke } from '@tauri-apps/api/core';

const nav = document.querySelector('nav')!, main = document.querySelector('main')!;
function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: object = {}, ...kids: (Node | string)[]) {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...kids);
  return el;
}
const btn = (label: string, onclick: () => void, className = '') => h('button', { textContent: label, onclick, className });
const load = (k: string): string[] => JSON.parse(localStorage.getItem(k) ?? '[]');
const fail = (e: unknown) => main.append(h('p', { textContent: `Something went wrong: ${e}` }));
let timer = 0, keys: ((e: KeyboardEvent) => void) | null = null;
addEventListener('keydown', e => keys?.(e));

function dashboard() {
  const recent = load('recent');
  main.append(
    h('p', { textContent: 'Welcome. Your tools work offline and your data stays on this computer.' }),
    h('h3', { textContent: recent.length ? 'Recently used' : 'Quick access' }),
    h('div', { className: 'row' }, ...(recent.length ? recent : Object.keys(tools).slice(1)).map(n => btn(n, () => open(n)))),
    h('h3', { textContent: 'About' }), h('p', { textContent: 'BVTools 0.1.0 by Bluverse' }));
}

function calculator() {
  let cur = '0', acc: number | null = null, op = '', fresh = true, error = false;
  let history = load('calc');
  const out = h('output'), log = h('div', { className: 'col grow' });
  const fmt = (n: number) => String(Number(n.toPrecision(15)));
  const calc = (a: number, b: number) => op === '+' ? a + b : op === '−' ? a - b : op === '×' ? a * b : a / b;
  const draw = () => {
    out.value = cur;
    log.replaceChildren(h('b', { textContent: 'History' }), ...history.map(x => h('p', { textContent: x })));
  };
  function solve() {
    if (acc === null || !op) return;
    const b = Number(cur), r = calc(acc, b);
    if (!Number.isFinite(r)) { cur = b === 0 && op === '÷' ? 'Cannot divide by zero' : 'Overflow'; error = true; }
    else {
      cur = fmt(r);
      history = [`${fmt(acc)} ${op} ${fmt(b)} = ${cur}`, ...history].slice(0, 20);
      localStorage.setItem('calc', JSON.stringify(history));
    }
    acc = null; op = ''; fresh = true;
  }
  function press(k: string) {
    if (error) { cur = '0'; acc = null; op = ''; fresh = true; error = false; }
    if (/^\d$/.test(k)) { cur = fresh || cur === '0' ? k : cur.length < 16 ? cur + k : cur; fresh = false; }
    else if (k === '.') { if (fresh) cur = '0.'; else if (!cur.includes('.')) cur += '.'; fresh = false; }
    else if (k === 'C') { cur = '0'; acc = null; op = ''; fresh = true; }
    else if (k === 'CE') { cur = '0'; fresh = true; }
    else if (k === '⌫') { if (!fresh) cur = cur.slice(0, -1).replace(/^-?$/, '0'); }
    else if (k === '±') { cur = fmt(-Number(cur)); }
    else if (k === '%') { const n = Number(cur); cur = fmt(op === '+' || op === '−' ? (acc! * n) / 100 : n / 100); fresh = false; }
    else if (k === '=') solve();
    else { if (!fresh) solve(); if (!error) { acc = Number(cur); op = k; fresh = true; } }
    draw();
  }
  const pad = h('div', { className: 'calc' }, out, ...'% CE C ⌫ 7 8 9 ÷ 4 5 6 × 1 2 3 − ± 0 . + ='.split(' ').map(k => btn(k, () => press(k), k === '=' ? 'eq' : '')));
  (pad.lastChild as HTMLElement).style.gridColumn = '1/-1';
  const map: Record<string, string> = { '/': '÷', '*': '×', '-': '−', '+': '+', Enter: '=', '=': '=', Escape: 'C', Delete: 'CE', Backspace: '⌫', ',': '.', '.': '.', '%': '%', F9: '±' };
  keys = e => { const k = /^\d$/.test(e.key) ? e.key : map[e.key]; if (k) { e.preventDefault(); press(k); } };
  main.append(h('div', { className: 'row' }, pad, log));
  draw();
}

type Note = { id: number | null; title: string; category: string; tags: string; body: string };
let queue: Promise<unknown> = Promise.resolve();
async function notes() {
  let note: Note;
  const search = h('input', { placeholder: 'Search notes, categories, tags' });
  const list = h('div', { className: 'col' }), editor = h('div', { className: 'col grow' });
  const refresh = async () => {
    const all = await invoke<Note[]>('notes_list', { query: search.value });
    list.replaceChildren(...all.map(n => btn(n.title || 'Untitled', () => edit(n), n.id === note.id ? 'on' : '')));
  };
  function edit(n: Note) {
    note = n;
    const field = (key: 'title' | 'category' | 'tags' | 'body', el: HTMLInputElement | HTMLTextAreaElement) => {
      el.value = n[key];
      el.placeholder = key[0].toUpperCase() + key.slice(1);
      el.oninput = () => {
        n[key] = el.value;
        queue = queue.then(async () => { n.id = await invoke<number>('note_save', { note: n }); await refresh(); }).catch(fail);
      };
      return el;
    };
    const del = btn('Delete note', () => {
      if (del.textContent === 'Delete note') { del.textContent = 'Click again to delete'; return; }
      queue = queue.then(async () => { if (n.id) await invoke('note_delete', { id: n.id }); blank(); }).catch(fail);
    });
    editor.replaceChildren(field('title', h('input')), field('category', h('input')), field('tags', h('input')), field('body', h('textarea')), del);
    refresh().catch(fail);
  }
  const blank = () => edit({ id: null, title: '', category: '', tags: '', body: '' });
  search.oninput = () => refresh().catch(fail);
  main.append(h('div', { className: 'row' }, h('div', { className: 'col' }, btn('New note', blank), search, list), editor));
  await queue;
  blank();
}

function password() {
  const sets = ['ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz', '0123456789', '!@#$%^&*()-_=+[]{};:,.?'];
  const boxes = sets.map(() => h('input', { type: 'checkbox', checked: true }));
  const length = h('input', { type: 'number', min: '4', max: '128', value: '20' });
  const out = h('input', { readOnly: true, className: 'grow' });
  const random = (n: number) => { const a = new Uint32Array(1), max = 2 ** 32 - (2 ** 32 % n); do crypto.getRandomValues(a); while (a[0] >= max); return a[0] % n; };
  const make = () => {
    const used = sets.filter((_, i) => boxes[i].checked), size = Math.min(128, Math.max(4, Number(length.value) || 20));
    length.value = String(size);
    if (!used.length) { out.value = ''; out.placeholder = 'Choose at least one character type'; return; }
    const all = used.join('');
    let p: string;
    do p = Array.from({ length: size }, () => all[random(all.length)]).join('');
    while (!used.every(s => [...p].some(c => s.includes(c))));
    out.value = p;
  };
  const copy = btn('Copy', () => navigator.clipboard.writeText(out.value).then(() => copy.textContent = 'Copied', fail));
  main.append(h('div', { className: 'col' },
    h('label', {}, 'Length ', length),
    ...['Uppercase', 'Lowercase', 'Numbers', 'Symbols'].map((t, i) => h('label', {}, boxes[i], ' ' + t)),
    h('div', { className: 'row' }, out, copy, btn('Generate', () => { copy.textContent = 'Copy'; make(); }))));
  make();
}

function monitor() {
  const box = h('div');
  const gb = (n: number) => (n / 1024 ** 3).toFixed(1) + ' GB';
  const tick = () => invoke<any>('system_info').then(s => box.replaceChildren(...[
    `System: ${s.os}`, `CPU: ${s.cpu}, ${s.cores} threads, ${s.load.toFixed(0)}% load`,
    `RAM: ${gb(s.used)} of ${gb(s.total)} used`,
    ...s.disks.map((d: any) => `Disk ${d.mount}: ${gb(d.total - d.free)} of ${gb(d.total)} used`),
  ].map(textContent => h('p', { textContent }))), fail);
  main.append(box);
  tick();
  timer = setInterval(tick, 2000);
}

const tools: Record<string, () => void> = { Dashboard: dashboard, Calculator: calculator, Notes: () => { notes().catch(fail); }, 'Password generator': password, 'PC monitor': monitor, 'Speed test': () => speed(main) };
function open(name: string) {
  clearInterval(timer); keys = null;
  if (name !== 'Dashboard') localStorage.setItem('recent', JSON.stringify([name, ...load('recent').filter(n => n !== name)].slice(0, 3)));
  nav.replaceChildren(h('b', { textContent: 'BVTools' }), ...Object.keys(tools).map(n => btn(n, () => open(n), n === name ? 'on' : '')));
  main.replaceChildren(h('h1', { textContent: name }));
  tools[name]();
}
open('Dashboard');
