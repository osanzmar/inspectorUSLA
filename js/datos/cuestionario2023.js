// Cuestionario de inspección de establecimientos y servicios biocidas de la Comunitat Valenciana 2023
// (anexo I de los Criterios de inspección 2023, Conselleria de Sanidad). Se reproduce punto por punto.
// aplica: 'T' todos, 'E' solo establecimientos, 'S' solo servicios.
// nc: respuesta que se considera no conforme ('no' o 'si'); null = informativa.
// cita: base legal. "Por confirmar" cuando el cuestionario no cita norma y aún no se ha localizado.

export const TIPOS_ENTIDAD = {
  E: 'Solo establecimiento',
  S: 'Solo servicio',
  ES: 'Establecimiento y servicio',
  F: 'Fabricante o formulador',
  D: 'Distribuidor sin almacén',
};

// Mínimos de los Criterios 2023 (apartados 5.1 a 5.3 y 6.2).
export const MINIMOS = {
  E: { productos: 5, certificados: 0 },
  S: { productos: 0, certificados: 2 },
  ES: { productos: 3, certificados: 2 },
  F: { productos: 5, certificados: 0 },
  D: { productos: 0, certificados: 0 },
};

export const ACTIVIDADES_E = ['Fabricante de sustancias para biocidas', 'Formulador de biocidas', 'Importador de productos biocidas',
  'Usuario intermedio de biocidas: envasador', 'Usuario intermedio de biocidas: servicio de biocidas', 'Distribuidor mayorista',
  'Distribuidor minorista', 'Distribuidor sin almacén', 'Almacén propio del servicio'];
export const ACTIVIDADES_S = ['Tratamientos corporativos', 'Tratamiento a terceros', 'Instalación fija de tratamiento'];

export const TP = {
  1: 'Higiene humana', 2: 'Desinfectantes y alguicidas no destinados a la aplicación directa a personas o animales',
  3: 'Higiene veterinaria', 4: 'Superficies en contacto con alimentos y piensos', 5: 'Agua potable',
  6: 'Conservantes para productos durante su almacenamiento', 7: 'Conservantes para películas', 8: 'Protectores para madera',
  9: 'Protectores de fibras, cuero, caucho y materiales polimerizados', 10: 'Conservantes de materiales de construcción',
  11: 'Protectores de líquidos de refrigeración y procesos industriales', 12: 'Productos antimoho',
  13: 'Protectores de líquidos para trabajar o cortar materiales', 14: 'Rodenticidas', 15: 'Avicidas',
  16: 'Molusquicidas, vermicidas y otros invertebrados', 17: 'Piscicidas', 18: 'Insecticidas, acaricidas y otros artrópodos',
  19: 'Repelentes y atrayentes', 20: 'Control de otros vertebrados', 21: 'Antiincrustantes', 22: 'Embalsamamiento y taxidermia',
};

export const CATEGORIAS_PELIGRO = {
  salud: ['Toxicidad aguda', 'Corrosión o irritación cutánea', 'Lesiones oculares graves o irritación ocular',
    'Sensibilización respiratoria o cutánea', 'Mutagenicidad en células germinales', 'Carcinogenicidad',
    'Toxicidad para la reproducción', 'STOT exposición única', 'STOT exposiciones repetidas', 'Peligro por aspiración'],
  fisico: ['Explosivos', 'Gases inflamables', 'Aerosoles inflamables', 'Gases comburentes', 'Gases a presión',
    'Líquidos inflamables', 'Sólidos inflamables', 'Sustancias y mezclas que reaccionan espontáneamente', 'Líquidos pirofóricos',
    'Sólidos pirofóricos', 'Sustancias y mezclas que experimentan calentamiento espontáneo',
    'Sustancias y mezclas que en contacto con el agua desprenden gases inflamables', 'Líquidos comburentes',
    'Sólidos comburentes', 'Peróxidos orgánicos', 'Corrosivos para los metales'],
  ambiente: ['Peligro para el medio ambiente acuático'],
  adicional: ['Peligroso para la capa de ozono'],
};

