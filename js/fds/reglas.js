// Motor de reglas: decide sobre los datos que extrae Gemini. Cada hallazgo cita norma y artículo.
// nivel: 'rojo' (incumplimiento), 'ambar' (duda: comprobar), 'verde' (correcto).
import { FRASES_H, FRASES_P } from '../datos/frases.js';
import { H_PICTOGRAMA, H_PELIGRO, H_ATENCION, H_SIN_PALABRA, H_SOLO_SGA, H_LOMB, MENCIONES_PROHIBIDAS, SECCIONES_FDS } from '../datos/clp.js';

const REACH = 'Reglamento (CE) 1907/2006 (REACH)';
const CLP = 'Reglamento (CE) 1272/2008 (CLP)';
const BPR = 'Reglamento (UE) 528/2012 (biocidas)';

const lista = x => Array.isArray(x) ? x.filter(v => v !== null && v !== undefined && String(v).trim() !== '') : [];
const norm = c => String(c || '').replace(/\s+/g, '').replace(/^EUH/i, 'EUH').replace(/^h/, 'H').replace(/^p/, 'P');
const separarP = arr => [...new Set(lista(arr).flatMap(c => norm(c).split('+')).filter(Boolean))];
const separarH = arr => [...new Set(lista(arr).flatMap(c => norm(c).split('+')).filter(Boolean))];

export function casValido(cas) {
  const m = String(cas || '').trim().match(/^(\d{2,7})-(\d{2})-(\d)$/);
  if (!m) return null; // no tiene formato CAS
  const dig = (m[1] + m[2]).split('').reverse();
  const suma = dig.reduce((s, d, i) => s + Number(d) * (i + 1), 0);
  return suma % 10 === Number(m[3]);
}
export function ceValido(ce) {
  const m = String(ce || '').trim().match(/^(\d{3})-(\d{3})-(\d)$/);
  if (!m) return null;
  const d = (m[1] + m[2]).split('').map(Number);
  const suma = d.reduce((s, x, i) => s + x * (i + 1), 0) % 11;
  return suma === Number(m[3]);
}

// Formatos de número de registro de biocidas (Criterios de inspección 2023, ap. 7.1.1, y autorizaciones del BPR).
export function formatoRegistroBiocida(n) {
  const s = String(n || '').toUpperCase().replace(/\s+/g, '');
  if (/^\d{2}-\d{2,6}-\d{4,5}(-HA)?$/.test(s)) return 'Registro de plaguicidas (RD 3349/1983)';
  if (/^ES\/(AA|RM)-\d{4}-\d{1,2}-\d{3,5}$/.test(s)) return 'Registro Oficial de Biocidas (RD 1054/2002)';
  if (/^ES\/[A-Z()]+-\d{4}-\d{1,2}(-\d{1,2})*-\d{3,6}(-\d+)?$/.test(s)) return 'Autorización nacional (Reglamento (UE) 528/2012)';
  if (/^EU-\d{7}-\d{4}$/.test(s)) return 'Autorización de la Unión (Reglamento (UE) 528/2012)';
  return null;
}

function anio(texto) {
  const m = String(texto || '').match(/(19|20)\d{2}/g);
  return m ? Math.max(...m.map(Number)) : null;
}

function nuevo(nivel, ambito, texto, norma, extracto) { return { nivel, ambito, texto, norma, extracto: extracto || '' }; }

