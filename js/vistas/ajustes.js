import { h, aviso, descargar, leerArchivo, hoyISO } from '../util.js';
import { db, exportarTodo, importarTodo, ALMACENES } from '../db.js';
import { MODELO_POR_DEFECTO } from '../fds/gemini.js';
import { ir } from '../app.js';
import * as sync from '../sync.js';

async function tarjetaSync() {
  const url = await db.ajuste('sb_url', '');
  const clavePub = await db.ajuste('sb_clave', '');
  const ses = await sync.sesion();
  const abierta = await sync.desbloqueado();
  const ultima = await db.ajuste('ultima_sync', null);
  const estado = h('p', { class: 'estado-sync' });
  const pintarEstado = e => { estado.textContent = e.texto; estado.classList.toggle('mal', !e.ok); };
  pintarEstado(sync.estadoActual());
  sync.alCambiarEstado(pintarEstado);

  const inUrl = h('input', { type: 'url', value: url, placeholder: 'https://xxxxxxxx.supabase.co' });
  const inPub = h('input', { type: 'text', value: clavePub, autocomplete: 'off', placeholder: 'sb_publishable_… (nunca la secreta)' });
  const paso1 = h('div', {},
    h('h4', {}, '1. Proyecto de Supabase'),
    h('label', {}, 'Project URL', inUrl),
    h('label', {}, 'Clave publicable (publishable key)', inPub),
    h('button', { type: 'button', onclick: async () => {
      const k = inPub.value.trim();
      if (/^sb_secret_/.test(k) || /service_role/.test(atobSeguro(k))) { aviso('Esa es la clave SECRETA. Bórrala de aquí y cámbiala en Supabase: aquí va la publicable.', 'error'); return; }
      await db.ponerAjuste('sb_url', inUrl.value.trim()); await db.ponerAjuste('sb_clave', k); aviso('Guardado'); ir();
    } }, 'Guardar'));

  const inEmail = h('input', { type: 'email', value: ses?.email || '', autocomplete: 'username' });
  const inPass = h('input', { type: 'password', autocomplete: 'current-password' });
  const paso2 = !url || !clavePub ? null : h('div', {},
    h('h4', {}, '2. Iniciar sesión'),
    ses ? h('p', {}, 'Sesión iniciada como ', h('b', {}, ses.email || '—'), '.') : h('div', {},
      h('label', {}, 'Correo del usuario de Supabase', inEmail),
      h('label', {}, 'Contraseña', inPass),
      h('button', { type: 'button', onclick: async () => {
        try { await sync.iniciarSesion(inEmail.value.trim(), inPass.value); aviso('Sesión iniciada'); ir(); } catch (e) { aviso(e.message, 'error'); }
      } }, 'Entrar')));

  const inFrase = h('input', { type: 'password', autocomplete: 'new-password' });
  const inFrase2 = h('input', { type: 'password', autocomplete: 'new-password' });
  const inRec = h('input', { type: 'checkbox', checked: true });
  const paso3 = !ses ? null : h('div', {},
    h('h4', {}, '3. Frase de paso del cifrado'),
    abierta ? h('p', {}, 'Cifrado desbloqueado en este dispositivo.') : h('div', {},
      h('p', { class: 'alerta' }, 'La frase de paso cifra los datos antes de salir del navegador. Nadie la guarda: ni Supabase ni esta aplicación. Si la olvidas, los datos de Supabase no se pueden recuperar (solo te quedarán las copias en archivo). Apúntala en un lugar seguro. Usa al menos 4 palabras o 16 caracteres.'),
      h('label', {}, 'Frase de paso', inFrase),
      h('label', {}, 'Repítela (solo hace falta la primera vez)', inFrase2),
      h('label', { class: 'incluir' }, inRec, ' Recordarla en este dispositivo (no la pedirá cada vez; no lo marques en un ordenador compartido)'),
      h('button', { type: 'button', onclick: async () => {
        const f = inFrase.value;
        if (f.length < 16) { aviso('La frase de paso debe tener al menos 16 caracteres.', 'error'); return; }
        try {
          const existe = await sync.hayClaveConfigurada();
          if (!existe && f !== inFrase2.value) { aviso('Las dos frases no coinciden.', 'error'); return; }
          aviso('Comprobando… (tarda unos segundos)');
          await sync.desbloquear(f, inRec.checked);
          await sync.sincronizar(); ir();
        } catch (e) { aviso(e.message, 'error'); }
      } }, 'Desbloquear y sincronizar')));

  const acciones = !(ses && abierta) ? null : h('div', { class: 'botones' },
    h('button', { type: 'button', onclick: async () => { await sync.sincronizar(); ir(); } }, 'Sincronizar ahora'),
    h('button', { type: 'button', class: 'sec', onclick: async () => { await sync.cerrarSesion(); aviso('Sesión cerrada en este dispositivo'); ir(); } }, 'Cerrar sesión en este dispositivo'));

  return h('div', { class: 'tarjeta' },
    h('h3', {}, 'Sincronizar móvil y ordenador (Supabase)'),
    h('p', { class: 'nota' }, 'Opcional. Los datos se cifran en este navegador con tu frase de paso y a Supabase solo llega texto ilegible. La clave de Gemini y estos ajustes no se sincronizan. Si editas la misma inspección en dos dispositivos a la vez, se queda la última versión guardada.'),
    estado,
    ultima ? h('p', { class: 'nota' }, `Última sincronización: ${new Date(ultima).toLocaleString('es-ES')}`) : null,
    paso1, paso2, paso3, acciones);
}

function atobSeguro(k) { try { return atob((k.split('.')[1] || '').replace(/-/g, '+').replace(/_/g, '/')); } catch { return ''; } }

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
    await tarjetaSync(),
    h('div', { class: 'tarjeta' },
      h('h3', {}, 'Copia de seguridad'),
      h('p', {}, 'Aunque uses la sincronización, guarda una copia en la carpeta de red de la unidad, por ejemplo cada semana. Es la única copia que no depende de la frase de paso ni de Supabase.'),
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
      h('p', {}, 'Los archivos que subes en «Revisar FDS o etiqueta» van a la API de Gemini de Google, sin datos de la inspección. Si activas la sincronización, el censo, las inspecciones, las revisiones y el seguimiento van a tu proyecto de Supabase, cifrados en este navegador con tu frase de paso. La página bloquea cualquier otra conexión (política de seguridad del navegador). Del personal solo se guardan iniciales, sin nombre ni DNI.'),
      h('p', { class: 'nota' }, 'Inspector USLA · versión 0.3 · Cuestionario y criterios de inspección ROESB 2023 de la Conselleria de Sanidad · CLP consolidado a 01/07/2026.')),
  );
}
