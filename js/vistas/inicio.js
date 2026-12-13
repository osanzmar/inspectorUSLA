import { h, diasHasta } from '../util.js';
import { db } from '../db.js';

export async function render() {
  const anio = new Date().getFullYear();
  const entidades = await db.todos('entidades');
  const insp = await db.todos('inspecciones');
  const pend = (await db.todos('pendientes')).filter(p => p.estado === 'abierto');
  const hechas = insp.filter(i => i.fecha?.startsWith(String(anio)) && i.estado === 'cerrada');
  // Las entidades mixtas cuentan como dos inspecciones (Criterios 2023, ap. 5.2).
  const peso = t => (t === 'ES' ? 2 : 1);
  const totalPrevisto = entidades.reduce((s, e) => s + peso(e.tipo), 0);
  const hechasPeso = hechas.reduce((s, i) => s + peso(i.tipo), 0);
  const vencidos = pend.filter(p => diasHasta(p.vence) < 0);
  const clave = await db.ajuste('clave_gemini', '');
  return h('div', {},
    h('h2', {}, 'Inicio'),
    !clave && h('div', { class: 'alerta' }, 'Para revisar FDS y etiquetas necesitas tu clave gratuita de Gemini: ', h('a', { href: '#ajustes' }, 'ponla en Ajustes'), '.'),
    h('div', { class: 'cifras' },
      h('div', { class: 'cifra' }, h('b', {}, `${hechasPeso} / ${totalPrevisto}`), `inspecciones cerradas en ${anio} (las mixtas cuentan dos)`),
      h('div', { class: 'cifra' }, h('b', {}, entidades.length), 'entidades en el censo'),
      h('div', { class: 'cifra' }, h('b', {}, pend.length), 'no conformidades pendientes de subsanar'),
      h('div', { class: 'cifra' }, h('b', { class: vencidos.length ? 'rojo-texto' : '' }, vencidos.length), 'con el plazo vencido'),
    ),
    h('div', { class: 'tarjeta' },
      h('h3', {}, 'Cómo se usa'),
      h('ol', {},
        h('li', {}, h('a', { href: '#censo' }, 'Censo y plan'), ': da de alta las entidades inscritas en el ROESB del departamento (o impórtalas de una hoja de cálculo) y reparte las visitas por meses.'),
        h('li', {}, h('a', { href: '#inspecciones' }, 'Inspecciones'), ': rellena el cuestionario 2023 durante la visita. La app prepara el texto para el acta.'),
        h('li', {}, h('a', { href: '#revision' }, 'Revisar FDS o etiqueta'), ': sube la FDS o fotos de la etiqueta. Gemini lee los datos y las reglas de la app señalan incumplimientos y dudas con su artículo.'),
        h('li', {}, h('a', { href: '#seguimiento' }, 'Seguimiento'), ': controla los plazos de subsanación y prepara la nota para ROESB.'),
        h('li', {}, 'Los registros oficiales siguen yendo a RISQ y ROESB. Esta app no los sustituye.'),
      )),
  );
}
