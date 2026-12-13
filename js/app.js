// Arranque y navegación de Inspector USLA.
import { h, $, diasHasta } from './util.js';
import { db } from './db.js';
import * as inicio from './vistas/inicio.js';
import * as censo from './vistas/censo.js';
import * as inspecciones from './vistas/inspecciones.js';
import * as revision from './vistas/revision.js';
import * as seguimiento from './vistas/seguimiento.js';
import * as ajustes from './vistas/ajustes.js';

const VISTAS = { inicio, censo, inspecciones, revision, seguimiento, ajustes };

async function bandaCopia() {
  const banda = $('#banda');
  banda.replaceChildren();
  const ultima = await db.ajuste('ultima_copia', null);
  const hay = (await db.todos('inspecciones')).length + (await db.todos('entidades')).length;
  if (!hay) return;
  const dias = ultima ? -diasHasta(ultima.slice(0, 10)) : null;
  if (dias === null || dias >= 7) {
    banda.append(h('div', { class: 'alerta' },
      dias === null ? 'Todavía no has hecho ninguna copia de seguridad. ' : `La última copia de seguridad es de hace ${dias} días. `,
      'Los datos solo están en este navegador: ', h('a', { href: '#ajustes' }, 'guarda una copia en la carpeta de red de la unidad'), '.'));
  }
}

export async function ir() {
  const [nombre, ...resto] = (location.hash.slice(1) || 'inicio').split('/');
  const vista = VISTAS[nombre] || inicio;
  document.querySelectorAll('#menu a').forEach(a => a.classList.toggle('activo', a.getAttribute('href') === '#' + (VISTAS[nombre] ? nombre : 'inicio')));
  const main = $('#vista');
  main.replaceChildren(h('p', { class: 'nota' }, 'Cargando…'));
  try {
    const contenido = await vista.render(resto.map(decodeURIComponent));
    main.replaceChildren(contenido);
  } catch (e) {
    console.error(e);
    main.replaceChildren(h('div', { class: 'tarjeta' }, h('h2', {}, 'Algo ha fallado'), h('p', {}, String(e.message || e))));
  }
  main.focus();
  bandaCopia();
}

window.addEventListener('hashchange', ir);
ir();
