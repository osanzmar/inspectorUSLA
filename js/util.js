// Utilidades comunes de la interfaz. Sin dependencias externas.

/** Crea un elemento DOM: h('div', {class: 'x', onclick: fn}, 'texto', hijo, ...) */
export function h(tag, attrs = {}, ...hijos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v; // solo con textos propios, nunca con datos externos
    else if (k === 'value') el.value = v;
    else if (k === 'checked') el.checked = !!v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of hijos.flat(Infinity)) {
    if (c === undefined || c === null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export const $ = (sel, root = document) => root.querySelector(sel);

export function hoyISO() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export function fechaES(iso) {
  if (!iso) return '';
  const [a, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${a}`;
}

/** Suma días naturales a una fecha ISO. */
export function sumarDias(iso, dias) {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() + Number(dias || 0));
  return d.toISOString().slice(0, 10);
}

export function diasHasta(iso) {
  const a = new Date(hoyISO() + 'T12:00:00'), b = new Date(iso + 'T12:00:00');
  return Math.round((b - a) / 86400000);
}

export function uid(prefijo = 'id') {
  return `${prefijo}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

export function descargar(nombre, contenido, tipo = 'application/json') {
  const blob = contenido instanceof Blob ? contenido : new Blob([contenido], { type: tipo });
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: nombre });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function aviso(texto, tipo = 'ok') {
  const t = h('div', { class: `aviso aviso-${tipo}`, role: 'status' }, texto);
  document.body.append(t);
  setTimeout(() => t.remove(), 4000);
}

export async function copiar(texto) {
  try { await navigator.clipboard.writeText(texto); aviso('Texto copiado'); }
  catch { aviso('No se ha podido copiar; selecciona el texto a mano', 'error'); }
}

/** Formato de nombre que piden los criterios 2023 para RISQ: mayúsculas, sin acentos ni guiones. */
export function nombreRISQ(s = '') {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[-‐‑–—]/g, ' ')
    .replace(/\s+/g, ' ').trim().toUpperCase();
}

export function leerArchivo(file, como = 'dataURL') {
  return new Promise((ok, mal) => {
    const r = new FileReader();
    r.onload = () => ok(r.result); r.onerror = () => mal(r.error);
    if (como === 'texto') r.readAsText(file, 'utf-8'); else r.readAsDataURL(file);
  });
}

/** Reduce una foto a un máximo de lado y la devuelve como JPEG base64 (sin cabecera). */
export async function fotoReducida(file, maxLado = 2000, calidad = 0.85) {
  const url = await leerArchivo(file);
  const img = await new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = url; });
  const k = Math.min(1, maxLado / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', calidad).split(',')[1];
}
