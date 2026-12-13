import { h, uid, aviso, hoyISO, fechaES, copiar, leerArchivo, fotoReducida, nombreRISQ, sumarDias } from '../util.js';
import { db } from '../db.js';
import { extraer, claveGemini } from '../fds/gemini.js';
import { evaluar } from '../fds/reglas.js';
import { borradorRequerimiento, tpDe } from '../textos.js';
import { productoFuera, CITA_AUTORIZACION } from '../autorizacion.js';
import { FRASES_H } from '../datos/frases.js';

export async function render([accion, a, b]) {
  if (accion === 'nueva') return nueva(a, b);
  if (accion === 'ver') return ver(a);
  if (accion === 'requerimiento') return requerimiento(a);
  return lista();
}

async function lista() {
  const revs = (await db.todos('revisiones')).sort((x, y) => (y.fecha || '').localeCompare(x.fecha || ''));
  const cuenta = (r, n) => (r.hallazgos || []).filter(x => x.nivel === n).length;
  const porEntidad = {};
  revs.forEach(r => { if (r.entidadId) porEntidad[r.entidadId] = (porEntidad[r.entidadId] || 0) + 1; });
  const ents = Object.fromEntries((await db.todos('entidades')).map(e => [e.id, e]));
  return h('div', {},
    h('h2', {}, 'Revisar FDS o etiqueta'),
    h('div', { class: 'botones' }, h('a', { class: 'boton', href: '#revision/nueva' }, 'Nueva revisión')),
    Object.keys(porEntidad).length > 0 && h('div', { class: 'tarjeta' }, h('h3', {}, 'Preparar requerimiento por entidad'),
      h('div', { class: 'botones' }, Object.keys(porEntidad).map(id => h('a', { class: 'boton sec', href: `#revision/requerimiento/${id}` }, `${ents[id]?.nombre || 'Entidad'} (${porEntidad[id]})`)))),
    revs.length ? h('table', {},
      h('thead', {}, h('tr', {}, h('th', {}, 'Fecha'), h('th', {}, 'Producto'), h('th', {}, 'Documentos'), h('th', {}, 'Resultado'), h('th', {}, ''))),
      h('tbody', {}, revs.map(r => h('tr', {},
        h('td', {}, fechaES(r.fecha)), h('td', {}, r.nombre || '—', r.nombreEntidad ? h('div', { class: 'nota' }, r.nombreEntidad) : null),
        h('td', {}, [r.extFDS && 'FDS', r.extEtiqueta && 'Etiqueta'].filter(Boolean).join(' + ')),
        h('td', {}, h('span', { class: 'etq rojo' }, cuenta(r, 'rojo')), ' ', h('span', { class: 'etq ambar' }, cuenta(r, 'ambar')), ' ', h('span', { class: 'etq verde' }, cuenta(r, 'verde'))),
        h('td', {}, h('a', { class: 'boton sec', href: `#revision/ver/${r.id}` }, 'Abrir')))))) : h('p', {}, 'Todavía no hay revisiones.'));
}