const C_INSCRIPCION = 'Orden 1/2018 CV, art. 3; Orden SCO/3269/2006, art. 9 (RD 952/2026, art. 7, desde 01/07/2027)';
const C_LOMB = 'RD 1054/2002, art. 28; Orden 1/2018 CV, art. 3.1.b, 3.1.c y 3.2.g (RD 952/2026, arts. 12 y 13, desde 01/07/2027)';
const C_ALMACEN = 'Criterios de inspección 2023, ap. 4.3; artículo de la norma por confirmar (RD 952/2026, art. 8, desde 01/07/2027)';

export const BLOQUES = [
  {
    id: 'b2', titulo: '2. Datos del registro', aplica: 'T',
    preguntas: [
      { id: '2.4', texto: '¿La actividad, los tipos de producto y las categorías de peligro evaluados coinciden con los del certificado de inscripción en el ROESB?', nc: 'no', cita: C_INSCRIPCION },
    ],
  },
  {
    id: 'b3', titulo: '3. Libro Oficial de Movimientos de Biocidas (LOMB)', aplica: 'T', np: true,
    nota: 'Obligatorio si se comercializan o aplican biocidas de las clases de la Orden 1/2018, art. 3.1.b (toxicidad aguda 1-3, aspiración 1, STOT 1, CMR 1A/1B, sensibilización respiratoria 1).',
    preguntas: [
      { id: '3.0', texto: '¿Dispone de LOMB? (No procede si no tiene productos de esas clases)', nc: 'no', np: true, cita: C_LOMB },
      { id: '3.1', texto: 'Si es establecimiento mixto, ¿se ha supervisado también el LOM de fitosanitarios?', nc: 'no', np: true, cita: 'RD 285/2021 (fitosanitarios); artículo por confirmar' },
      { id: '3.f1', texto: 'LOMB: fecha de apertura y fecha de la última anotación', tipo: 'texto' },
      { id: '3.2.1', texto: 'Recoge la fecha de adquisición, cesión o aplicación del producto', nc: 'no', np: true, cita: C_LOMB },
      { id: '3.2.2', texto: 'Recoge la identificación del biocida: nombre comercial y n.º de registro (ROB)', nc: 'no', np: true, cita: C_LOMB },
      { id: '3.2.3', texto: 'Recoge el número de lote de fabricación', nc: 'no', np: true, cita: 'RD 1054/2002, art. 28' },
      { id: '3.2.4', texto: 'Recoge la cantidad de producto (kg/L)', nc: 'no', np: true, cita: C_LOMB },
      { id: '3.2.5', texto: 'Recoge la identificación del suministrador, receptor o cliente', nc: 'no', np: true, cita: C_LOMB },
      { id: '3.2.6', texto: 'Recoge la firma del receptor (en albarán, factura o contrato)', nc: 'no', np: true, cita: C_LOMB },
      { id: '3.2.7', texto: '¿Conserva los albaranes de los cinco años anteriores?', nc: 'no', np: true, cita: 'Criterios de inspección 2023, ap. 4.2 (RD 952/2026, art. 12, desde 01/07/2027)' },
    ],
  },
  {
    id: 'b4', titulo: '4. Condiciones de almacenamiento', aplica: 'E',
    preguntas: [
      { id: '4.1', texto: '¿Está el local separado por una pared de obra de viviendas u otros locales frecuentados por personas?', nc: 'no', cita: C_ALMACEN },
      { id: '4.2', texto: '¿El lugar de almacenamiento tiene ventilación natural o forzada con salida al exterior?', nc: 'no', cita: C_ALMACEN },
      { id: '4.3', texto: '¿Existen productos inflamables?', nc: null },
      { id: '4.4', texto: '¿Está el local en plantas elevadas de edificios habitados?', nc: 'si', cita: C_ALMACEN },
      { id: '4.5', texto: '¿Tiene equipos de detección y protección personal?', nc: 'no', cita: C_ALMACEN },
      { id: '4.6', texto: '¿Es un establecimiento mixto de plaguicidas y biocidas?', nc: null },
      { id: '4.7', texto: '¿Hay algún plaguicida o biocida con clase de peligro distinta a la del certificado de inscripción en el ROESB?', nc: 'si', cita: C_INSCRIPCION },
      { id: '4.7.1', texto: '¿Los envases superan 1 kg (polvo y granulado), 1 L (aerosoles) o 500 g / 500 ml (resto)?', nc: null, cita: 'Cuestionario 2023, 4.7.1; el cuestionario no cita norma: por confirmar antes de tratarlo como incumplimiento' },
      { id: '4.7.2', texto: 'En el punto de venta, ¿están expuestos en estanterías o lugares independientes de piensos y alimentos?', nc: 'no', cita: C_ALMACEN },
      { id: '4.7.3', texto: 'En el almacén, ¿están completamente separados por pared de piensos y alimentos?', nc: 'no', cita: C_ALMACEN },
      { id: '4.8', texto: '¿Hay envases rotos o sin precinto?', nc: 'si', cita: C_ALMACEN },
      { id: '4.9', texto: '¿Se vende a granel algún plaguicida o biocida?', nc: 'si', cita: C_ALMACEN },
      { id: '4.10', texto: '¿Está señalizado adecuadamente el riesgo químico en el local?', nc: 'no', cita: 'RD 485/1997 (señalización), modificado por RD 598/2015' },
      { id: '4.11', texto: '¿Dispone de sistemas de extinción de incendios adecuados?', nc: 'no', cita: C_ALMACEN },
    ],
  },
  {
    id: 'b8', titulo: '8. Condiciones de seguridad y salud', aplica: 'T', np: true,
    preguntas: [
      { id: '8.1', texto: '¿La empresa dispone de servicio de prevención de riesgos laborales? (indicar cuál en observaciones)', nc: 'no', np: true, cita: 'Ley 31/1995, art. 30; RD 39/1997' },
      { id: '8.2', texto: '¿Se ofrece vigilancia de la salud al personal?', nc: 'no', np: true, cita: 'Ley 31/1995, art. 22' },
      { id: '8.3', texto: '¿Conoce algún problema de salud relacionado con el trabajo en la plantilla? (especificar)', nc: null, np: true },
      { id: '8.4', texto: 'Servicios higiénico-sanitarios: vestuarios, servicios higiénicos, agua potable, botiquín (anotar los que hay)', tipo: 'texto' },
      { id: '8.5', texto: '¿Tiene justificación documental de la gestión correcta de envases y residuos? (indicar gestor)', nc: 'no', np: true, cita: 'Ley 7/2022 de residuos; artículo por confirmar' },
    ],
  },
];

