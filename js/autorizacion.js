// Comprobación de que los productos y la actividad observados están dentro de lo autorizado
// en la resolución de inscripción de la entidad en el ROESB.
import { TP } from './datos/cuestionario2023.js';

export const CITA_AUTORIZACION = 'Orden SCO/3269/2006, arts. 5.2.c y 5.2.d, 8.1 y 9.2; Orden 1/2018 CV, art. 2.3 y 2.4 (RD 952/2026, art. 7, desde 01/07/2027)';

// Clase de peligro (nombres de CATEGORIAS_PELIGRO) que puede corresponder a cada indicación H.
// Si una H puede venir de dos clases (p. ej. H242), se dan las dos y basta con que una esté autorizada.
const G = 'Gases inflamables', LQ = 'Líquidos inflamables', AE = 'Aerosoles inflamables', AR = 'Sustancias y mezclas que reaccionan espontáneamente', PO = 'Peróxidos orgánicos';
const TA = 'Toxicidad aguda', PC = 'Corrosión o irritación cutánea', OC = 'Lesiones oculares graves o irritación ocular', SE = 'Sensibilización respiratoria o cutánea';
const MAPA = {
  H200: ['Explosivos'], H201: ['Explosivos'], H202: ['Explosivos'], H203: ['Explosivos'], H204: ['Explosivos'], H205: ['Explosivos'], H209: ['Explosivos'], H210: ['Explosivos'], H211: ['Explosivos'],
  H220: [G], H221: [G], H230: [G], H231: [G], H232: [G], H222: [AE], H223: [AE], H229: [AE, 'Gases a presión'],
  H224: [LQ], H225: [LQ], H226: [LQ], H228: ['Sólidos inflamables'],
  H240: [AR, PO], H241: [AR, PO], H242: [AR, PO],
  H250: ['Líquidos pirofóricos', 'Sólidos pirofóricos'], H251: ['Sustancias y mezclas que experimentan calentamiento espontáneo'], H252: ['Sustancias y mezclas que experimentan calentamiento espontáneo'],
  H260: ['Sustancias y mezclas que en contacto con el agua desprenden gases inflamables'], H261: ['Sustancias y mezclas que en contacto con el agua desprenden gases inflamables'],
  H270: ['Gases comburentes'], H271: ['Líquidos comburentes', 'Sólidos comburentes'], H272: ['Líquidos comburentes', 'Sólidos comburentes'],
  H280: ['Gases a presión'], H281: ['Gases a presión'], H290: ['Corrosivos para los metales'],
  H300: [TA], H301: [TA], H302: [TA], H310: [TA], H311: [TA], H312: [TA], H330: [TA], H331: [TA], H332: [TA],
  H304: ['Peligro por aspiración'], H314: [PC], H315: [PC], H318: [OC], H319: [OC], H317: [SE], H334: [SE],
  H340: ['Mutagenicidad en células germinales'], H341: ['Mutagenicidad en células germinales'],
  H350: ['Carcinogenicidad'], H350i: ['Carcinogenicidad'], H351: ['Carcinogenicidad'],
  H370: ['STOT exposición única'], H371: ['STOT exposición única'], H335: ['STOT exposición única'], H336: ['STOT exposición única'],
  H372: ['STOT exposiciones repetidas'], H373: ['STOT exposiciones repetidas'],
  H400: ['Peligro para el medio ambiente acuático'], H410: ['Peligro para el medio ambiente acuático'], H411: ['Peligro para el medio ambiente acuático'], H412: ['Peligro para el medio ambiente acuático'], H413: ['Peligro para el medio ambiente acuático'],
  H420: ['Peligroso para la capa de ozono'],
};
const REPRO = ['H360', 'H360F', 'H360D', 'H360FD', 'H360Fd', 'H360Df', 'H361', 'H361f', 'H361d', 'H361fd', 'H362'];
REPRO.forEach(c => { MAPA[c] = ['Toxicidad para la reproducción']; });

/** Normaliza un texto como "H301, h410 EUH208" a ['H301','H410','EUH208']. */
export function codigosH(texto) {
  const lista = Array.isArray(texto) ? texto : String(texto || '').split(/[\s,;]+/);
  return [...new Set(lista.map(x => String(x).trim()).filter(Boolean).map(x => x.replace(/^(euh|h)/i, m => m.toUpperCase())))];
}

export function clasesDeH(codigos) {
  return codigosH(codigos).filter(c => MAPA[c]).map(c => ({ h: c, posibles: MAPA[c] }));
}

export const autorizacionDefinida = a => !!a && ((a.tp || []).length > 0 || (a.categorias || []).length > 0 || (a.actividades || []).length > 0);

/**
 * Devuelve los motivos por los que un producto queda fuera de lo autorizado.
 * producto: { nombre, tp: [números], h: [códigos] }; aut: entidad.autorizacion
 */
export function productoFuera(producto, aut) {
  const fuera = [];
  if (!autorizacionDefinida(aut)) return fuera;
  const nom = producto.nombre || 'el producto';
  const tpAut = (aut.tp || []).map(Number);
  const tpNo = (producto.tp || []).map(Number).filter(t => !tpAut.includes(t));
  if (tpAut.length && tpNo.length) fuera.push({ tipo: 'tp', texto: `${nom} es de ${tpNo.map(t => `TP ${t} (${TP[t] || '—'})`).join(', ')}, que no figura entre los tipos de biocida de su inscripción en el ROESB (autorizados: ${tpAut.map(t => 'TP ' + t).join(', ')}).` });
  const catAut = aut.categorias || [];
  if (catAut.length) {
    const noAut = clasesDeH(producto.h).filter(x => !x.posibles.some(p => catAut.includes(p)));
    const clases = [...new Set(noAut.map(x => x.posibles.join(' o ')))];
    if (clases.length) fuera.push({ tipo: 'clase', texto: `${nom} está clasificado en ${clases.join('; ')} (${noAut.map(x => x.h).join(', ')}), clase de peligro que no figura en su inscripción en el ROESB.` });
  }
  return fuera;
}

/** Compara lo observado en la pestaña 2 de la inspección con lo autorizado. */
export function registroFuera(reg, aut) {
  if (!autorizacionDefinida(aut) || !reg) return [];
  const dif = (obs, autz) => (obs || []).filter(x => (autz || []).length && !(autz || []).map(String).includes(String(x)));
  const out = [];
  const act = dif(reg.actividades, aut.actividades), tp = dif(reg.tp, aut.tp), cat = dif(reg.categorias, aut.categorias);
  if (act.length) out.push(`Actividad no inscrita: ${act.join(', ')}.`);
  if (tp.length) out.push(`Tipos de biocida no inscritos: ${tp.map(t => 'TP ' + t).join(', ')}.`);
  if (cat.length) out.push(`Clases de peligro no inscritas: ${cat.join(', ')}.`);
  return out;
}
