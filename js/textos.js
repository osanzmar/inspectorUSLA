// Borradores de texto para el acta (abierta) y el requerimiento. El inspector los revisa y los copia.
import { BLOQUES, MINIMOS, EPIGRAFES_CERTIFICADO, ELEMENTOS_ETIQUETA, CITA_CERTIFICADO, CITA_FORMACION_RT, CITA_FORMACION_AP } from './datos/cuestionario2023.js';
import { fechaES } from './util.js';
import { productoFuera, registroFuera, codigosH, CITA_AUTORIZACION } from './autorizacion.js';

// Redacción de cada no conformidad del cuestionario.
const REDACCION = {
  '2.4': 'La actividad, los tipos de producto o las categorías de peligro observados no coinciden con los del certificado de inscripción en el ROESB.',
  '3.0': 'No dispone de Libro Oficial de Movimientos de Biocidas, obligatorio por comercializar o aplicar biocidas de las clases de peligro de la Orden 1/2018, art. 3.1.b.',
  '3.1': 'No se ha podido supervisar el Libro Oficial de Movimientos de productos fitosanitarios.',
  '3.2.1': 'El LOMB no recoge la fecha de adquisición, cesión o aplicación del producto.',
  '3.2.2': 'El LOMB no recoge la identificación del biocida (nombre comercial y n.º de registro).',
  '3.2.3': 'El LOMB no recoge el número de lote de fabricación.',
  '3.2.4': 'El LOMB no recoge la cantidad de producto.',
  '3.2.5': 'El LOMB no recoge la identificación del suministrador, receptor o cliente.',
  '3.2.6': 'El LOMB no recoge la firma del receptor.',
  '3.2.7': 'No conserva los albaranes de los cinco años anteriores.',
  '4.1': 'El local no está separado por pared de obra de viviendas u otros locales frecuentados por personas.',
  '4.2': 'El lugar de almacenamiento no dispone de ventilación natural o forzada con salida al exterior.',
  '4.4': 'El local está ubicado en una planta elevada de un edificio habitado.',
  '4.5': 'No dispone de equipos de detección y protección personal.',
  '4.7': 'Hay productos con clase de peligro distinta a la del certificado de inscripción en el ROESB.',
  '4.7.2': 'En el punto de venta, los plaguicidas o biocidas no están en estanterías o lugares independientes de piensos y alimentos.',
  '4.7.3': 'En el almacén, los plaguicidas o biocidas no están separados por pared de la zona de piensos y alimentos.',
  '4.8': 'Hay envases rotos o sin precinto.',
  '4.9': 'Se vende a granel algún plaguicida o biocida.',
  '4.10': 'El riesgo químico no está señalizado adecuadamente en el local.',
  '4.11': 'No dispone de sistemas de extinción de incendios adecuados.',
  '8.1': 'No dispone de servicio de prevención de riesgos laborales.',
  '8.2': 'No se ofrece vigilancia de la salud al personal.',
  '8.5': 'No tiene justificación documental de la gestión de envases y residuos.',
};

/** Lista de no conformidades de una inspección, a partir de las respuestas. */
/** Acepta [2, 4] o "2, 4" o "TP2 TP4". */
export const tpDe = v => (Array.isArray(v) ? v : String(v || '').match(/\d+/g) || []).map(Number).filter(n => n >= 1 && n <= 22);