/** Reglas comunes a FDS (sección 2.2) y etiqueta: frases, pictogramas y palabra de advertencia. */
function reglasElementos(d, ambito, out, normaBase) {
  const hs = separarH(d.frases_h), ps = separarP(d.frases_p);
  const picts = [...new Set(lista(d.pictogramas).map(p => String(p).toUpperCase().replace('SGA', 'GHS')))];
  const palabra = String(d.palabra_advertencia || '').trim().toLowerCase();

  const sga = hs.filter(c => H_SOLO_SGA.has(c));
  if (sga.length) out.push(nuevo('rojo', ambito, `Usa indicaciones del SGA de la ONU que no existen en la UE: ${sga.join(', ')}. Suele indicar una ficha o etiqueta hecha para fuera de la UE.`, `${CLP}, art. 21 y anexo III`, sga.join(', ')));
  const desconocidas = hs.filter(c => !FRASES_H[c] && !H_SOLO_SGA.has(c));
  if (desconocidas.length) out.push(nuevo('ambar', ambito, `Códigos H/EUH que no figuran en el anexo III de CLP (puede ser un error de lectura): ${desconocidas.join(', ')}.`, `${CLP}, anexo III`, desconocidas.join(', ')));
  const pDesc = ps.filter(c => !FRASES_P[c]);
  if (pDesc.length) out.push(nuevo('ambar', ambito, `Consejos de prudencia que no figuran en el anexo IV de CLP (puede ser un error de lectura o un código antiguo): ${pDesc.join(', ')}.`, `${CLP}, anexo IV`, pDesc.join(', ')));

  const hClp = hs.filter(c => c.startsWith('H') && !H_SOLO_SGA.has(c));
  if (!hClp.length) return { hs, ps, picts, palabra };

  // Pictogramas
  const necesarios = new Set(hClp.map(c => H_PICTOGRAMA[c]).filter(Boolean));
  if (necesarios.has('GHS06')) necesarios.delete('GHS07'); // art. 26.1.b
  if (necesarios.has('GHS05')) { const resto = hClp.filter(c => H_PICTOGRAMA[c] === 'GHS07' && !['H315', 'H319'].includes(c)); if (!resto.length) necesarios.delete('GHS07'); } // art. 26.1.c
  if (hClp.includes('H334')) { const resto = hClp.filter(c => H_PICTOGRAMA[c] === 'GHS07' && !['H315', 'H319', 'H317'].includes(c)); if (!resto.length) necesarios.delete('GHS07'); } // art. 26.1.d
  if (hClp.includes('H290') && hClp.every(c => c === 'H290' || H_PICTOGRAMA[c] !== 'GHS05')) { /* H290 solo: GHS05 obligatorio */ }
  const faltan = [...necesarios].filter(p => !picts.includes(p));
  const sobran = picts.filter(p => !necesarios.has(p));
  if (faltan.length) out.push(nuevo('rojo', ambito, `Faltan pictogramas que corresponden a sus indicaciones de peligro: ${faltan.join(', ')}. Comprobar que no sea un error de lectura de la imagen.`, `${CLP}, art. 19 y anexo I (partes 2 a 5); art. 26`, `H: ${hClp.join(', ')} · Pictogramas: ${picts.join(', ') || 'ninguno'}`));
  if (sobran.length) out.push(nuevo('ambar', ambito, `Pictogramas que no se deducen de las indicaciones H leídas: ${sobran.join(', ')}. Puede faltar una indicación H, o el pictograma sobra (art. 26 prohíbe GHS07 junto a GHS06).`, `${CLP}, arts. 19 y 26`, `Pictogramas: ${picts.join(', ')}`));
  if (!faltan.length && !sobran.length && picts.length) out.push(nuevo('verde', ambito, `Pictogramas coherentes con las indicaciones de peligro (${picts.join(', ')}).`, `${CLP}, arts. 19 y 26`));

  // Palabra de advertencia
  const conPeligro = hClp.filter(c => H_PELIGRO.has(c));
  const necesitaPalabra = hClp.some(c => !H_SIN_PALABRA.has(c));
  if (!palabra && necesitaPalabra) out.push(nuevo('rojo', ambito, 'No aparece la palabra de advertencia.', `${CLP}, arts. 17.1.e y 20`));
  else if (palabra) {
    if (conPeligro.length && /atenci/.test(palabra) && !/peligro/.test(palabra)) out.push(nuevo('rojo', ambito, `Pone «Atención», pero ${conPeligro.join(', ')} exige «Peligro».`, `${CLP}, art. 20 y anexo I`, d.palabra_advertencia));
    else if (/atenci/.test(palabra) && /peligro/.test(palabra)) out.push(nuevo('rojo', ambito, 'Aparecen a la vez «Peligro» y «Atención».', `${CLP}, art. 20.3`, d.palabra_advertencia));
    else if (!conPeligro.length && /peligro/.test(palabra) && hClp.every(c => H_ATENCION.has(c) || H_SIN_PALABRA.has(c))) out.push(nuevo('ambar', ambito, 'Pone «Peligro», pero las indicaciones leídas solo llevan «Atención». Comprobar si falta alguna indicación H.', `${CLP}, art. 20 y anexo I`, d.palabra_advertencia));
    else if (!/^(peligro|atenci[oó]n)$/.test(palabra)) out.push(nuevo('ambar', ambito, `Palabra de advertencia no reconocida: «${d.palabra_advertencia}».`, `${CLP}, art. 20`));
    else out.push(nuevo('verde', ambito, `Palabra de advertencia coherente: «${d.palabra_advertencia}».`, `${CLP}, art. 20`));
  }
  return { hs, ps, picts, palabra };
}