async function nueva(inspeccionId, productoId) {
  const clave = await claveGemini();
  const insp = inspeccionId ? await db.leer('inspecciones', inspeccionId) : null;
  const prod = insp?.productos?.find(p => p.id === productoId);
  const entradaFDS = h('input', { type: 'file', accept: 'application/pdf,image/*' , multiple: true });
  const entradaEt = h('input', { type: 'file', accept: 'image/*,application/pdf', multiple: true, capture: 'environment' });
  const estado = h('p', { class: 'nota' });
  const boton = h('button', { type: 'button', disabled: !clave, onclick: lanzar }, 'Revisar con Gemini');

  async function partes(files) {
    const out = [];
    for (const f of files) {
      if (f.type === 'application/pdf') {
        if (f.size > 18 * 1024 * 1024) throw new Error(`${f.name} pesa más de 18 MB. Pide al proveedor un PDF más ligero.`);
        out.push({ mime: 'application/pdf', datos: (await leerArchivo(f)).split(',')[1] });
      } else if (f.type.startsWith('image/')) out.push({ mime: 'image/jpeg', datos: await fotoReducida(f) });
    }
    return out;
  }

  async function lanzar() {
    const fF = [...entradaFDS.files], fE = [...entradaEt.files];
    if (!fF.length && !fE.length) { aviso('Sube la FDS, la etiqueta o las dos', 'error'); return; }
    boton.disabled = true;
    try {
      const r = { id: uid('rev'), fecha: hoyISO(), inspeccionId: insp?.id || null, productoId: prod?.id || null, entidadId: insp?.entidadId || null, nombreEntidad: insp?.nombreEntidad || null, confirmados: {} };
      if (fF.length) { estado.textContent = 'Gemini está leyendo la FDS… (puede tardar hasta un minuto)'; const x = await extraer(await partes(fF), 'fds'); r.extFDS = x.datos; r.modelo = x.modelo; }
      if (fE.length) { estado.textContent = 'Gemini está leyendo la etiqueta…'; const x = await extraer(await partes(fE), 'etiqueta'); r.extEtiqueta = x.datos; r.modelo = x.modelo; }
      r.nombre = prod?.nombre || r.extEtiqueta?.identificador_producto || r.extFDS?.identificador_producto || 'Producto sin nombre';
      r.registro = prod?.registro || r.extEtiqueta?.numero_registro_biocida || r.extFDS?.numero_registro_biocida || '';
      r.hallazgos = evaluar({ fds: r.extFDS, etiqueta: r.extEtiqueta });
      const hRev = [...new Set([...(r.extEtiqueta?.frases_h || []), ...(r.extFDS?.frases_h || [])])];
      const tpRev = prod?.tp ? tpDe(prod.tp) : tpDe([...(r.extEtiqueta?.tipos_producto || []), ...(r.extFDS?.tipos_producto || [])]);
      const ent = r.entidadId ? await db.leer('entidades', r.entidadId) : null;
      for (const f of productoFuera({ nombre: r.nombre, tp: tpRev, h: hRev }, ent?.autorizacion)) {
        r.hallazgos.unshift({ nivel: 'ambar', ambito: 'Inscripción ROESB', texto: `${f.texto} Compruébalo con la resolución de inscripción${f.tipo === 'tp' && !prod?.tp ? ' (el TP lo ha deducido Gemini del documento)' : ''}.`, norma: CITA_AUTORIZACION, extracto: f.tipo === 'tp' ? `TP: ${tpRev.join(', ')}` : hRev.join(' ') });
      }
      const orden = { rojo: 0, ambar: 1, verde: 2 };
      r.hallazgos.sort((a, b) => orden[a.nivel] - orden[b.nivel]);
      r.hallazgos.forEach((x, k) => { if (x.nivel === 'rojo') r.confirmados[k] = true; });
      await db.guardar('revisiones', r);
      if (insp && prod) {
        prod.revisionId = r.id;
        if (!prod.nombre) prod.nombre = r.nombre;
        if (!prod.registro && r.registro) prod.registro = r.registro;
        if (!prod.h && hRev.length) prod.h = hRev.join(' ');
        if (!prod.tp && tpRev.length) prod.tp = tpRev.join(', ');
        await db.guardar('inspecciones', insp);
      }
      location.hash = `#revision/ver/${r.id}`;
    } catch (e) {
      estado.textContent = '';
      aviso(e.message, 'error');
      boton.disabled = false;
    }
  }
  return h('div', {},
    h('h2', {}, 'Nueva revisión de FDS o etiqueta'),
    !clave && h('div', { class: 'alerta' }, 'Falta tu clave de Gemini. ', h('a', { href: '#ajustes' }, 'Ponla en Ajustes'), '.'),
    insp && h('p', {}, `Vinculada a la inspección de ${insp.nombreEntidad} (${fechaES(insp.fecha)})${prod?.nombre ? `, producto ${prod.nombre}` : ''}.`),
    h('div', { class: 'tarjeta' },
      h('label', {}, 'Ficha de datos de seguridad: PDF o fotos de todas sus páginas', entradaFDS),
      h('label', {}, 'Etiqueta: fotos de todas las caras del envase', entradaEt),
      h('p', { class: 'nota' }, 'Solo se envían a Gemini estos archivos. Mejor el PDF original del proveedor que fotos. Para las fotos: plano, con buena luz y una cara por foto.'),
      boton, estado));
}

function lineaDatos(t, v) { return v ? h('div', {}, h('b', {}, t + ': '), Array.isArray(v) ? v.join(', ') : String(v)) : null; }