export function noConformidades(insp, entidad = null) {
  const nc = [];
  const aut = entidad?.autorizacion;
  const r = insp.respuestas || {};
  for (const b of BLOQUES) {
    if (!aplicaBloque(b, insp.tipo)) continue;
    for (const p of b.preguntas) {
      const resp = r[p.id]?.r;
      if (p.nc && resp === p.nc) nc.push({ ref: p.id, texto: REDACCION[p.id] || `${p.texto} Respuesta: ${resp === 'si' ? 'Sí' : 'No'}.`, cita: p.cita, obs: r[p.id]?.obs || '' });
    }
  }
  // Actividad, TP y clases observados frente a la inscripción en el ROESB
  const difReg = registroFuera(insp.registro, aut);
  if (difReg.length) {
    const previa = nc.find(x => x.ref === '2.4');
    const texto = `Lo observado no coincide con la resolución de inscripción en el ROESB. ${difReg.join(' ')} Cualquier modificación que afecte a la actividad, a los tipos de biocidas o a su clase de peligro requiere resolución previa.`;
    if (previa) previa.texto = texto; else nc.push({ ref: '2.4', texto, cita: CITA_AUTORIZACION, obs: insp.respuestas?.['2.4']?.obs || '' });
  }
  // Personal (servicios)
  const per = insp.personal || {};
  if (esServicio(insp.tipo)) {
    if (per.rt && per.rt.iniciales && !(per.rt.acred || []).length) nc.push({ ref: '5.1', texto: `La persona que actúa como responsable técnico (${per.rt.iniciales}) no acredita la capacitación exigida.`, cita: CITA_FORMACION_RT, obs: per.rt.obs || '' });
    for (const a of per.aplicadores || []) {
      if (a.iniciales && !(a.acred || []).length) nc.push({ ref: '5.2', texto: `La persona que actúa como aplicadora (${a.iniciales}) no acredita la capacitación exigida.`, cita: CITA_FORMACION_AP, obs: a.obs || '' });
    }
  }
  // Certificados
  (insp.certificados || []).forEach((c, i) => {
    const malos = c.epigrafesMal || [];
    const fallos = [c.aporta === 'no' && 'no aporta documentación de los tratamientos del último año', c.modelo === 'no' && 'el modelo no se ajusta a la Orden 1/2018', malos.length && `epígrafes ausentes, sin cumplimentar o erróneos: ${malos.join(', ')}`].filter(Boolean);
    if (fallos.length) nc.push({ ref: `6 (cert. ${i + 1}${c.referencia ? ' ' + c.referencia : ''})`, texto: `Certificado de ${c.tipo === 'LD' ? 'limpieza y desinfección' : 'control de plagas'} ${c.referencia || i + 1}: ${fallos.join('; ')}.`, cita: c.tipo === 'LD' ? 'RD 487/2022, anexo X' : CITA_CERTIFICADO, obs: c.obs || '' });
  });
  // Productos
  (insp.productos || []).forEach((p, i) => {
    const nom = p.nombre || `producto ${i + 1}`;
    if (p.rob === 'no') nc.push({ ref: `7 (${nom})`, texto: `El producto ${nom} no está inscrito en el registro de biocidas (o tiene el registro caducado). Consultar con SSCC antes de decidir (Criterios 2023, ap. 7.1.1).`, cita: 'RD 1054/2002; RD 3349/1983; Reglamento (UE) 528/2012, art. 17', obs: p.obs || '', producto: true });
    const malEt = ELEMENTOS_ETIQUETA.filter(e => p.etiqueta?.[e.id] === 'mal');
    if (malEt.length) nc.push({ ref: `7 (${nom})`, texto: `Etiqueta de ${nom}: ${malEt.map(e => e.texto.toLowerCase()).join('; ')} incorrecto o ausente.`, cita: malEt.map(e => e.cita).join('; '), obs: '', producto: true });
    if (p.fdsAporta === 'no') nc.push({ ref: `7 (${nom})`, texto: `No dispone de la FDS de ${nom}. Se requiere su remisión a la USLA en el plazo de 10 días.`, cita: 'Reglamento (CE) 1907/2006, art. 31', obs: '', plazo: 10, producto: true });
    if (p.coincide === 'no') nc.push({ ref: `7 (${nom})`, texto: `La información de la etiqueta de ${nom} no coincide con su FDS.`, cita: 'Reglamento (CE) 1907/2006, anexo II, 2.2', obs: '', producto: true });
    for (const f of productoFuera({ nombre: nom, tp: tpDe(p.tp), h: codigosH(p.h) }, aut)) nc.push({ ref: `2.4 (${nom})`, texto: `${f.texto} Cualquier modificación que afecte a los tipos de biocidas o a su clase de peligro requiere resolución previa.`, cita: CITA_AUTORIZACION, obs: '', producto: true });
    if (p.fdsIdioma === 'no') nc.push({ ref: `7 (${nom})`, texto: `La FDS de ${nom} no está en castellano.`, cita: 'Reglamento (CE) 1907/2006, art. 31.5', obs: '', producto: true });
  });
  return nc;
}

export function esServicio(tipo) { return tipo === 'S' || tipo === 'ES'; }
export function esEstablecimiento(tipo) { return ['E', 'ES', 'F'].includes(tipo); }
export function aplicaBloque(b, tipo) {
  if (b.aplica === 'T') return true;
  if (b.aplica === 'E') return esEstablecimiento(tipo);
  if (b.aplica === 'S') return esServicio(tipo);
  return true;
}