function reglasFDS(d, out) {
  const f = d.fds || {};
  const A = 'FDS';
  // Idioma
  if (d.idioma_principal && d.idioma_principal.toLowerCase() !== 'es') out.push(nuevo('rojo', A, `La FDS no está en castellano (idioma detectado: ${d.idioma_principal}).`, `${REACH}, art. 31.5`));
  else if (lista(d.palabras_en_otro_idioma).length) out.push(nuevo('ambar', A, 'Hay palabras o frases en otro idioma.', `${REACH}, art. 31.5`, lista(d.palabras_en_otro_idioma).slice(0, 6).join(' · ')));
  // Secciones
  const nums = new Set(lista(f.secciones).map(s => Number(s.numero)));
  const faltan = SECCIONES_FDS.map((t, i) => i + 1).filter(n => !nums.has(n));
  if (faltan.length) out.push(nuevo('rojo', A, `Faltan secciones: ${faltan.join(', ')}.`, `${REACH}, art. 31.6 y anexo II, parte B`));
  else out.push(nuevo('verde', A, 'Tiene las 16 secciones.', `${REACH}, art. 31.6`));
  // Fecha y versión
  if (!f.fecha_emision && !f.fecha_revision) out.push(nuevo('rojo', A, 'No se indica la fecha de emisión ni de revisión.', `${REACH}, art. 31.6 y anexo II, 0.2.5`));
  if (f.fecha_revision && !f.indica_version_sustituida) out.push(nuevo('ambar', A, 'Es una revisión, pero no indica qué versión sustituye.', `${REACH}, anexo II, 0.2.5`));
  if (f.fecha_revision && f.seccion16_indica_cambios === false) out.push(nuevo('ambar', A, 'Es una revisión y la sección 16 no señala los cambios (salvo que se indiquen en otra parte).', `${REACH}, anexo II, 0.2.5 y sección 16, letra a)`));
  const a = anio(f.fecha_revision || f.fecha_emision);
  if (a && a < 2021) out.push(nuevo('ambar', A, `La FDS es de ${a}: anterior a la aplicación del anexo II modificado por el Reglamento (UE) 2020/878 (obligatorio desde el 01/01/2023).`, 'Reglamento (UE) 2020/878, art. 2'));
  // Sección 1
  if (!d.identificador_producto) out.push(nuevo('rojo', A, 'No se ha encontrado el identificador del producto.', `${REACH}, anexo II, 1.1`));
  const pr = d.proveedor || {};
  const faltaProv = [!pr.nombre && 'nombre', !pr.direccion && 'dirección completa', !pr.telefono && 'teléfono', !pr.email && 'correo electrónico de la persona competente'].filter(Boolean);
  if (faltaProv.length) out.push(nuevo('rojo', A, `Datos del proveedor incompletos: falta ${faltaProv.join(', ')}.`, `${REACH}, anexo II, 1.3`));
  if (pr.pais && !/espa|spain|\bes\b/i.test(pr.pais) && !/(alemania|francia|italia|portugal|b[eé]lgica|pa[ií]ses bajos|holanda|austria|irlanda|polonia|suecia|dinamarca|finlandia|grecia|chequia|rep[uú]blica checa|eslovaquia|eslovenia|croacia|hungr[ií]a|rumania|rumanía|bulgaria|letonia|lituania|estonia|luxemburgo|malta|chipre|germany|france|italy|belgium|netherlands|poland|sweden|denmark|ireland|austria)/i.test(pr.pais)) out.push(nuevo('ambar', A, `El proveedor está en ${pr.pais}, fuera de la UE: comprobar quién comercializa el producto en España y que figure su dirección y teléfono.`, `${REACH}, anexo II, 1.3`, pr.pais));
  const tel = String(d.telefono_emergencia || '');
  if (!tel) out.push(nuevo('rojo', A, 'No hay teléfono de emergencia.', `${REACH}, anexo II, 1.4`));
  else if (!/91\s?562\s?04\s?20|915\s?620\s?420/.test(tel.replace(/[^\d ]/g, ' '))) out.push(nuevo('ambar', A, 'No figura el Servicio de Información Toxicológica (91 562 04 20), el organismo oficial en España. Si da otro teléfono, debe indicar sus limitaciones de horario o idioma.', `${REACH}, anexo II, 1.4; ${CLP}, art. 45`, tel));
  if (!f.usos_identificados) out.push(nuevo('ambar', A, 'No se ha encontrado la descripción de los usos identificados.', `${REACH}, anexo II, 1.2`));
  // UFI
  const peligrosa = separarH(d.frases_h).some(c => c.startsWith('H') && !H_SOLO_SGA.has(c));
  if (peligrosa && !d.ufi) out.push(nuevo('ambar', A, 'No aparece el UFI. Es obligatorio en la etiqueta de mezclas peligrosas notificadas; en la FDS solo es obligatorio si el proveedor decide indicarlo, y entonces debe ir en 1.1.', `${REACH}, anexo II, 1.1; ${CLP}, art. 25.7 y anexo VIII, parte A, 5`));
  // Sección 2: elementos
  const el = reglasElementos(d, A, out);
  // Sección 3: componentes
  for (const c of lista(f.componentes)) {
    const nombre = c.nombre || 'componente';
    if (c.cas) { const v = casValido(c.cas); if (v === false) out.push(nuevo('ambar', A, `El número CAS de ${nombre} no supera el dígito de control: error de la ficha o de lectura.`, `${REACH}, anexo II, 3.2.1`, c.cas)); }
    if (c.ce) { const v = ceValido(c.ce); if (v === false) out.push(nuevo('ambar', A, `El número CE de ${nombre} no supera el dígito de control: error de la ficha o de lectura.`, `${REACH}, anexo II, 3.2.1`, c.ce)); }
    if (!c.cas && !c.ce && !c.indice) out.push(nuevo('ambar', A, `El componente ${nombre} no tiene CAS, CE ni número índice. Si es confidencial, debe dar un nombre alternativo registrado (art. 24 de CLP).`, `${REACH}, anexo II, 3.2.1; ${CLP}, art. 24`));
    if (!c.concentracion) out.push(nuevo('ambar', A, `No consta la concentración de ${nombre}.`, `${REACH}, anexo II, 3.2.1 y 3.2.4`));
    const hc = separarH(c.h);
    const sga = hc.filter(x => H_SOLO_SGA.has(x));
    if (sga.length) out.push(nuevo('rojo', A, `El componente ${nombre} usa indicaciones del SGA no adoptadas en la UE: ${sga.join(', ')}.`, `${CLP}, anexo III`));
  }
  // Coherencia 2 y 3: H de componentes sin reflejo en la mezcla (orientativo).
  const hMezcla = new Set(el.hs);
  const hCmr = lista(f.componentes).flatMap(c => separarH(c.h)).filter(x => /^H3(40|50|60)/.test(x));
  if (hCmr.length && !el.hs.some(x => /^H3(40|41|50|51|60|61)/.test(x))) out.push(nuevo('ambar', A, `Hay componentes CMR (${[...new Set(hCmr)].join(', ')}) y la mezcla no tiene ninguna indicación CMR. Comprobar las concentraciones frente a los límites del anexo I.`, `${CLP}, anexo I, 3.5.3, 3.6.3 y 3.7.3`));
  // Sección 8: VLA
  for (const v of lista(f.vla)) {
    const y = anio(v.fuente);
    if (y && y < new Date().getFullYear() - 1) out.push(nuevo('ambar', A, `El VLA de ${v.sustancia || 'una sustancia'} cita una fuente de ${y}. Deben figurar los valores nacionales vigentes (LEP del INSST del año en curso).`, `${REACH}, anexo II, 8.1.1`, `${v.valor || ''} · ${v.fuente}`));
  }
  // Sección 13
  if (!lista(f.codigos_ler).length) out.push(nuevo('ambar', A, 'La sección 13 no da códigos de residuo (LER). No es obligatorio, pero se recomienda para la gestión correcta.', `${REACH}, anexo II, 13.1 (recomendación)`));
  // Sección 14
  const t = f.transporte || {};
  if (t.onu && !/^(UN\s?)?\d{4}$/i.test(String(t.onu).trim())) out.push(nuevo('ambar', A, 'El número ONU no tiene el formato de 4 cifras.', `${REACH}, anexo II, 14.1`, t.onu));
  if (el.hs.some(x => ['H400', 'H410', 'H411'].includes(x)) && t.peligro_medio_ambiente && /^no/i.test(String(t.peligro_medio_ambiente).trim())) out.push(nuevo('ambar', A, 'En la sección 2 es peligroso para el medio acuático (agudo 1 o crónico 1-2), pero en 14.5 dice que no es peligroso para el medio ambiente.', `${REACH}, anexo II, 14.5; ADR 2.2.9.1.10 (cita pendiente de verificar)`, t.peligro_medio_ambiente));
  // Sección 16: textos completos de las H
  const h16 = new Set(separarH(f.seccion16_textos_h));
  const hTodas = [...new Set([...el.hs, ...lista(f.componentes).flatMap(c => separarH(c.h))])];
  const sinTexto = hTodas.filter(x => !h16.has(x));
  if (hTodas.length && sinTexto.length) out.push(nuevo('ambar', A, `No se ha encontrado el texto completo de ${sinTexto.join(', ')}. Debe figurar, en la sección 16 o donde se citen.`, `${REACH}, anexo II, sección 16, letra e)`));
  // Biocida
  if (d.es_biocida) {
    if (!d.numero_registro_biocida) out.push(nuevo('ambar', A, 'Parece un biocida y no se ha encontrado su número de registro o autorización. Conviene que figure en la sección 15.', `${REACH}, anexo II, 15.1; ${BPR}, art. 70`));
    else if (!formatoRegistroBiocida(d.numero_registro_biocida)) out.push(nuevo('ambar', A, `El número de registro «${d.numero_registro_biocida}» no tiene un formato conocido. Comprobar en el registro del Ministerio de Sanidad.`, 'Criterios de inspección 2023, ap. 7.1.1'));
  }
  // Fuera de la UE
  if (lista(f.referencias_fuera_ue).length) out.push(nuevo('ambar', A, 'Cita normas u organismos de fuera de la UE. Puede ser una ficha extranjera sin adaptar.', `${REACH}, art. 31 y anexo II`, lista(f.referencias_fuera_ue).slice(0, 5).join(' · ')));
  // LOMB
  const lomb = el.hs.filter(x => H_LOMB[x]);
  if (lomb.length && d.es_biocida) out.push(nuevo('ambar', A, `Biocida con clases que obligan a llevar el Libro Oficial de Movimientos (${lomb.join(', ')}). Comprobar el LOMB en la inspección.`, 'Orden 1/2018 CV, art. 3.1.b; RD 1054/2002, art. 28'));
  return el;
}

