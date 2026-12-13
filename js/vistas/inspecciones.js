import { h, uid, aviso, hoyISO, fechaES, sumarDias, copiar, nombreRISQ } from '../util.js';
import { db } from '../db.js';
import { BLOQUES, TIPOS_ENTIDAD, ACTIVIDADES_E, ACTIVIDADES_S, TP, CATEGORIAS_PELIGRO, ACREDITACIONES_RT, ACREDITACIONES_APLICADOR,
  EPIGRAFES_CERTIFICADO, ELEMENTOS_ETIQUETA, MINIMOS, CITA_CERTIFICADO } from '../datos/cuestionario2023.js';
import { productoFuera, registroFuera, codigosH, clasesDeH, autorizacionDefinida } from '../autorizacion.js';
import { borradorActa, tpDe, noConformidades, avisosMinimos, aplicaBloque, esServicio, esEstablecimiento } from '../textos.js';

export async function render([accion, id, extra]) {
  if (accion === 'nueva') return nueva(id);
  if (accion === 'ver') return ver(id, extra || 'datos');
  return lista();
}

async function lista() {
  const insp = (await db.todos('inspecciones')).sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
  const ent = Object.fromEntries((await db.todos('entidades')).map(e => [e.id, e]));
  return h('div', {},
    h('h2', {}, 'Inspecciones'),
    h('p', { class: 'nota' }, 'Para empezar una inspección, ve a ', h('a', { href: '#censo' }, 'Censo y plan'), ' y pulsa «Inspeccionar» en la entidad.'),
    insp.length ? h('table', {},
      h('thead', {}, h('tr', {}, h('th', {}, 'Fecha'), h('th', {}, 'Entidad'), h('th', {}, 'Estado'), h('th', {}, 'No conformidades'), h('th', {}, ''))),
      h('tbody', {}, insp.map(i => h('tr', {},
        h('td', {}, fechaES(i.fecha)),
        h('td', {}, ent[i.entidadId]?.nombre || i.nombreEntidad || '—'),
        h('td', {}, i.estado === 'cerrada' ? h('span', { class: `etq ${i.resultado === 'favorable' ? 'verde' : 'rojo'}` }, `Cerrada: ${i.resultado}`) : h('span', { class: 'etq ambar' }, 'Abierta')),
        h('td', {}, noConformidades(i, ent[i.entidadId]).length),
        h('td', {}, h('a', { class: 'boton sec', href: `#inspecciones/ver/${i.id}` }, 'Abrir')))))) : h('p', {}, 'Todavía no hay inspecciones.'));
}

async function nueva(entidadId) {
  const e = await db.leer('entidades', entidadId);
  if (!e) throw new Error('No se encuentra la entidad.');
  const inspectores = await db.ajuste('inspectores', '');
  const i = { id: uid('insp'), entidadId, nombreEntidad: e.nombre, tipo: e.tipo, fecha: hoyISO(), inspectores, motivo: 'Programada',
    estado: 'abierta', respuestas: {}, registro: { actividades: [], tp: [], categorias: [] }, personal: { rt: {}, aplicadores: [] },
    certificados: [], productos: [] };
  const m = MINIMOS[e.tipo] || { productos: 0, certificados: 0 };
  for (let k = 0; k < m.productos; k++) i.productos.push({ id: uid('prod'), etiqueta: {} });
  for (let k = 0; k < m.certificados; k++) i.certificados.push({ id: uid('cert'), tipo: 'plagas', epigrafesMal: [] });
  await db.guardar('inspecciones', i);
  location.replace(`#inspecciones/ver/${i.id}`);
  return h('p', {}, 'Creando…');
}

const PESTANAS = [
  ['datos', '1. Datos'], ['registro', '2. Registro'], ['b3', '3. LOMB'], ['b4', '4. Almacenamiento'], ['personal', '5. Personal'],
  ['certificados', '6. Certificados'], ['productos', '7. Productos'], ['b8', '8. Seguridad y salud'], ['acta', 'Acta y cierre'],
];

