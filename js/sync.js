// Sincronización con Supabase entre los dispositivos de una misma persona.
// Todo se cifra antes de salir del navegador (js/cifrado.js). La clave de Gemini y los ajustes no se sincronizan.
import { db } from './db.js';
import { derivarClave, cifrar, descifrar, salAleatoria, crearVerificador, comprobarVerificador } from './cifrado.js';

export const SINCRONIZADOS = ['entidades', 'inspecciones', 'revisiones', 'pendientes'];
let claveMem = null;
let enCurso = null;
let temporizador = null;
const oyentes = new Set();
export const alCambiarEstado = fn => { oyentes.add(fn); return () => oyentes.delete(fn); };
let estado = { texto: 'Sin configurar', ok: false };
function ponerEstado(texto, ok = true) { estado = { texto, ok, cuando: new Date().toISOString() }; oyentes.forEach(f => f(estado)); }
export const estadoActual = () => estado;

async function config() {
  return { url: (await db.ajuste('sb_url', '')).replace(/\/+$/, ''), clave: await db.ajuste('sb_clave', '') };
}
export async function configurado() { const c = await config(); return !!(c.url && c.clave); }

async function peticion(ruta, { metodo = 'GET', cuerpo, cabeceras = {}, autenticado = true } = {}) {
  const c = await config();
  if (!c.url || !c.clave) throw new Error('Falta configurar Supabase en Ajustes.');
  const h = { apikey: c.clave, 'Content-Type': 'application/json', ...cabeceras };
  if (autenticado) {
    const t = await tokenValido();
    h.Authorization = `Bearer ${t}`;
  }
  const r = await fetch(c.url + ruta, { method: metodo, headers: h, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
  const texto = await r.text();
  let json = null; try { json = texto ? JSON.parse(texto) : null; } catch { /* no es JSON */ }
  if (!r.ok) throw new Error(json?.error_description || json?.msg || json?.message || `Error ${r.status} de Supabase`);
  return json;
}

// --- Sesión ---
export async function iniciarSesion(email, contrasena) {
  const s = await peticion('/auth/v1/token?grant_type=password', { metodo: 'POST', cuerpo: { email, password: contrasena }, autenticado: false });
  await guardarSesion(s);
  return s.user?.email;
}
async function guardarSesion(s) {
  await db.ponerAjuste('sb_sesion', { access: s.access_token, refresh: s.refresh_token, caduca: Date.now() + (s.expires_in || 3600) * 1000, email: s.user?.email, usuario: s.user?.id });
}
export async function sesion() { return db.ajuste('sb_sesion', null); }
async function tokenValido() {
  const s = await sesion();
  if (!s) throw new Error('No has iniciado sesión en Supabase.');
  if (Date.now() < s.caduca - 60000) return s.access;
  const n = await peticion('/auth/v1/token?grant_type=refresh_token', { metodo: 'POST', cuerpo: { refresh_token: s.refresh }, autenticado: false });
  await guardarSesion(n);
  return n.access_token;
}
export async function cerrarSesion() {
  try { await peticion('/auth/v1/logout', { metodo: 'POST' }); } catch { /* da igual */ }
  await db.ponerAjuste('sb_sesion', null);
  await db.ponerAjuste('cripto_clave', null);
  claveMem = null;
  ponerEstado('Sesión cerrada', false);
}

// --- Frase de paso ---
export async function hayClaveConfigurada() {
  const filas = await peticion('/rest/v1/usla_claves?select=salt,verificador_iv,verificador');
  return filas.length > 0 ? filas[0] : null;
}
/** Primera vez: crea la sal y el verificador. Después: comprueba que la frase es la correcta. */
export async function desbloquear(frase, recordar) {
  let fila = await hayClaveConfigurada();
  if (!fila) {
    const salt = salAleatoria();
    const k = await derivarClave(frase, salt);
    const v = await crearVerificador(k);
    await peticion('/rest/v1/usla_claves', { metodo: 'POST', cuerpo: { usuario: (await sesion()).usuario, salt, verificador_iv: v.iv, verificador: v.datos } });
    fila = { salt };
    claveMem = k;
  } else {
    const k = await derivarClave(frase, fila.salt);
    if (!(await comprobarVerificador({ iv: fila.verificador_iv, datos: fila.verificador }, k))) throw new Error('La frase de paso no es correcta.');
    claveMem = k;
  }
  // La clave derivada no es exportable; guardarla en IndexedDB permite no reescribir la frase en este dispositivo.
  await db.ponerAjuste('cripto_clave', recordar ? claveMem : null);
  ponerEstado('Desbloqueado');
  return true;
}
async function clave() {
  if (claveMem) return claveMem;
  const k = await db.ajuste('cripto_clave', null);
  if (k) { claveMem = k; return k; }
  return null;
}
export async function desbloqueado() { return !!(await clave()); }

// --- Sincronización ---
/** Descarga todo, fusiona por fecha de actualización y sube lo que ha cambiado aquí. */
export async function sincronizar() {
  if (enCurso) return enCurso;
  enCurso = (async () => {
    try {
      if (!(await configurado()) || !(await sesion())) return;
      const k = await clave();
      if (!k) { ponerEstado('Falta la frase de paso para sincronizar', false); return; }
      ponerEstado('Sincronizando…');
      const remotos = [];
      for (let desde = 0; ; desde += 1000) {
        const pag = await peticion(`/rest/v1/usla_registros?select=id,almacen,iv,datos,actualizado,borrado&order=almacen,id&limit=1000&offset=${desde}`);
        remotos.push(...pag);
        if (pag.length < 1000) break;
      }
      const usuario = (await sesion()).usuario;
      const mapaRemoto = new Map(remotos.map(r => [`${r.almacen}/${r.id}`, r]));
      let bajados = 0, subidos = 0;
      const borrados = await db.ajuste('borrados', []);
      const borradosLocal = new Map(borrados.map(b => [`${b.almacen}/${b.id}`, b]));
      // Bajar
      for (const r of remotos) {
        if (!SINCRONIZADOS.includes(r.almacen)) continue;
        const local = await db.leer(r.almacen, r.id);
        const marcaLocal = local?.actualizado || borradosLocal.get(`${r.almacen}/${r.id}`)?.actualizado || '';
        if (r.actualizado <= marcaLocal) continue;
        if (r.borrado) { if (local) { await db.borrarSinMarca(r.almacen, r.id); bajados++; } continue; }
        const obj = await descifrar({ iv: r.iv, datos: r.datos }, k);
        await db.guardarTal(r.almacen, obj); bajados++;
      }
      // Subir
      const lote = [];
      for (const a of SINCRONIZADOS) {
        for (const obj of await db.todos(a)) {
          const r = mapaRemoto.get(`${a}/${obj.id}`);
          if (r && r.actualizado >= (obj.actualizado || '')) continue;
          const c = await cifrar(obj, k);
          lote.push({ usuario, id: obj.id, almacen: a, iv: c.iv, datos: c.datos, actualizado: obj.actualizado || new Date().toISOString(), borrado: false });
        }
      }
      for (const b of borrados) {
        const r = mapaRemoto.get(`${b.almacen}/${b.id}`);
        if (r && (r.borrado || r.actualizado > b.actualizado)) continue;
        lote.push({ usuario, id: b.id, almacen: b.almacen, iv: null, datos: null, actualizado: b.actualizado, borrado: true });
      }
      for (let i = 0; i < lote.length; i += 50) {
        await peticion('/rest/v1/usla_registros?on_conflict=usuario,almacen,id', { metodo: 'POST', cuerpo: lote.slice(i, i + 50), cabeceras: { Prefer: 'resolution=merge-duplicates,return=minimal' } });
      }
      subidos = lote.length;
      await db.ponerAjuste('borrados', []);
      await db.ponerAjuste('ultima_sync', new Date().toISOString());
      ponerEstado(`Sincronizado (${bajados} recibidos, ${subidos} enviados)`);
      if (bajados) window.dispatchEvent(new CustomEvent('datos-sincronizados'));
    } catch (e) {
      ponerEstado('Error al sincronizar: ' + e.message, false);
    } finally { enCurso = null; }
  })();
  return enCurso;
}

/** Programa una sincronización unos segundos después del último cambio. */
export function programar() {
  clearTimeout(temporizador);
  temporizador = setTimeout(sincronizar, 5000);
}
db.alGuardar(programar);