/** Avisos de mínimos de muestra (Criterios 2023, ap. 5 y 6.2). */
export function avisosMinimos(insp) {
  const m = MINIMOS[insp.tipo] || { productos: 0, certificados: 0 };
  const av = [];
  const np = (insp.productos || []).filter(p => p.nombre).length;
  const nc = (insp.certificados || []).length;
  if (np < m.productos) av.push(`Se han revisado ${np} productos; los criterios piden al menos ${m.productos} para este tipo de entidad.`);
  if (nc < m.certificados) av.push(`Se han revisado ${nc} certificados; los criterios piden al menos ${m.certificados}.`);
  return av;
}

/** Borrador del acta (abierta). */
export function borradorActa(insp, entidad, opciones = {}) {
  const nc = noConformidades(insp, entidad);
  const plazo = insp.plazoDias || opciones.plazoDias || 10;
  const L = [];
  L.push(`Inspección realizada el ${fechaES(insp.fecha)} a ${entidad?.nombre || '—'}${entidad?.roesbE ? `, n.º ROESB establecimientos ${entidad.roesbE}` : ''}${entidad?.roesbS ? `, n.º ROESB servicios ${entidad.roesbS}` : ''}.`);
  L.push('');
  const revisados = (insp.productos || []).filter(p => p.nombre).map(p => p.nombre);
  if (revisados.length) L.push(`Productos revisados: ${revisados.join(', ')}.`);
  if ((insp.certificados || []).length) L.push(`Certificados revisados: ${(insp.certificados || []).map((c, i) => c.referencia || `n.º ${i + 1}`).join(', ')}.`);
  L.push('');
  if (!nc.length) L.push('Durante la inspección presencial no se evidencian no conformidades.');
  else {
    L.push('Se observan las siguientes no conformidades:');
    nc.forEach((n, i) => {
      L.push(`${i + 1}. ${n.texto}${n.obs ? ' ' + n.obs : ''}`);
      L.push(`   Normativa: ${n.cita || 'por concretar'}.`);
      L.push(`   Plazo de subsanación: ${n.plazo || plazo} días. Comprobación: ${insp.medioComprobacion || 'remisión de documentación a la USLA'}.`);
    });
  }
  const pendRev = (insp.productos || []).filter(p => p.nombre && p.fdsAporta === 'si' && !p.revisionId).map(p => p.nombre);
  if (pendRev.length || insp.pendienteRevision) {
    L.push('');
    L.push(`Queda pendiente la revisión documental${pendRev.length ? ` de las FDS y etiquetas de: ${pendRev.join(', ')}` : ''}. Si se confirman no conformidades, se comunicarán por escrito a la entidad.`);
  }
  if (insp.retirada) {
    L.push('');
    L.push('Se recomienda a la entidad la retirada voluntaria de los productos indicados. De no hacerlo, se procederá al inicio de medidas cautelares (Ley 10/2014, de Salud de la Comunitat Valenciana, art. 86.2).');
  }
  if (insp.recomendaciones) { L.push(''); L.push('Recomendaciones: ' + insp.recomendaciones); }
  return L.join('\n');
}

/** Borrador de requerimiento tras la revisión documental de FDS y etiquetas. */
export function borradorRequerimiento(revisiones, entidad, plazoDias = 10) {
  const L = [];
  L.push(`Tras la revisión documental de las fichas de datos de seguridad y etiquetas de productos de ${entidad?.nombre || 'la entidad'}, se han detectado las siguientes no conformidades:`);
  L.push('');
  let n = 0;
  for (const r of revisiones) {
    const conf = (r.hallazgos || []).filter((h, i) => r.confirmados?.[i]);
    if (!conf.length) continue;
    L.push(`Producto: ${r.nombre}${r.registro ? ` (n.º de registro ${r.registro})` : ''}`);
    for (const h of conf) { n++; L.push(`${n}. ${h.ambito}: ${h.texto} (${h.norma}).`); }
    L.push('');
  }
  if (!n) return 'No hay no conformidades confirmadas. Marca en cada revisión las que quieras incluir.';
  L.push(`Se requiere su subsanación en el plazo de ${plazoDias} días desde la recepción de este escrito, remitiendo a la USLA la documentación corregida (FDS o etiqueta) o justificación de las medidas adoptadas.`);
  return L.join('\n');
}
