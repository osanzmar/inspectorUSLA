import { h, uid, aviso, leerArchivo, fechaES } from '../util.js';
import { db } from '../db.js';
import { TIPOS_ENTIDAD } from '../datos/cuestionario2023.js';
import { ir } from '../app.js';

const MESES = ['', 'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const CAMPOS = [['nombre', 'Nombre o razón social'], ['nif', 'NIF'], ['direccion', 'Dirección'], ['municipio', 'Municipio'],
  ['roesbE', 'N.º ROESB establecimientos'], ['roesbS', 'N.º ROESB servicios'], ['telefono', 'Teléfono'], ['email', 'Correo electrónico']];

export async function render([accion, id]) {
  if (accion === 'editar') return formulario(id ? await db.leer('entidades', id) : null);
  const anio = new Date().getFullYear();
  const entidades = (await db.todos('entidades')).sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
  const insp = await db.todos('inspecciones');
  const estado = e => {
    const deEste = insp.filter(i => i.entidadId === e.id && i.fecha?.startsWith(String(anio)));
    if (deEste.some(i => i.estado === 'cerrada')) return h('span', { class: 'etq verde' }, 'Inspeccionada');
    if (deEste.length) return h('span', { class: 'etq ambar' }, 'En curso');
    const mes = e.plan?.[anio];
    if (mes && mes < new Date().getMonth() + 1) return h('span', { class: 'etq rojo' }, 'Retrasada');
    return h('span', { class: 'etq gris' }, 'Pendiente');
  };
  const ultima = e => { const f = insp.filter(i => i.entidadId === e.id && i.estado === 'cerrada').map(i => i.fecha).sort().pop(); return f ? fechaES(f) : '—'; };
  const filtro = h('input', { type: 'text', placeholder: 'Buscar por nombre, municipio o n.º ROESB', oninput: () => {
    const q = filtro.value.toLowerCase();
    tabla.querySelectorAll('tbody tr').forEach(tr => { tr.hidden = !tr.dataset.busca.includes(q); });
  } });
  const tabla = h('table', {},
    h('thead', {}, h('tr', {}, h('th', {}, 'Entidad'), h('th', {}, 'Tipo'), h('th', {}, `Mes previsto ${anio}`), h('th', {}, 'Estado'), h('th', {}, 'Última inspección'), h('th', {}, ''))),
    h('tbody', {}, entidades.map(e => h('tr', { 'data-busca': [e.nombre, e.municipio, e.roesbE, e.roesbS].join(' ').toLowerCase() },
      h('td', {}, h('b', {}, e.nombre), h('div', { class: 'nota' }, [e.municipio, e.roesbE && `E: ${e.roesbE}`, e.roesbS && `S: ${e.roesbS}`].filter(Boolean).join(' · '))),
      h('td', {}, TIPOS_ENTIDAD[e.tipo] || '—'),
      h('td', {}, h('select', { onchange: async ev => { e.plan = { ...(e.plan || {}), [anio]: Number(ev.target.value) || null }; await db.guardar('entidades', e); aviso('Plan guardado'); } },
        MESES.map((m, i) => h('option', { value: i || '', selected: (e.plan?.[anio] || 0) === i }, m || '—')))),
      h('td', {}, estado(e)),
      h('td', {}, ultima(e)),
      h('td', {}, h('div', { class: 'botones' },
        h('a', { class: 'boton sec', href: `#censo/editar/${e.id}` }, 'Editar'),
        h('a', { class: 'boton', href: `#inspecciones/nueva/${e.id}` }, 'Inspeccionar'))),
    ))));
  const porMes = MESES.slice(1).map((m, i) => [m, entidades.filter(e => e.plan?.[anio] === i + 1).reduce((s, e) => s + (e.tipo === 'ES' ? 2 : 1), 0)]);
  return h('div', {},
    h('h2', {}, 'Censo y plan'),
    h('p', { class: 'nota' }, 'Los criterios de 2023 piden inspeccionar todas las entidades inscritas en el ROESB del departamento. Las entidades con establecimiento y servicio cuentan como dos inspecciones.'),
    h('div', { class: 'botones' },
      h('a', { class: 'boton', href: '#censo/editar' }, 'Añadir entidad'),
      h('label', { class: 'boton sec' }, 'Importar hoja de cálculo (CSV)', h('input', { type: 'file', accept: '.csv,text/csv', hidden: true, onchange: importarCSV })),
    ),
    h('details', {}, h('summary', {}, 'Formato del CSV'),
      h('p', { class: 'nota' }, 'Guarda la hoja como CSV (separado por punto y coma). Primera fila con estos títulos (en cualquier orden): nombre;nif;direccion;municipio;tipo;roesbE;roesbS;telefono;email. En «tipo» pon E (solo establecimiento), S (solo servicio), ES (los dos), F (fabricante o formulador) o D (distribuidor sin almacén).')),
    entidades.length ? h('div', {}, filtro, h('div', { class: 'desplaza' }, tabla)) : h('p', {}, 'Aún no hay entidades.'),
    entidades.length > 0 && h('div', { class: 'tarjeta' }, h('h3', {}, `Inspecciones previstas por mes en ${anio}`),
      h('div', { class: 'chips' }, porMes.map(([m, n]) => h('span', {}, `${m}: `, h('b', {}, n))))),
  );
}

