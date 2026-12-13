// Cifrado de extremo a extremo con la frase de paso de la persona usuaria (WebCrypto).
// Supabase solo recibe texto cifrado: sin la frase de paso nadie puede leer los datos, tampoco Supabase.
const ITERACIONES = 600000; // PBKDF2-SHA256, recomendación OWASP 2023 o superior
const enc = new TextEncoder(), dec = new TextDecoder();

export function b64(buf) {
  const u = new Uint8Array(buf); let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
}
export const deB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

export function salAleatoria() { return b64(crypto.getRandomValues(new Uint8Array(16))); }

/** Deriva una clave AES-GCM de 256 bits no exportable a partir de la frase de paso. */
export async function derivarClave(frase, salB64) {
  const base = await crypto.subtle.importKey('raw', enc.encode(frase.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: deB64(salB64), iterations: ITERACIONES, hash: 'SHA-256' },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function cifrar(obj, clave) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const datos = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, clave, enc.encode(JSON.stringify(obj)));
  return { iv: b64(iv), datos: b64(datos) };
}

export async function descifrar({ iv, datos }, clave) {
  const plano = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deB64(iv) }, clave, deB64(datos));
  return JSON.parse(dec.decode(plano));
}

const TESTIGO = 'inspector-usla-ok';
export async function crearVerificador(clave) { return cifrar({ t: TESTIGO }, clave); }
export async function comprobarVerificador(v, clave) {
  try { return (await descifrar(v, clave)).t === TESTIGO; } catch { return false; }
}
