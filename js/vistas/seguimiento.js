import { h, aviso, fechaES, diasHasta, sumarDias, copiar, hoyISO } from '../util.js';
import { db } from '../db.js';
import { ir } from '../app.js';

const ESTADOS = { abierto: 'Pendiente', subsanado: 'Subsanado', sancion: 'Propuesto a sanción', anulado: 'Anulado' };

export async function render([filtro = 'abierto']) {
  const todos = (await db.todos('pendientes')).sort((a, b) => (a.vence || '').localeCompare(b.vence || ''));
  const lista = filtro === 'todos' ? todos : todos.filter(p => p.estado === filtro);
  const fila = p => {
    const d = diasHasta(p.vence);
    const plazo = p.estado !== 'abierto' ? h('span', { class: 'etq gris' }, ESTADOS[p.estado]) : d < 0 ? h('span', { class: 'etq rojo' }, `Vencido hace ${-d} días`) : h('span', { class: `etq ${d <= 3 ? 'ambar' : 'verde'}` }, `Quedan ${d} días`);
    return h('tr', {},
      h('td', {}, h('b', {}, p.nombreEntidad || ''), h('div', { class: 'nota' }, `${p.origen === 'acta' ? 'Acta' : 'Requerimiento'} del ${fechaES(p.fechaInicio)}`)),
      h('td', {}, p.texto, h('div', { class: 'nota' }, 'Base: ', p.norma || '—'), h('div', { class: 'nota' }, 'Comprobación: ', p.medio || '—')),
      h('td', {}, fechaES(p.vence), h('br'), plazo,
        p.estado === 'abierto' && h('div', {}, h('label', { class: 'nota' }, 'Notificado el (cambia el inicio del plazo)', h('input', { type: 'date', value: p.fechaInicio, onchange: async ev => {
          p.fechaInicio = ev.target.value; p.vence = sumarDias(p.fechaInicio, p.plazoDias); await db.guardar('pendientes', p); ir();
        } })))),
      h('td', {}, h('div', { class: 'botones' },
        p.estado === 'abierto' && h('button', { type: 'button', onclick: async () => {
          const como = prompt('¿Cómo se ha comprobado la subsanación? (documentación recibida, nueva visita…)', 'Documentación recibida');
          if (como === null) return;
          p.estado = 'subsanado'; p.fechaCierre = hoyISO(); p.comoSubsanado = como; await db.guardar('pendientes', p); aviso('Marcado como subsanado'); ir();
        } }, 'Subsanado'),
        p.estado === 'abierto' && h('button', { type: 'button', class: 'sec', onclick: async () => {
          if (!confirm('¿Marcar como propuesto a sanción? Recuerda informar antes a servicios centrales (Criterios 2023, ap. 4.5).')) return;
          p.estado = 'sancion'; p.fechaCierre = hoyISO(); await db.guardar('pendientes', p); ir();
        } }, 'A sanción'),
        p.estado !== 'abierto' && h('button', { type: 'button', class: 'sec', onclick: async () => { p.estado = 'abierto'; delete p.fechaCierre; await db.guardar('pendientes', p); ir(); } }, 'Reabrir'),
        p.estado === 'subsanado' && h('button', { type: 'button', class: 'sec', onclick: () => copiar(`NOTA CSP: ${p.texto} Subsanado el ${fechaES(p.fechaCierre)} (${p.comoSubsanado || 'comprobado'}).`) }, 'Copiar nota para ROESB'))));
  };
  return h('div', {},
    h('h2', {}, 'Seguimiento de subsanaciones'),
    h('p', { class: 'nota' }, 'La subsanación también debe registrarse en RISQ (incidencia o alerta cerrada) y en ROESB, en observaciones, empezando por «NOTA CSP» (Criterios 2023, ap. 3).'),
    h('div', { class: 'pestanas' }, [['abierto', 'Pendientes'], ['subsanado', 'Subsanados'], ['sancion', 'A sanción'], ['todos', 'Todos']].map(([k, t]) =>
      h('button', { type: 'button', class: k === filtro ? 'activa' : '', onclick: () => { location.hash = `#seguimiento/${k}`; } }, `${t} (${k === 'todos' ? todos.length : todos.filter(p => p.estado === k).length})`))),
    lista.length ? h('table', {}, h('thead', {}, h('tr', {}, ['Entidad', 'No conformidad', 'Vence', ''].map(t => h('th', {}, t)))), h('tbody', {}, lista.map(fila))) : h('p', {}, 'No hay nada en esta lista.'));
}
