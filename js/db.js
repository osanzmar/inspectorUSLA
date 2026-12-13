// Almacenamiento local en el navegador (IndexedDB). Nada de esto sale del equipo.
const NOMBRE = 'inspector-usla';
const VERSION = 1;
export const ALMACENES = ['entidades', 'inspecciones', 'revisiones', 'pendientes', 'ajustes'];

let dbPromesa;
function abrir() {
  if (!dbPromesa) {
    dbPromesa = new Promise((ok, mal) => {
      const req = indexedDB.open(NOMBRE, VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        for (const a of ALMACENES) if (!db.objectStoreNames.contains(a)) db.createObjectStore(a, { keyPath: 'id' });
      };
      req.onsuccess = () => ok(req.result);
      req.onerror = () => mal(req.error);
    });
  }
  return dbPromesa;
}

function tx(almacen, modo, fn) {
  return abrir().then(db => new Promise((ok, mal) => {
    const t = db.transaction(almacen, modo);
    const s = t.objectStore(almacen);
    let res;
    Promise.resolve(fn(s)).then(r => { res = r; });
    t.oncomplete = () => ok(res);
    t.onerror = () => mal(t.error);
  }));
}

const req2p = req => new Promise((ok, mal) => { req.onsuccess = () => ok(req.result); req.onerror = () => mal(req.error); });

export const db = {
  todos: a => tx(a, 'readonly', s => req2p(s.getAll())),
  leer: (a, id) => tx(a, 'readonly', s => req2p(s.get(id))),
  guardar: (a, obj) => { obj.actualizado = new Date().toISOString(); return tx(a, 'readwrite', s => req2p(s.put(obj))); },
  borrar: (a, id) => tx(a, 'readwrite', s => req2p(s.delete(id))),
  vaciar: a => tx(a, 'readwrite', s => req2p(s.clear())),
  async ajuste(clave, porDefecto = null) { const r = await this.leer('ajustes', clave); return r ? r.valor : porDefecto; },
  ponerAjuste(clave, valor) { return tx('ajustes', 'readwrite', s => req2p(s.put({ id: clave, valor }))); },
};

/** Copia completa de todos los datos (para la carpeta de red de la unidad). */
export async function exportarTodo() {
  const datos = { app: 'inspector-usla', version: 1, exportado: new Date().toISOString() };
  for (const a of ALMACENES) datos[a] = (await db.todos(a)).filter(x => a !== 'ajustes' || x.id !== 'clave_gemini');
  return datos;
}

/** Importa una copia. modo 'fusionar' conserva lo más reciente de cada registro; 'reemplazar' borra antes. */
export async function importarTodo(datos, modo = 'fusionar') {
  if (!datos || datos.app !== 'inspector-usla') throw new Error('El archivo no es una copia de esta aplicación.');
  const resumen = {};
  for (const a of ALMACENES) {
    if (!Array.isArray(datos[a])) continue;
    if (modo === 'reemplazar') await db.vaciar(a);
    let n = 0;
    for (const r of datos[a]) {
      if (a === 'ajustes' && r.id === 'clave_gemini') continue;
      const actual = modo === 'fusionar' ? await db.leer(a, r.id) : null;
      if (actual && (actual.actualizado || '') > (r.actualizado || '')) continue;
      await tx(a, 'readwrite', s => req2p(s.put(r))); n++;
    }
    resumen[a] = n;
  }
  return resumen;
}