async function ver(id) {
  const r = await db.leer('revisiones', id);
  if (!r) throw new Error('No se encuentra la revisión.');
  const caja = (x, k) => h('div', { class: `hallazgo ${x.nivel}` },
    x.nivel !== 'verde' && h('label', { class: 'incluir' }, h('input', { type: 'checkbox', checked: !!r.confirmados?.[k], onchange: async ev => {
      r.confirmados = r.confirmados || {}; r.confirmados[k] = ev.target.checked; await db.guardar('revisiones', r);
    } }), ' Incluir en requerimiento'),
    h('span', { class: `etq ${x.nivel}` }, { rojo: 'Incumplimiento', ambar: 'Comprobar', verde: 'Correcto' }[x.nivel]), ' ',
    h('b', {}, x.ambito + ': '), x.texto,
    h('div', { class: 'norma' }, 'Base: ', x.norma),
    x.extracto && h('div', { class: 'extracto' }, 'Texto leído: ', x.extracto));
  const resumen = d => d && h('div', { class: 'tarjeta' },
    lineaDatos('Producto', d.identificador_producto), lineaDatos('UFI', d.ufi), lineaDatos('N.º de registro biocida', d.numero_registro_biocida),
    lineaDatos('Proveedor', [d.proveedor?.nombre, d.proveedor?.direccion, d.proveedor?.telefono, d.proveedor?.email].filter(Boolean).join(' · ')),
    lineaDatos('Teléfono de emergencia', d.telefono_emergencia), lineaDatos('Pictogramas', d.pictogramas), lineaDatos('Palabra de advertencia', d.palabra_advertencia),
    lineaDatos('Indicaciones H/EUH', (d.frases_h || []).map(c => FRASES_H[c] ? `${c} (${FRASES_H[c]})` : c)), lineaDatos('Consejos P', d.frases_p),
    lineaDatos('Sustancias activas', (d.sustancias_activas || []).map(s => `${s.nombre} ${s.concentracion || ''}`)),
    d.fds && lineaDatos('Fecha', [d.fds.fecha_emision && `emisión ${d.fds.fecha_emision}`, d.fds.fecha_revision && `revisión ${d.fds.fecha_revision}`, d.fds.version && `versión ${d.fds.version}`].filter(Boolean).join(' · ')),
    d.fds && (d.fds.componentes || []).length > 0 && h('table', {}, h('thead', {}, h('tr', {}, ['Componente', 'CAS', 'CE', 'Concentración', 'H'].map(t => h('th', {}, t)))),
      h('tbody', {}, d.fds.componentes.map(c => h('tr', {}, h('td', {}, c.nombre), h('td', {}, c.cas || ''), h('td', {}, c.ce || ''), h('td', {}, c.concentracion || ''), h('td', {}, (c.h || []).join(', ')))))),
    lineaDatos('Dudas de lectura', d.observaciones_lectura));
  return h('div', {},
    h('h2', {}, r.nombre),
    h('p', { class: 'nota' }, `Revisión del ${fechaES(r.fecha)} · Lectura: ${r.modelo || 'Gemini'} · Reglas: Inspector USLA`, r.nombreEntidad ? ` · ${r.nombreEntidad}` : ''),
    h('p', {}, 'Nombre para RISQ: ', h('b', {}, nombreRISQ(r.nombre)), r.registro ? ` · N.º de registro: ${r.registro}` : ''),
    h('p', { class: 'nota' }, 'Gemini solo lee el documento; las conclusiones son de las reglas de la app. Si un hallazgo parece raro, comprueba el «texto leído»: puede ser un error de lectura.'),
    h('h3', {}, 'Hallazgos'),
    (r.hallazgos || []).map(caja),
    h('div', { class: 'botones' },
      r.entidadId && h('a', { class: 'boton', href: `#revision/requerimiento/${r.entidadId}` }, 'Preparar requerimiento de la entidad'),
      h('button', { type: 'button', class: 'sec', onclick: () => window.print() }, 'Imprimir informe'),
      h('button', { type: 'button', class: 'sec', onclick: async () => { if (!confirm('¿Borrar esta revisión?')) return; await db.borrar('revisiones', r.id); location.hash = '#revision'; } }, 'Borrar')),
    r.extFDS && h('details', {}, h('summary', {}, 'Datos leídos de la FDS'), resumen(r.extFDS)),
    r.extEtiqueta && h('details', {}, h('summary', {}, 'Datos leídos de la etiqueta'), resumen(r.extEtiqueta)));
}

async function requerimiento(entidadId) {
  const ent = await db.leer('entidades', entidadId) || {};
  const revs = (await db.todos('revisiones')).filter(r => r.entidadId === entidadId).sort((a, b) => (a.fecha || '').localeCompare(b.fecha || ''));
  const plazo = Number(await db.ajuste('plazo_dias', 10));
  const caja = h('pre', { class: 'texto' }, borradorRequerimiento(revs, ent, plazo));
  const plazoIn = h('input', { type: 'number', min: 1, value: plazo, oninput: () => { caja.textContent = borradorRequerimiento(revs, ent, Number(plazoIn.value) || 10); } });
  return h('div', {},
    h('h2', {}, `Requerimiento: ${ent.nombre || ''}`),
    h('p', { class: 'nota' }, `Incluye los hallazgos marcados como «Incluir en requerimiento» de ${revs.length} revisiones. Revisa y corrige el texto antes de usarlo.`),
    h('label', {}, 'Plazo de subsanación (días)', plazoIn),
    caja,
    h('div', { class: 'botones' },
      h('button', { type: 'button', onclick: () => copiar(caja.textContent) }, 'Copiar texto'),
      h('button', { type: 'button', class: 'sec', onclick: async () => {
        const hoy = hoyISO(); const dias = Number(plazoIn.value) || 10; let n = 0;
        for (const r of revs) for (const [k, x] of (r.hallazgos || []).entries()) {
          if (!r.confirmados?.[k]) continue;
          await db.guardar('pendientes', { id: uid('pend'), entidadId, nombreEntidad: ent.nombre, inspeccionId: r.inspeccionId, revisionId: r.id, origen: 'requerimiento', ref: r.nombre,
            texto: `${r.nombre}. ${x.ambito}: ${x.texto}`, norma: x.norma, fechaInicio: hoy, plazoDias: dias, vence: sumarDias(hoy, dias), medio: 'Remisión de FDS o etiqueta corregidas a la USLA', estado: 'abierto' });
          n++;
        }
        aviso(`${n} no conformidades pasan a Seguimiento (plazo desde hoy; ajústalo a la fecha de notificación)`);
      } }, 'Registrar el requerimiento en Seguimiento')));
}
