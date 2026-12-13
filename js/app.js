// Arranque y navegación de Inspector USLA.
import { h, $, diasHasta, aviso } from './util.js';
import { db } from './db.js';
import * as inicio from './vistas/inicio.js';
import * as censo from './vistas/censo.js';
import * as inspecciones from './vistas/inspecciones.js';
import * as revision from './vistas/revision.js';
import * as seguimiento from './vistas/seguimiento.js';
import * as ajustes from './vistas/ajustes.js';
import { sincronizar, configurado } from './sync.js';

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
      h('a', { href: '#ajustes' }, 'Guarda una copia en la carpeta de red de la unidad'), '.'));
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

// Desde la versión 0.2 el personal se guarda solo con iniciales y sin DNI.
function iniciales(nombre = '') {
  return nombre.trim().split(/\s+/).filter(Boolean).map(p => p[0].toUpperCase() + '.').join('');
}
async function migrarPersonal() {
  if (await db.ajuste('migracion_iniciales', false)) return;
  for (const insp of await db.todos('inspecciones')) {
    const per = insp.personal; if (!per) continue;
    let cambia = false;
    for (const p of [per.rt, ...(per.aplicadores || [])]) {
      if (!p) continue;
      if (p.nombre && !p.iniciales) { p.iniciales = iniciales(p.nombre); }
      if ('nombre' in p || 'dni' in p) { delete p.nombre; delete p.dni; cambia = true; }
    }
    if (cambia) await db.guardar('inspecciones', insp);
  }
  await db.ponerAjuste('migracion_iniciales', true);
}

// Cuando llegan cambios de otro dispositivo se repinta la pantalla, salvo si se está escribiendo en un formulario.
window.addEventListener('datos-sincronizados', () => {
  if (/^#(inspecciones\/ver|inspecciones\/nueva|revision\/nueva|censo\/editar)/.test(location.hash)) {
    aviso('Han llegado cambios de otro dispositivo. Se verán al cambiar de pantalla.');
  } else ir();
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sincronizar(); });
window.addEventListener('online', () => sincronizar());

window.addEventListener('hashchange', ir);
migrarPersonal().catch(console.error).finally(async () => {
  await ir();
  if (await configurado()) sincronizar();
});