// Apartado 5: personal de los servicios (RD 830/2010).
export const ACREDITACIONES_RT = [
  { id: 'rt_univ', texto: 'Título universitario adecuado (catálogo del Ministerio de Sanidad)', tp: [2, 3, 4, 11, 14, 18, 19] },
  { id: 'rt_fpsup', texto: 'FP de grado superior específico en Salud Ambiental', tp: [2, 3, 4, 11, 14, 18, 19] },
  { id: 'rt_fp', texto: 'Título de formación profesional (especificar)', tp: [2, 3, 4, 11, 14, 18, 19] },
  { id: 'rt_cp3', texto: 'Certificado de profesionalidad de Gestión de servicios para el control de organismos nocivos, nivel 3', tp: [2, 3, 4, 11, 14, 18, 19] },
  { id: 'rt_tp8', texto: 'Certificado de aprovechamiento TP 8 protectores de madera, nivel responsable (RD 830/2010, anexo I)', tp: [8] },
  { id: 'rt_tmas', texto: 'Nivel especial: productos muy tóxicos (T+) y CMR (RD 830/2010, anexo II)', especial: true },
  { id: 'rt_gas', texto: 'Nivel especial: productos que sean o generen gases (RD 830/2010, anexo II)', especial: true },
];
export const ACREDITACIONES_APLICADOR = [
  { id: 'ap_cp2', texto: 'Certificado de profesionalidad de Servicios para el control de plagas, nivel 2, o FP equivalente', tp: [2, 3, 4, 14, 18, 19] },
  { id: 'ap_sco', texto: 'Certificado de aprovechamiento de legionela (Orden SCO/317/2003), válido hasta el 02/01/2028', tp: [11], caduca: '2028-01-02' },
  { id: 'ap_cpleg', texto: 'Certificado de profesionalidad de mantenimiento higiénico-sanitario de instalaciones de riesgo de legionela', tp: [11] },
  { id: 'ap_tp8', texto: 'Certificado de aprovechamiento TP 8 protectores de madera, nivel aplicador (RD 830/2010, anexo I)', tp: [8] },
  { id: 'ap_tmas', texto: 'Nivel especial: productos muy tóxicos (T+) y CMR (RD 830/2010, anexo II)', especial: true },
  { id: 'ap_gas', texto: 'Nivel especial: productos que sean o generen gases (RD 830/2010, anexo II)', especial: true },
  { id: 'ap_tramite', texto: 'En trámite: acredita documentalmente la inscripción o la solicitud (Criterios 2023, ap. 7.4)', tramite: true },
];
export const CITA_FORMACION_RT = 'RD 830/2010, art. 5 y anexos I y II (RD 952/2026, arts. 15 a 17, desde 01/07/2027)';
export const CITA_FORMACION_AP = 'RD 830/2010, art. 4 y anexos I y II; RD 487/2022 para legionela (RD 952/2026, arts. 15 a 17, desde 01/07/2027)';

