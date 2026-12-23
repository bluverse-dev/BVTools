export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: object = {}, ...kids: (Node | string)[]) {
  const el = Object.assign(document.createElement(tag), props); el.append(...kids); return el;
}
export const btn = (label: string, onclick: () => void, className = '') => h('button', { textContent: label, onclick, className });
