# Inspector USLA

Herramienta de apoyo a la inspección de establecimientos y servicios biocidas (ROESB) y a la revisión de fichas de datos de seguridad (FDS) y etiquetas.

## Qué hace

- **Censo y plan**: entidades inscritas en el ROESB del departamento y reparto de visitas por meses.
- **Inspecciones**: cuestionario de inspección 2023 de la Conselleria de Sanidad, punto por punto, con la base legal de cada pregunta. Prepara el texto de las no conformidades para el acta (abierta).
- **Revisar FDS o etiqueta**: Gemini lee el documento y un motor de reglas propio señala incumplimientos (rojo) y dudas (ámbar), siempre con norma y artículo. Prepara el borrador de requerimiento.
- **Seguimiento**: plazos de subsanación y nota para ROESB («NOTA CSP…»).

## Privacidad

- Es una página estática: no hay servidor. Todos los datos (censo, inspecciones, personal, seguimiento) se guardan en el navegador del equipo (IndexedDB).
- Solo los archivos subidos en «Revisar FDS o etiqueta» se envían a la API de Gemini, con la clave gratuita de cada técnico, que se guarda en su navegador. La política de seguridad de la página (Content Security Policy en `index.html`) bloquea cualquier otra conexión.
- El único código que se conecta a internet es `js/fds/gemini.js`.
- Copias de seguridad: Ajustes → «Descargar copia de seguridad», y guardar el archivo en la carpeta de red de la unidad.

## Limitaciones

- No sustituye a las aplicaciones oficiales RISQ y ROESB ni al criterio del inspector.
- Gemini puede leer mal una foto: cada hallazgo muestra el texto leído para comprobarlo.
- Todavía no cruza los componentes con el anexo VI de CLP ni con la lista de candidatas SVHC.
- Cuestionario y criterios de 2023; el RD 952/2026 se aplicará desde el 01/07/2027.

## Estructura

- `index.html`, `css/app.css`
- `js/app.js` navegación · `js/db.js` almacenamiento local · `js/textos.js` borradores de acta y requerimiento
- `js/vistas/` pantallas · `js/datos/` cuestionario 2023, frases H/P de CLP, correspondencias CLP
- `js/fds/gemini.js` lectura con Gemini · `js/fds/reglas.js` motor de reglas

## Probar en local (Windows)

Para probar cambios antes de publicarlos: descarga o copia la carpeta del repositorio y haz doble clic en **«Abrir en local.bat»**. Se abre `http://localhost:8080/` en el navegador. Deja abierta la ventana negra mientras pruebas. Los datos de la versión local están separados de los de la versión publicada (cada dirección tiene su propio almacenamiento), así que hay que volver a pegar la clave de Gemini.

## Sincronización (opcional)

Ver `supabase/configurar.sql`. Los datos se cifran en el navegador con una frase de paso (PBKDF2-SHA256 + AES-GCM-256) antes de enviarse a Supabase; del personal solo se guardan iniciales.