async function importarCSV(ev) {
  const f = ev.target.files[0]; if (!f) return;
  const texto = await leerArchivo(f, 'texto');
  const filas = texto.split(/\r?\n/).filter(l => l.trim());
  const sep = filas[0].includes(';') ? ';' : ',';
  const cab = filas[0].split(sep).map(c => c.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''));
  const mapa = { nombre: 'nombre', nif: 'nif', direccion: 'direccion', municipio: 'municipio', tipo: 'tipo', roesbe: 'roesbE', roesbs: 'roesbS', telefono: 'telefono', email: 'email' };
  let n = 0;
  for (const l of filas.slice(1)) {
    const v = l.split(sep).map(x => x.trim().replace(/^"|"$/g, ''));
    const e = { id: uid('ent') };
    cab.forEach((c, i) => { if (mapa[c]) e[mapa[c]] = v[i] || ''; });
    if (!e.nombre) continue;
    e.tipo = (e.tipo || 'E').toUpperCase();
    if (!TIPOS_ENTIDAD[e.tipo]) e.tipo = 'E';
    await db.guardar('entidades', e); n++;
  }
  aviso(`${n} entidades importadas`);
  ir();
}

function formulario(e) {
  const nueva = !e;
  e = e || { id: uid('ent'), tipo: 'E' };
  const campos = {};
  const form = h('form', { class: 'tarjeta', onsubmit: async ev => {
    ev.preventDefault();
    for (const [k] of CAMPOS) e[k] = campos[k].value.trim();
    e.tipo = campos.tipo.value; e.notas = campos.notas.value;
    if (!e.nombre) { aviso('Falta el nombre', 'error'); return; }
    await db.guardar('entidades', e);
    aviso('Entidad guardada'); location.hash = '#censo';
  } },
    h('div', { class: 'fila' }, CAMPOS.map(([k, t]) => h('label', {}, t, campos[k] = h('input', { type: 'text', value: e[k] || '' })))),
    h('label', {}, 'Tipo de inscripción', campos.tipo = h('select', {}, Object.entries(TIPOS_ENTIDAD).map(([k, t]) => h('option', { value: k, selected: e.tipo === k }, t)))),
    h('label', {}, 'Notas (antecedentes, incidencias previas…)', campos.notas = h('textarea', {}, e.notas || '')),
    h('div', { class: 'botones' },
      h('button', { type: 'submit' }, 'Guardar'),
      h('a', { class: 'boton sec', href: '#censo' }, 'Cancelar'),
      !nueva && h('button', { type: 'button', class: 'peligro', onclick: async () => {
        if (!confirm('¿Borrar esta entidad del censo? Sus inspecciones se conservan.')) return;
        await db.borrar('entidades', e.id); location.hash = '#censo';
      } }, 'Borrar')),
  );
  return h('div', {}, h('h2', {}, nueva ? 'Nueva entidad' : e.nombre), form);
}