async function ver(id, pestana) {
  const i = await db.leer('inspecciones', id);
  if (!i) throw new Error('No se encuentra la inspección.');
  const e = await db.leer('entidades', i.entidadId) || { nombre: i.nombreEntidad };
  const cont = h('div', {});
  let guardarT;
  const guardar = () => { clearTimeout(guardarT); guardarT = setTimeout(() => db.guardar('inspecciones', i), 300); };
  const visibles = PESTANAS.filter(([k]) => {
    if (k === 'b4') return esEstablecimiento(i.tipo);
    if (k === 'personal' || k === 'certificados') return esServicio(i.tipo);
    return true;
  });
  const barra = h('div', { class: 'pestanas' }, visibles.map(([k, t]) => h('button', { type: 'button', class: k === pestana ? 'activa' : '', onclick: () => { location.hash = `#inspecciones/ver/${id}/${k}`; } }, t)));
  const cuerpo = {
    datos: () => pDatos(i, e, guardar),
    registro: () => pRegistro(i, e, guardar),
    b3: () => pBloque(i, 'b3', guardar),
    b4: () => pBloque(i, 'b4', guardar),
    b8: () => pBloque(i, 'b8', guardar),
    personal: () => pPersonal(i, guardar),
    certificados: () => pCertificados(i, guardar, () => ir(id, 'certificados')),
    productos: () => pProductos(i, e, guardar, () => ir(id, 'productos')),
    acta: () => pActa(i, e, guardar),
  }[pestana] || (() => pDatos(i, e, guardar));
  cont.append(
    h('h2', {}, e.nombre || 'Inspección', ' ', h('span', { class: 'nota' }, `· ${fechaES(i.fecha)} · ${TIPOS_ENTIDAD[i.tipo] || ''}`)),
    i.estado === 'cerrada' && h('div', { class: 'alerta' }, `Inspección cerrada (${i.resultado}). Puedes consultarla; si cambias algo, se guarda igualmente.`),
    barra, await cuerpo());
  return cont;
}
function ir(id, p) { const h0 = `#inspecciones/ver/${id}/${p}`; if (location.hash === h0) window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = h0; }

function campo(t, valor, onInput, tipo = 'text', extra = {}) {
  return h('label', {}, t, h(tipo === 'textarea' ? 'textarea' : 'input', { type: tipo, value: valor || '', ...extra, oninput: ev => onInput(ev.target.value) }, tipo === 'textarea' ? (valor || '') : null));
}

function pDatos(i, e, guardar) {
  return h('div', { class: 'tarjeta' },
    h('div', { class: 'fila' },
      campo('Fecha de la inspección', i.fecha, v => { i.fecha = v; guardar(); }, 'date'),
      campo('Inspectores/as', i.inspectores, v => { i.inspectores = v; guardar(); }),
      h('label', {}, 'Motivo', h('select', { onchange: ev => { i.motivo = ev.target.value; guardar(); } },
        ['Programada', 'Denuncia', 'Notificación de Seguridad Alimentaria', 'Notificación de Sanidad Ambiental', 'Comprobación de subsanación', 'Otra'].map(m => h('option', { selected: i.motivo === m }, m)))),
      h('label', {}, 'Tipo de entidad', h('select', { onchange: ev => { i.tipo = ev.target.value; guardar(); } },
        Object.entries(TIPOS_ENTIDAD).map(([k, t]) => h('option', { value: k, selected: i.tipo === k }, t))))),
    h('h3', {}, '1. Datos generales'),
    h('p', {}, h('b', {}, e.nombre), h('br'), [e.nif, e.direccion, e.municipio].filter(Boolean).join(' · '), h('br'),
      e.roesbE ? `Sección establecimientos: ${e.roesbE}` : '', e.roesbE && e.roesbS ? ' · ' : '', e.roesbS ? `Sección servicios: ${e.roesbS}` : ''),
    h('div', { class: 'fila' },
      campo('Trabajadoras', i.plantillaM, v => { i.plantillaM = v; guardar(); }, 'number', { min: 0 }),
      campo('Trabajadores', i.plantillaH, v => { i.plantillaH = v; guardar(); }, 'number', { min: 0 })),
    e.notas && h('details', {}, h('summary', {}, 'Antecedentes de la entidad'), h('p', {}, e.notas)),
    h('p', { class: 'nota' }, 'Las respuestas se guardan solas en este navegador.'),
  );
}

