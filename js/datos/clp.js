// Correspondencias de CLP usadas por el motor de reglas.
// Fuente: Reglamento (CE) 1272/2008, anexo I (partes 2 a 5) y anexo V; art. 26 (prioridad de pictogramas).
// Solo se incluyen correspondencias inequívocas; los casos que dependen de la categoría se marcan como "comprobar".

export const PICTOGRAMAS = {
  GHS01: 'Bomba explotando', GHS02: 'Llama', GHS03: 'Llama sobre círculo', GHS04: 'Bombona de gas',
  GHS05: 'Corrosión', GHS06: 'Calavera y tibias cruzadas', GHS07: 'Signo de exclamación',
  GHS08: 'Peligro para la salud', GHS09: 'Medio ambiente',
};

// Pictograma que exige cada indicación H (si es único para todas sus categorías).
export const H_PICTOGRAMA = {
  H200: 'GHS01', H201: 'GHS01', H202: 'GHS01', H203: 'GHS01', H204: 'GHS01', H240: 'GHS01',
  H220: 'GHS02', H221: 'GHS02', H222: 'GHS02', H223: 'GHS02', H224: 'GHS02', H225: 'GHS02', H226: 'GHS02',
  H228: 'GHS02', H250: 'GHS02', H251: 'GHS02', H252: 'GHS02', H260: 'GHS02', H261: 'GHS02',
  H270: 'GHS03', H271: 'GHS03', H272: 'GHS03',
  H280: 'GHS04', H281: 'GHS04',
  H290: 'GHS05', H314: 'GHS05', H318: 'GHS05',
  H300: 'GHS06', H310: 'GHS06', H330: 'GHS06', H301: 'GHS06', H311: 'GHS06', H331: 'GHS06',
  H302: 'GHS07', H312: 'GHS07', H332: 'GHS07', H315: 'GHS07', H319: 'GHS07', H317: 'GHS07',
  H335: 'GHS07', H336: 'GHS07', H420: 'GHS07',
  H304: 'GHS08', H334: 'GHS08', H340: 'GHS08', H341: 'GHS08', H350: 'GHS08', H350i: 'GHS08', H351: 'GHS08',
  H360: 'GHS08', H360F: 'GHS08', H360D: 'GHS08', H360FD: 'GHS08', H360Fd: 'GHS08', H360Df: 'GHS08',
  H361: 'GHS08', H361f: 'GHS08', H361d: 'GHS08', H361fd: 'GHS08',
  H370: 'GHS08', H371: 'GHS08', H372: 'GHS08', H373: 'GHS08',
  H400: 'GHS09', H410: 'GHS09', H411: 'GHS09',
};

// Indicaciones que siempre llevan «Peligro».
export const H_PELIGRO = new Set(['H200', 'H201', 'H202', 'H203', 'H220', 'H222', 'H224', 'H225', 'H230', 'H231',
  'H240', 'H241', 'H250', 'H260', 'H270', 'H271', 'H300', 'H301', 'H304', 'H310', 'H311', 'H314', 'H318', 'H330', 'H331',
  'H334', 'H340', 'H350', 'H350i', 'H360', 'H360F', 'H360D', 'H360FD', 'H360Fd', 'H360Df', 'H370', 'H372']);

// Indicaciones que, solas, llevan «Atención» (o ninguna palabra, como H362, H412, H413).
export const H_ATENCION = new Set(['H204', 'H223', 'H226', 'H229', 'H290', 'H302', 'H312', 'H315', 'H317', 'H319',
  'H332', 'H335', 'H336', 'H341', 'H351', 'H361', 'H361f', 'H361d', 'H361fd', 'H371', 'H373', 'H400', 'H410', 'H411', 'H420']);

// Indicaciones sin palabra de advertencia.
export const H_SIN_PALABRA = new Set(['H362', 'H412', 'H413']);

// Códigos del SGA de la ONU que la UE NO adoptó en CLP (no pueden aparecer en FDS ni etiquetas UE).
export const H_SOLO_SGA = new Set(['H227', 'H303', 'H305', 'H313', 'H316', 'H320', 'H333', 'H401', 'H402', 'H403', 'H404']);

// Orden 1/2018 CV, art. 3.1.b: clases de peligro que obligan a llevar el Libro Oficial de Movimientos de Biocidas.
export const H_LOMB = {
  H300: 'Toxicidad aguda cat. 1-2', H310: 'Toxicidad aguda cat. 1-2', H330: 'Toxicidad aguda cat. 1-2',
  H301: 'Toxicidad aguda cat. 3', H311: 'Toxicidad aguda cat. 3', H331: 'Toxicidad aguda cat. 3',
  H304: 'Peligro por aspiración cat. 1', H370: 'STOT exposición única cat. 1', H372: 'STOT exposiciones repetidas cat. 1',
  H340: 'Mutagenicidad 1A/1B', H350: 'Carcinogenicidad 1A/1B', H350i: 'Carcinogenicidad 1A/1B',
  H360: 'Toxicidad para la reproducción 1A/1B', H360F: 'Toxicidad para la reproducción 1A/1B',
  H360D: 'Toxicidad para la reproducción 1A/1B', H360FD: 'Toxicidad para la reproducción 1A/1B',
  H360Fd: 'Toxicidad para la reproducción 1A/1B', H360Df: 'Toxicidad para la reproducción 1A/1B',
  H334: 'Sensibilización respiratoria cat. 1',
};

// Menciones prohibidas en la etiqueta de biocidas: Reglamento (UE) 528/2012, art. 69.2.
export const MENCIONES_PROHIBIDAS = ['biocida de bajo riesgo', 'no tóxico', 'no toxico', 'inofensivo', 'natural',
  'respetuoso con el medio ambiente', 'respetuoso con los animales', 'ecológico', 'ecologico'];

// Títulos de las 16 secciones de la FDS (REACH art. 31.6 y anexo II, parte B).
export const SECCIONES_FDS = [
  'Identificación de la sustancia o la mezcla y de la sociedad o la empresa',
  'Identificación de los peligros', 'Composición/información sobre los componentes',
  'Primeros auxilios', 'Medidas de lucha contra incendios', 'Medidas en caso de vertido accidental',
  'Manipulación y almacenamiento', 'Controles de exposición/protección individual',
  'Propiedades físicas y químicas', 'Estabilidad y reactividad', 'Información toxicológica',
  'Información ecológica', 'Consideraciones relativas a la eliminación', 'Información relativa al transporte',
  'Información reglamentaria', 'Otra información',
];