// Apartado 6: epígrafes del certificado de control de plagas (modelo de la Orden 1/2018).
export const EPIGRAFES_CERTIFICADO = ['Datos del servicio biocida', 'Datos de la instalación donde se efectúa el servicio',
  'Descripción del problema y diagnóstico', 'Reconocimiento de la instalación', 'Medidas a adoptar', 'Tipos de servicios a realizar',
  'Medidas preventivas', 'Vigilancia y monitorización (plano de cebos y trampas)', 'Resultados de la vigilancia según el plan de control de plagas',
  'Tratamientos efectuados', 'Fecha de tratamiento', 'Hora de inicio y de finalización', 'Zonas tratadas', 'Técnicas aplicadas',
  'Productos: n.º de registro (ROB)', 'Productos: nombre comercial', 'Productos: tipo de producto', 'Productos: clase de peligro',
  'Productos: lote', 'Productos: caducidad', 'Productos: dosis', 'Productos: plazo de seguridad',
  'Firma del responsable técnico', 'Firma del aplicador', 'Firma del usuario de lo tratado o representante'];
export const CITA_CERTIFICADO = 'Orden 1/2018 CV, art. 3.2.d (modelo normalizado de certificado)';
export const CITA_CERT_LD = 'RD 487/2022, anexo X (registro/certificado de limpieza y desinfección)';

// Apartado 7: elementos de la etiqueta que revisa el cuestionario (CLP art. 17.1 y 17.2).
export const ELEMENTOS_ETIQUETA = [
  { id: 'proveedor', texto: 'Nombre, dirección y teléfono del proveedor', cita: 'CLP, art. 17.1.a' },
  { id: 'identificador', texto: 'Identificador del producto', cita: 'CLP, arts. 17.1.c y 18' },
  { id: 'cantidad', texto: 'Cantidad nominal (si es para el público en general)', cita: 'CLP, art. 17.1.b' },
  { id: 'pictogramas', texto: 'Pictogramas de peligro', cita: 'CLP, arts. 17.1.d, 19 y 26' },
  { id: 'palabra', texto: 'Palabra de advertencia', cita: 'CLP, arts. 17.1.e y 20' },
  { id: 'h', texto: 'Indicaciones de peligro', cita: 'CLP, arts. 17.1.f y 21' },
  { id: 'p', texto: 'Consejos de prudencia', cita: 'CLP, arts. 17.1.g, 22 y 28' },
  { id: 'lengua', texto: 'En la lengua oficial del Estado', cita: 'CLP, art. 17.2; Reglamento (UE) 528/2012, art. 69.2' },
];