function checks(opciones, seleccion, onChange) {
  return h('div', { class: 'chips' }, opciones.map(([v, t]) => h('label', {}, h('input', { type: 'checkbox', checked: seleccion.includes(v), onchange: ev => {
    const s = new Set(seleccion); ev.target.checked ? s.add(v) : s.delete(v); onChange([...s]);
  } }), t)));
}

function resumenAutorizacion(e) {
  const a = e.autorizacion;
  if (!autorizacionDefinida(a)) return h('div', { class: 'alerta' }, 'No has anotado aún lo que autoriza la inscripción en el ROESB de esta entidad. ',
    e.id ? h('a', { href: `#censo/editar/${e.id}` }, 'Anótalo en el censo') : 'Anótalo en el censo', ' para que la app avise de lo que quede fuera.');
  return h('div', { class: 'nota' }, h('b', {}, 'Autorizado en el ROESB'), a.resolucion ? ` (resolución ${a.resolucion})` : '', ': ',
    [(a.actividades || []).join(', '), (a.tp || []).map(t => 'TP ' + t).join(', '), (a.categorias || []).join(', ')].filter(Boolean).join(' · '), '. ',
    e.id ? h('a', { href: `#censo/editar/${e.id}` }, 'Cambiar') : null);
}

function pRegistro(i, e, guardar) {
  const r = i.registro = i.registro || { actividades: [], tp: [], categorias: [] };
  const aviso2 = h('div', {});
  const comprobar = () => { const d = registroFuera(r, e.autorizacion); aviso2.replaceChildren(...(d.length ? [h('div', { class: 'alerta' }, h('b', {}, 'Fuera de lo autorizado: '), d.join(' '))] : [])); };
  const set = k => v => { r[k] = v; guardar(); comprobar(); };
  comprobar();
  return h('div', { class: 'tarjeta' },
    resumenAutorizacion(e),
    h('p', { class: 'nota' }, 'Marca lo que observas en la visita. La app lo compara con lo autorizado y lo añade al punto 2.4 del acta si no coincide.'),
    aviso2,
    h('h3', {}, '2.1 Actividad'),
    h('b', {}, 'Sección establecimientos'), checks(ACTIVIDADES_E.map(a => [a, a]), r.actividades, set('actividades')),
    h('b', {}, 'Sección servicios'), checks(ACTIVIDADES_S.map(a => [a, a]), r.actividades, set('actividades')),
    h('h3', {}, '2.2 Tipo de biocida'), checks(Object.entries(TP).map(([k, t]) => [Number(k), `TP ${k} ${t}`]), r.tp, set('tp')),
    h('h3', {}, '2.3 Categoría de peligro'),
    ...Object.entries({ salud: 'Peligro para la salud', fisico: 'Peligro físico', ambiente: 'Medio ambiente', adicional: 'Clase adicional' }).flatMap(([k, t]) =>
      [h('b', {}, t), checks(CATEGORIAS_PELIGRO[k].map(c => [c, c]), r.categorias, set('categorias'))]),
    h('h3', {}, 'Comprobación'),
    ...BLOQUES.find(b => b.id === 'b2').preguntas.map(p => pregunta(i, p, guardar)),
  );
}