function reglasEtiqueta(d, out) {
  const A = 'Etiqueta';
  if (d.idioma_principal && d.idioma_principal.toLowerCase() !== 'es' && !lista(d.otros_idiomas).map(x => x.toLowerCase()).includes('es')) out.push(nuevo('rojo', A, 'La etiqueta no está en castellano.', `${CLP}, art. 17.2; ${BPR}, art. 69.3.b`));
  const pr = d.proveedor || {};
  const faltaProv = [!pr.nombre && 'nombre', !pr.direccion && 'dirección', !pr.telefono && 'teléfono'].filter(Boolean);
  if (faltaProv.length) out.push(nuevo('rojo', A, `Datos del proveedor incompletos: falta ${faltaProv.join(', ')}.`, `${CLP}, art. 17.1.a`));
  if (!d.identificador_producto) out.push(nuevo('rojo', A, 'No se ha encontrado el identificador del producto.', `${CLP}, arts. 17.1.c y 18`));
  if (!d.cantidad_nominal) out.push(nuevo('ambar', A, 'No consta la cantidad nominal. Es obligatoria si el producto se vende al público en general.', `${CLP}, art. 17.1.b`));
  const el = reglasElementos(d, A, out);
  const ps = [...new Set(lista(d.frases_p).map(norm))]; // las combinaciones (P301+P330+P331) cuentan como una
  if (ps.length > 6) out.push(nuevo('ambar', A, `La etiqueta tiene ${ps.length} consejos de prudencia (contando cada combinación como uno). No deben figurar más de seis, salvo que sea necesario por la naturaleza y gravedad de los peligros.`, `${CLP}, art. 28.3`, ps.join(', ')));
  const peligrosa = el.hs.some(c => c.startsWith('H') && !H_SOLO_SGA.has(c));
  if (peligrosa && !d.ufi) out.push(nuevo('ambar', A, 'No aparece el UFI. Es obligatorio en mezclas peligrosas notificadas a los centros toxicológicos (salvo excepciones del anexo VIII).', `${CLP}, art. 25.7 y anexo VIII, parte A, 5`));
  // Biocidas
  if (d.es_biocida) {
    if (!d.numero_registro_biocida) out.push(nuevo('rojo', A, 'Biocida sin número de registro o autorización en la etiqueta.', `${BPR}, art. 69.2.c; Criterios de inspección 2023, ap. 7.1.1`));
    else {
      const f = formatoRegistroBiocida(d.numero_registro_biocida);
      if (f) out.push(nuevo('ambar', A, `N.º de registro «${d.numero_registro_biocida}» (${f}). Comprobar en el registro del Ministerio que está vigente o «en renovación» y que coinciden usos y clasificación.`, 'Criterios de inspección 2023, ap. 7.1.1'));
      else out.push(nuevo('ambar', A, `El número «${d.numero_registro_biocida}» no tiene un formato conocido. Comprobar en el registro del Ministerio.`, 'Criterios de inspección 2023, ap. 7.1.1'));
    }
    if (!lista(d.sustancias_activas).length) out.push(nuevo('rojo', A, 'No se ha encontrado la identidad y concentración de las sustancias activas.', `${BPR}, art. 69.2.a`));
    else { const sinC = lista(d.sustancias_activas).filter(s => !s.concentracion); if (sinC.length) out.push(nuevo('rojo', A, `Sustancia activa sin concentración: ${sinC.map(s => s.nombre).join(', ')}.`, `${BPR}, art. 69.2.a`)); }
    if (!d.lote || !d.fecha_caducidad) out.push(nuevo('ambar', A, `No se ha encontrado ${[!d.lote && 'el lote', !d.fecha_caducidad && 'la fecha de caducidad'].filter(Boolean).join(' ni ')} (puede estar en el envase o en un folleto).`, `${BPR}, art. 69.2.k`));
    const texto = lista(d.menciones_publicitarias).join(' · ').toLowerCase();
    const prohibidas = MENCIONES_PROHIBIDAS.filter(m => new RegExp(`(^|[^a-záéíóúñ])${m}([^a-záéíóúñ]|$)`).test(texto));
    if (prohibidas.length) out.push(nuevo('rojo', A, `Menciones prohibidas en biocidas: ${prohibidas.join(', ')}. Comprobar el contexto (por ejemplo, «gas natural» no cuenta).`, `${BPR}, art. 69.2`, lista(d.menciones_publicitarias).join(' · ')));
  }
  return el;
}

