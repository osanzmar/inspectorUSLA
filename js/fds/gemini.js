// ÚNICO módulo de la aplicación que se conecta a internet.
// Solo recibe los archivos que el técnico sube en la pantalla "Revisar FDS o etiqueta".
// Nunca recibe datos de inspecciones, del censo ni de personas.
import { db } from '../db.js';

export const MODELO_POR_DEFECTO = 'gemini-3.8-flash';
const URL_BASE = 'https://generativelanguage.googleapis.com/v1beta/models/';

const INSTRUCCIONES = `Eres un asistente que EXTRAE datos de fichas de datos de seguridad (FDS) y etiquetas de productos químicos.
No evalúes si cumplen la legislación: solo copia lo que está escrito, tal cual, sin corregir ni completar.
Si un dato no aparece, usa null o una lista vacía. No inventes nada.
Devuelve SOLO un objeto JSON con esta estructura:
{
 "tipo_documento": "fds" | "etiqueta" | "otro",
 "idioma_principal": código ISO de 2 letras del idioma del texto,
 "otros_idiomas": [códigos ISO de otros idiomas que aparezcan, aunque sean palabras sueltas],
 "palabras_en_otro_idioma": [hasta 10 ejemplos de palabras o frases que no estén en el idioma principal],
 "identificador_producto": nombre comercial tal como aparece,
 "ufi": código UFI o null,
 "es_biocida": true/false según el texto (tipo de producto TP, registro de biocidas, uso desinfectante, insecticida, rodenticida...),
 "tipos_producto": [números de tipo de producto biocida (TP 1 a 22, anexo V del Reglamento 528/2012) que indique el documento; si no lo indica expresamente pero el uso autorizado lo deja claro (p. ej. rodenticida = 14, insecticida = 18), ponlo; si hay duda, []],
 "numero_registro_biocida": número de registro o autorización de biocida tal como aparece, o null,
 "proveedor": {"nombre":..., "direccion":..., "pais":..., "telefono":..., "email":...},
 "telefono_emergencia": texto completo del teléfono de emergencia, con horario si lo indica,
 "pictogramas": ["GHS01".."GHS09"] que aparezcan (en FDS, los de la sección 2.2),
 "palabra_advertencia": texto tal cual o null,
 "frases_h": [códigos H y EUH tal cual, p. ej. "H314", "EUH208"] (en FDS, los de la sección 2.2),
 "frases_p": [códigos P tal cual, separando las combinaciones: "P301+P330+P331" se copia así] (en FDS, los de 2.2),
 "cantidad_nominal": texto o null (etiqueta),
 "sustancias_activas": [{"nombre":..., "concentracion": texto tal cual}] (biocidas),
 "lote": texto o null, "fecha_caducidad": texto o null,
 "menciones_publicitarias": [frases de la etiqueta que califiquen el producto: "natural", "ecológico", "no tóxico", "seguro", etc.],
 "fds": null si es etiqueta; si es FDS: {
   "secciones": [{"numero": 1..16, "titulo": título tal cual}],
   "fecha_emision": "AAAA-MM-DD" o texto, "fecha_revision": "AAAA-MM-DD" o texto, "version": texto,
   "indica_version_sustituida": true/false,
   "usos_identificados": texto breve,
   "clasificacion": [{"clase_categoria": texto tal cual, "h": código}],
   "componentes": [{"nombre":..., "cas":..., "ce":..., "indice":..., "concentracion": texto tal cual, "clasificacion": texto, "h": [códigos], "limites_especificos": texto o null}],
   "vla": [{"sustancia":..., "valor": texto, "fuente": texto tal cual (p. ej. "INSST 2024")}],
   "codigos_ler": [códigos de residuo citados en la sección 13],
   "transporte": {"onu": texto, "designacion": texto, "clase": texto, "grupo_embalaje": texto, "peligro_medio_ambiente": texto},
   "normativa_citada": [normas citadas en la sección 15],
   "seccion16_textos_h": [códigos H/EUH cuyo texto completo aparece en la sección 16],
   "seccion16_indica_cambios": true/false,
   "referencias_fuera_ue": [menciones a normas, organismos o teléfonos de fuera de la UE: OSHA, ACGIH, NFPA, leyes de otros países...]
 },
 "observaciones_lectura": texto sobre partes ilegibles, páginas que faltan o dudas de lectura
}`;

export async function claveGemini() { return db.ajuste('clave_gemini', ''); }
export async function modeloGemini() { return db.ajuste('modelo_gemini', MODELO_POR_DEFECTO); }

/**
 * Envía a Gemini los archivos (PDF o fotos) y devuelve el JSON extraído.
 * partes: [{mime: 'application/pdf'|'image/jpeg', datos: base64}]
 */
export async function extraer(partes, tipoEsperado = 'fds') {
  const clave = await claveGemini();
  if (!clave) throw new Error('Falta la clave de Gemini. Ponla en Ajustes.');
  const modelo = await modeloGemini();
  const cuerpo = {
    systemInstruction: { parts: [{ text: INSTRUCCIONES }] },
    contents: [{
      role: 'user',
      parts: [
        ...partes.map(p => ({ inline_data: { mime_type: p.mime, data: p.datos } })),
        { text: `Documento esperado: ${tipoEsperado === 'etiqueta' ? 'etiqueta (fotos de todas las caras del envase)' : 'ficha de datos de seguridad'}. Extrae los datos.` },
      ],
    }],
    generationConfig: { responseMimeType: 'application/json', temperature: 0 },
  };
  const resp = await fetch(`${URL_BASE}${encodeURIComponent(modelo)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': clave },
    body: JSON.stringify(cuerpo),
  });
  if (!resp.ok) {
    let detalle = '';
    try { detalle = (await resp.json()).error?.message || ''; } catch { /* sin detalle */ }
    if (resp.status === 429) throw new Error('Se ha agotado el cupo gratuito de Gemini por ahora. Prueba más tarde o mañana. ' + detalle);
    if (resp.status === 400 || resp.status === 403) throw new Error('Gemini ha rechazado la petición (¿clave o modelo incorrectos?). ' + detalle);
    throw new Error(`Error ${resp.status} de Gemini. ${detalle}`);
  }
  const json = await resp.json();
  const texto = json.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '';
  if (!texto) throw new Error('Gemini no ha devuelto datos. Motivo: ' + (json.candidates?.[0]?.finishReason || json.promptFeedback?.blockReason || 'desconocido'));
  try {
    return { datos: JSON.parse(texto.replace(/^```(?:json)?\s*|\s*```$/g, '')), modelo, uso: json.usageMetadata || null };
  } catch {
    throw new Error('La respuesta de Gemini no es un JSON válido. Vuelve a intentarlo.');
  }
}