function pregunta(i, p, guardar) {
  const r = i.respuestas[p.id] = i.respuestas[p.id] || {};
  const caja = h('div', { class: 'pregunta' + (p.nc && r.r === p.nc ? ' nc' : '') });
  if (p.tipo === 'texto') {
    caja.append(h('div', {}, h('b', {}, p.id + ' '), p.texto), h('span'), h('textarea', { class: 'obs', oninput: ev => { r.obs = ev.target.value; guardar(); } }, r.obs || ''));
    return caja;
  }
  const opciones = [['si', 'Sí'], ['no', 'No']]; if (p.np) opciones.push(['np', 'No procede']);
  const nombre = `${i.id}_${p.id}`;
  caja.append(
    h('div', {}, h('b', {}, p.id + ' '), p.texto),
    h('div', { class: 'opciones' }, opciones.map(([v, t]) => h('label', {}, h('input', { type: 'radio', name: nombre, value: v, checked: r.r === v, onchange: () => {
      r.r = v; caja.classList.toggle('nc', !!p.nc && v === p.nc); guardar();
    } }), t))),
    p.cita ? h('div', { class: 'cita' }, 'Base: ', p.cita) : null,
    h('input', { type: 'text', class: 'obs', placeholder: 'Observaciones (pasan al acta si hay no conformidad)', value: r.obs || '', oninput: ev => { r.obs = ev.target.value; guardar(); } }),
  );
  return caja;
}

function pBloque(i, id, guardar) {
  const b = BLOQUES.find(x => x.id === id);
  if (!aplicaBloque(b, i.tipo)) return h('div', { class: 'tarjeta' }, h('p', {}, 'Este apartado no se aplica a este tipo de entidad.'));
  return h('div', { class: 'tarjeta' }, h('h3', {}, b.titulo), b.nota && h('p', { class: 'nota' }, b.nota), b.preguntas.map(p => pregunta(i, p, guardar)));
}

function persona(p, acreditaciones, guardar, quitar) {
  const set = k => v => { p[k] = v; guardar(); };
  return h('div', { class: 'tarjeta' },
    h('div', { class: 'fila' },
      campo('Iniciales (no pongas nombre completo ni DNI)', p.iniciales, v => set('iniciales')(v.toUpperCase().trim()), 'text', { maxlength: 6, placeholder: 'Ej.: M.G.P.', class: 'mayus' }),
      campo('Edad', p.edad, set('edad'), 'number'),
      h('label', {}, 'Sexo', h('select', { onchange: ev => set('sexo')(ev.target.value) }, ['', 'Mujer', 'Hombre'].map(s => h('option', { selected: p.sexo === s }, s)))),
      campo('Nacionalidad', p.nacionalidad, set('nacionalidad')),
      campo('Relación laboral con la empresa', p.relacion, set('relacion')),
      p.horas !== undefined || quitar === null ? campo('Horas diarias como responsable técnico', p.horas, set('horas'), 'number') : null),
    h('b', {}, 'Acreditación'), checks(acreditaciones.map(a => [a.id, a.texto]), p.acred || [], set('acred')),
    campo('Observaciones', p.obs, set('obs')),
    quitar && h('button', { type: 'button', class: 'sec', onclick: quitar }, 'Quitar esta persona'));
}

function pPersonal(i, guardar) {
  const per = i.personal = i.personal || { rt: {}, aplicadores: [] };
  const lista = h('div', {});
  const pintar = () => lista.replaceChildren(...per.aplicadores.map((a, k) => persona(a, ACREDITACIONES_APLICADOR, guardar, () => { per.aplicadores.splice(k, 1); guardar(); pintar(); })));
  pintar();
  const tpIns = (i.registro?.tp || []);
  return h('div', {},
    h('p', { class: 'nota' }, 'Datos personales: se quedan solo en este navegador y en la copia de la unidad. ', tpIns.length ? `TP marcados en el registro: ${tpIns.join(', ')}.` : 'Marca los TP en la pestaña 2 para comprobar las acreditaciones.'),
    h('h3', {}, '5.1 Responsable técnico'), persona(per.rt, ACREDITACIONES_RT, guardar, null),
    h('h3', {}, '5.2 Aplicadores (toda la plantilla)'), lista,
    h('button', { type: 'button', onclick: () => { per.aplicadores.push({}); guardar(); pintar(); } }, 'Añadir aplicador/a'));
}