function cruce(elF, elE, out) {
  const A = 'FDS y etiqueta';
  const dif = (a, b) => a.filter(x => !b.includes(x));
  const hF = elF.hs, hE = elE.hs;
  const hSoloF = dif(hF, hE), hSoloE = dif(hE, hF);
  if (hSoloF.length || hSoloE.length) out.push(nuevo('rojo', A, `Las indicaciones de peligro no coinciden. Solo en la FDS: ${hSoloF.join(', ') || '—'}. Solo en la etiqueta: ${hSoloE.join(', ') || '—'}.`, `${REACH}, anexo II, 2.2; ${CLP}, art. 21`));
  else if (hF.length) out.push(nuevo('verde', A, 'Las indicaciones de peligro coinciden.', `${REACH}, anexo II, 2.2`));
  const pSoloE = dif(elE.ps, elF.ps);
  if (pSoloE.length) out.push(nuevo('ambar', A, `Consejos de prudencia de la etiqueta que no están en la sección 2.2 de la FDS: ${pSoloE.join(', ')}. La FDS debe incluir al menos los de la etiqueta.`, `${REACH}, anexo II, 2.2`));
  const pictDif = [...dif(elF.picts, elE.picts), ...dif(elE.picts, elF.picts)];
  if (pictDif.length) out.push(nuevo('rojo', A, `Los pictogramas no coinciden (${[...new Set(pictDif)].join(', ')}).`, `${REACH}, anexo II, 2.2; ${CLP}, art. 19`));
  if (elF.palabra && elE.palabra && elF.palabra !== elE.palabra) out.push(nuevo('rojo', A, 'La palabra de advertencia no coincide.', `${REACH}, anexo II, 2.2; ${CLP}, art. 20`));
}

/** Evalúa una revisión. fds y etiqueta son los objetos extraídos por Gemini (o null). */
export function evaluar({ fds, etiqueta }) {
  const out = [];
  let elF = null, elE = null;
  if (fds) elF = reglasFDS(fds, out);
  if (etiqueta) elE = reglasEtiqueta(etiqueta, out);
  if (fds && etiqueta) {
    cruce(elF, elE, out);
    if (fds.identificador_producto && etiqueta.identificador_producto && norm(fds.identificador_producto).toLowerCase() !== norm(etiqueta.identificador_producto).toLowerCase())
      out.push(nuevo('ambar', 'FDS y etiqueta', `El identificador no es idéntico: «${fds.identificador_producto}» en la FDS y «${etiqueta.identificador_producto}» en la etiqueta.`, `${CLP}, art. 18.1`));
  }
  const orden = { rojo: 0, ambar: 1, verde: 2 };
  return out.sort((a, b) => orden[a.nivel] - orden[b.nivel]);
}
