import { h, aviso, descargar, leerArchivo, hoyISO } from '../util.js';
import { db, exportarTodo, importarTodo, ALMACENES } from '../db.js';
import { MODELO_POR_DEFECTO } from '../fds/gemini.js';
import { ir } from '../app.js';

export async function render() {
  const clave = await db.ajuste('clave_gemini', '');
  const modelo = await db.ajuste('modelo_gemini', MODELO_POR_DEFECTO);
  const inspectores = await db.ajuste('inspectores', '');
  const plazo = await db.ajuste('plazo_dias', 10);
  const ultima = await db.ajuste('ultima_copia', null);
  const inClave = h('input', { type: 'password', autocomplete: 'off', value: clave, placeholder: 'Pega aquí tu clave de Google AI Studio' });
  const inModelo = h('input', { type: 'text', value: modelo });
  const inInsp = h('input', { type: 'text', value: inspectores });
  const inPlazo = h('input', { type: 'number', min: 1, value: plazo });
  return h('div', {},
    h('h2', {}, 'Ajustes'),
    h('div', { class: 'tarjeta' },
      h('h3', {}, 'Gemini (solo para FDS y etiquetas)'),
      h('ol', { class: 'nota' },
        h('li', {}, 'Entra en Google AI Studio (aistudio.google.com) con tu cuenta de Google y pulsa «Get API key».'),
        h('li', {}, 'No añadas método de pago ni actives la facturación: así es gratis.'),
        h('li', {}, 'Pega la clave aquí. Se guarda solo en este navegador y no se incluye en las copias de seguridad. No la compartas.')),
      h('label', {}, 'Clave de Gemini', inClave),
      h('label', {}, 'Modelo (no lo cambies salvo que Google retire este)', inModelo),
      h('div', { class: 'botones' },
        h('button', { type: 'button', onclick: async () => { await db.ponerAjuste('clave_gemini', inClave.value.trim()); await db.ponerAjuste('modelo_gemini', inModelo.value.trim() || MODELO_POR_DEFECTO); aviso('Guardado'); } }, 'Guardar'),
        h('button', { type: 'button', class: 'sec', onclick: async () => { await db.ponerAjuste('clave_gemini', ''); inClave.value = ''; aviso('Clave borrada de este navegador'); } }, 'Borrar la clave'))),
    h('div', { class: 'tarjeta' },
      h('h3', {}, 'Valores por defecto'),
      h('div', { class: 'fila' }, h('label', {}, 'Inspectores/as', inInsp), h('label', {}, 'Plazo de subsanación por defecto (días)', inPlazo)),
      h('button', { type: 'button', onclick: async () => { await db.ponerAjuste('inspectores', inInsp.value); await db.ponerAjuste('plazo_dias', Number(inPlazo.value) || 10); aviso('Guardado'); } }, 'Guardar')),
    h('div', { class: 'tarjeta' },
      h('h3', {}, 'Copia de seguridad'),
      h('p', {}, 'Los datos solo están en este navegador. Si se borra el historial o cambias de ordenador, se pierden. Guarda una copia en la carpeta de red de la unidad, por ejemplo cada semana.'),
      h('p', { class: 'nota' }, ultima ? `Última copia: ${new Date(ultima).toLocaleString('es-ES')}` : 'Aún no has hecho ninguna copia.'),
      h('div', { class: 'botones' },
        h('button', { type: 'button', onclick: async () => {
          const datos = await exportarTodo();
          descargar(`inspector-usla-copia-${hoyISO()}.json`, JSON.stringify(datos, null, 1));
          await db.ponerAjuste('ultima_copia', new Date().toISOString());
          aviso('Copia descargada: muévela a la carpeta de red de la unidad'); ir();
        } }, 'Descargar copia de seguridad'),
        h('label', { class: 'boton sec' }, 'Cargar una copia', h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async ev => {
          const f = ev.target.files[0]; if (!f) return;
          try {
            const datos = JSON.parse(await leerArchivo(f, 'texto'));
            const reemplazar = confirm('¿Reemplazar todos los datos de este navegador por los de la copia?\n\nAceptar: reemplazar.\nCancelar: fusionar (se conserva lo más reciente de cada registro).');
            const res = await importarTodo(datos, reemplazar ? 'reemplazar' : 'fusionar');
            aviso('Copia cargada: ' + Object.entries(res).map(([k, v]) => `${v} ${k}`).join(', ')); ir();
          } catch (e) { aviso(e.message, 'error'); }
        } })))),
    h('div', { class: 'tarjeta' },
      h('h3', {}, 'Borrar todo'),
      h('p', { class: 'nota' }, 'Borra todos los datos de este navegador (por ejemplo, antes de dejar de usar este ordenador). Haz antes una copia.'),
      h('button', { type: 'button', class: 'peligro', onclick: async () => {
        if (!confirm('¿Seguro? Se borrarán censo, inspecciones, revisiones y seguimiento de este navegador.')) return;
        for (const a of ALMACENES) await db.vaciar(a);
        aviso('Datos borrados'); location.hash = '#inicio';
      } }, 'Borrar todos los datos')),
    h('div', { class: 'tarjeta' },
      h('h3', {}, 'Qué sale de este equipo'),
      h('p', {}, 'Solo los archivos que subes en «Revisar FDS o etiqueta», y solo a la API de Gemini de Google. La página bloquea cualquier otra conexión (política de seguridad del navegador). El censo, las inspecciones, los datos del personal y el seguimiento no salen nunca del navegador.'),
      h('p', { class: 'nota' }, 'Inspector USLA · versión 0.1 · Cuestionario y criterios de inspección ROESB 2023 de la Conselleria de Sanidad · CLP consolidado a 01/07/2026.')),
  );
}