function pCertificados(i, guardar, recargar) {
  return h('div', {},
    h('p', { class: 'nota' }, `Evaluar al menos ${MINIMOS[i.tipo]?.certificados || 2} certificados del año anterior, a ser posible con el responsable técnico delante. Base: ${CITA_CERTIFICADO}; limpieza y desinfección: RD 487/2022, anexo X.`),
    i.certificados.map((c, k) => {
      const set = (kk) => v => { c[kk] = v; guardar(); };
      const sino = (kk, t) => h('div', { class: 'pregunta' }, h('div', {}, t), h('div', { class: 'opciones' }, [['si', 'Sí'], ['no', 'No']].map(([v, tt]) => h('label', {}, h('input', { type: 'radio', name: `${c.id}_${kk}`, checked: c[kk] === v, onchange: () => set(kk)(v) }), tt))));
      return h('div', { class: 'tarjeta' },
        h('h3', {}, `Certificado ${k + 1}`),
        h('div', { class: 'fila' },
          campo('Referencia o cliente', c.referencia, set('referencia')),
          h('label', {}, 'Tipo', h('select', { onchange: ev => set('tipo')(ev.target.value) }, [['plagas', 'Control de plagas'], ['LD', 'Limpieza y desinfección (legionela)']].map(([v, t]) => h('option', { value: v, selected: c.tipo === v }, t))))),
        sino('aporta', '6.1 ¿Aporta documentación de los tratamientos del último año?'),
        sino('modelo', c.tipo === 'LD' ? '6.2 ¿Se ajusta al anexo X del RD 487/2022?' : '6.2 ¿Se ajusta el modelo a la Orden 1/2018?'),
        h('b', {}, '6.3 Marca los epígrafes que faltan, están sin cumplimentar o son erróneos'),
        checks(EPIGRAFES_CERTIFICADO.map(x => [x, x]), c.epigrafesMal || [], set('epigrafesMal')),
        campo('Observaciones (en servicios sin almacén: comprobar albaranes, facturas y recibos de residuos frente a las fechas)', c.obs, set('obs'), 'textarea'),
        h('button', { type: 'button', class: 'sec', onclick: () => { i.certificados.splice(k, 1); guardar(); setTimeout(recargar, 350); } }, 'Quitar certificado'));
    }),
    h('button', { type: 'button', onclick: () => { i.certificados.push({ id: uid('cert'), tipo: 'plagas', epigrafesMal: [] }); guardar(); setTimeout(recargar, 350); } }, 'Añadir certificado'));
}

function pProductos(i, e, guardar, recargar) {
  return h('div', {},
    resumenAutorizacion(e),
    h('p', { class: 'nota' }, `Mínimo para este tipo de entidad: ${MINIMOS[i.tipo]?.productos ?? 0} productos (Criterios 2023). La FDS se revisa normalmente en el despacho: súbela en «Revisar FDS o etiqueta» vinculándola a este producto.`),
    i.productos.map((p, k) => {
      const set = kk => v => { p[kk] = v; guardar(); };
      const tri = (kk, t, np) => h('div', { class: 'pregunta' }, h('div', {}, t), h('div', { class: 'opciones' }, [['si', 'Sí'], ['no', 'No'], ...(np ? [['np', 'No procede']] : [])].map(([v, tt]) => h('label', {}, h('input', { type: 'radio', name: `${p.id}_${kk}`, checked: p[kk] === v, onchange: () => set(kk)(v) }), tt))));
      p.etiqueta = p.etiqueta || {};
      const fuera = h('div', {});
      const comprobar = () => {
        const d = productoFuera({ nombre: p.nombre || `Producto ${k + 1}`, tp: tpDe(p.tp), h: codigosH(p.h) }, e.autorizacion);
        const cl = clasesDeH(codigosH(p.h));
        fuera.replaceChildren(
          cl.length ? h('p', { class: 'nota' }, 'Clases de peligro según las frases H: ', [...new Set(cl.flatMap(x => x.posibles))].join(', '), '.') : '',
          ...d.map(x => h('div', { class: 'alerta' }, h('b', {}, 'Fuera de la autorización: '), x.texto)));
      };
      const setC = kk => v => { set(kk)(v); comprobar(); };
      comprobar();
      return h('div', { class: 'tarjeta' },
        h('h3', {}, `Producto ${k + 1}`),
        h('div', { class: 'fila' },
          campo('Nombre comercial', p.nombre, set('nombre')),
          campo('N.º de registro (tal como aparece en la etiqueta)', p.registro, set('registro')),
          campo('Lote, n.º de envases y capacidad (si hay que retirar)', p.lote, set('lote'))),
        h('div', { class: 'fila' },
          campo('Tipo de producto (TP, p. ej. 2 o 2, 4)', Array.isArray(p.tp) ? p.tp.join(', ') : p.tp, setC('tp')),
          campo('Frases H de la etiqueta (p. ej. H301 H410)', p.h, setC('h'))),
        fuera,
        p.nombre && h('p', { class: 'nota' }, 'Nombre para RISQ: ', h('b', {}, nombreRISQ(p.nombre))),
        tri('rob', '7.1 ¿Está registrado en el registro de biocidas (ROB)?', true),
        h('b', {}, '7.2 Elementos de la etiqueta'),
        ELEMENTOS_ETIQUETA.map(el => h('div', { class: 'pregunta' }, h('div', {}, el.texto, h('div', { class: 'nota' }, el.cita)),
          h('div', { class: 'opciones' }, [['ok', 'Correcto'], ['mal', 'Mal o falta'], ['np', 'No procede']].map(([v, t]) => h('label', {}, h('input', { type: 'radio', name: `${p.id}_et_${el.id}`, checked: p.etiqueta[el.id] === v, onchange: () => { p.etiqueta[el.id] = v; guardar(); } }), t))))),
        tri('fdsAporta', '7.3 ¿Aporta la FDS? (si no, requerimiento de 10 días)'),
        tri('coincide', '7.3.1 ¿La etiqueta coincide con la FDS?'),
        tri('fdsIdioma', '7.3.2 ¿La FDS está en castellano?'),
        campo('Observaciones', p.obs, set('obs')),
        h('div', { class: 'botones' },
          p.revisionId ? h('a', { class: 'boton sec', href: `#revision/ver/${p.revisionId}` }, 'Ver revisión de FDS y etiqueta')
            : h('a', { class: 'boton sec', href: `#revision/nueva/${i.id}/${p.id}` }, 'Revisar FDS o etiqueta con Gemini'),
          h('button', { type: 'button', class: 'sec', onclick: () => { i.productos.splice(k, 1); guardar(); setTimeout(recargar, 350); } }, 'Quitar producto')));
    }),
    h('button', { type: 'button', onclick: () => { i.productos.push({ id: uid('prod'), etiqueta: {} }); guardar(); setTimeout(recargar, 350); } }, 'Añadir producto'));
}

async function pActa(i, e, guardar) {
  const plazo = Number(await db.ajuste('plazo_dias', 10));
  i.plazoDias = i.plazoDias || plazo;
  const nc = noConformidades(i, e);
  const avisos = avisosMinimos(i);
  const sinResponder = BLOQUES.filter(b => aplicaBloque(b, i.tipo)).flatMap(b => b.preguntas).filter(p => p.tipo !== 'texto' && !i.respuestas[p.id]?.r).map(p => p.id);
  const salida = h('pre', { class: 'texto' });
  const regenerar = () => { salida.textContent = borradorActa(i, e); };
  regenerar();
  const cerrar = async (resultado) => {
    i.estado = 'cerrada'; i.resultado = resultado; i.textoActa = salida.textContent;
    await db.guardar('inspecciones', i);
    const existentes = (await db.todos('pendientes')).filter(p => p.inspeccionId === i.id);
    for (const n of nc) {
      if (existentes.some(p => p.ref === n.ref && p.texto === n.texto)) continue;
      const dias = n.plazo || i.plazoDias;
      await db.guardar('pendientes', { id: uid('pend'), entidadId: i.entidadId, nombreEntidad: e.nombre, inspeccionId: i.id, origen: 'acta', ref: n.ref,
        texto: n.texto, norma: n.cita, fechaInicio: i.fecha, plazoDias: dias, vence: sumarDias(i.fecha, dias), medio: i.medioComprobacion || 'Remisión de documentación a la USLA', estado: 'abierto' });
    }
    const ent = await db.leer('entidades', i.entidadId);
    if (ent) { ent.ultimaInspeccion = i.fecha; await db.guardar('entidades', ent); }
    aviso('Inspección cerrada' + (nc.length ? `; ${nc.length} no conformidades pasan a Seguimiento` : ''));
    location.hash = '#inspecciones';
  };
  return h('div', {},
    (avisos.length || sinResponder.length) ? h('div', { class: 'alerta' },
      avisos.map(a => h('div', {}, a)),
      sinResponder.length ? h('div', {}, `Preguntas sin responder: ${sinResponder.join(', ')}.`) : null) : null,
    h('div', { class: 'tarjeta' },
      h('div', { class: 'fila' },
        campo('Plazo de subsanación (días)', i.plazoDias, v => { i.plazoDias = Number(v) || 10; guardar(); regenerar(); }, 'number', { min: 1 }),
        campo('Cómo se comprobará la subsanación', i.medioComprobacion || 'Remisión de documentación a la USLA', v => { i.medioComprobacion = v; guardar(); regenerar(); })),
      h('p', { class: 'nota' }, 'Ninguna ley fija el plazo de subsanación: se pone el que se considere oportuno (Criterios 2023, ap. 3). Para las FDS que no estén disponibles, 10 días.'),
      h('div', { class: 'chips' },
        h('label', {}, h('input', { type: 'checkbox', checked: !!i.pendienteRevision, onchange: ev => { i.pendienteRevision = ev.target.checked; guardar(); regenerar(); } }), 'Queda pendiente revisión documental'),
        h('label', {}, h('input', { type: 'checkbox', checked: !!i.retirada, onchange: ev => { i.retirada = ev.target.checked; guardar(); regenerar(); } }), 'Recomendar retirada voluntaria de productos')),
      campo('Recomendaciones (opcional)', i.recomendaciones, v => { i.recomendaciones = v; guardar(); regenerar(); }, 'textarea')),
    h('h3', {}, `Borrador para el acta (${nc.length} no conformidades)`),
    h('p', { class: 'nota' }, 'El acta es abierta: revisa este texto, corrígelo si hace falta y cópialo al acta.'),
    salida,
    h('div', { class: 'botones' },
      h('button', { type: 'button', onclick: () => copiar(salida.textContent) }, 'Copiar texto'),
      h('button', { type: 'button', class: 'sec', onclick: () => window.print() }, 'Imprimir')),
    h('div', { class: 'tarjeta' },
      h('h3', {}, 'Cerrar la inspección'),
      h('p', {}, 'Al cerrar, cada no conformidad pasa a Seguimiento con su plazo. Después registra la evaluación final en la aplicación ROESB y los productos en RISQ.'),
      h('div', { class: 'botones' },
        h('button', { type: 'button', onclick: () => cerrar('favorable') }, 'Cerrar como favorable'),
        h('button', { type: 'button', class: 'peligro', onclick: () => cerrar('no favorable') }, 'Cerrar como no favorable'),
        h('button', { type: 'button', class: 'sec', onclick: async () => {
          if (!confirm('¿Borrar esta inspección? No se puede deshacer.')) return;
          await db.borrar('inspecciones', i.id); location.hash = '#inspecciones';
        } }, 'Borrar inspección'))),
  );
}
