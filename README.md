# Planet Me

**Tu vida. Tu universo.** · by Planet Planners & Merch

PWA de Planet Me. Incluye: tareas organizadas por espacios (trabajo, máster, boda…), calendario semanal con huecos libres y horario fijo, importación de Google Calendar (.ics), hobbies editables, brain dump y exportación/importación de datos.

## Estructura
```
index.html  manifest.webmanifest  sw.js  sync.js  firebase-config.js  privacidad.html   ← la web
css/styles.css                                                                          ← estilos
js/        ← la app, dividida por secciones (core, today, tasks, calendar, hobbies…)
fonts/     ← DynaPuff, Nunito y Patrick Hand (alojadas aquí, con sus licencias)
icons/     ← iconos de la app
docs/      ← guías (sincronización, frases…)
tests/     ← pruebas automáticas (python3 tests/run_all.py)
firestore.rules
```

## Publicar con GitHub Pages
1. Crea un repositorio público (por ejemplo `planet-me`).
2. Sube el contenido de esta carpeta a la raíz del repositorio. `index.html` debe quedar en la raíz.
3. En Settings → Pages, selecciona Deploy from a branch, `main` y `/(root)`.
4. Guarda. La web se publicará en `https://TU-USUARIO.github.io/NOMBRE-DEL-REPOSITORIO/`.
5. En iPhone, abre esa dirección con Safari y elige Compartir → Añadir a pantalla de inicio.


## Inicio de sesión y sincronización
Opcional. Sigue `docs/SINCRONIZACION.md` para activar «Entrar con Google» y tener tus datos en todos tus dispositivos. Mientras `firebase-config.js` valga `null`, todo funciona solo en el dispositivo.

## Importante
Esta versión no incluye cuentas ni sincronización entre dispositivos. Los datos se guardan en el navegador mediante localStorage. Usa la opción de exportar para crear copias de seguridad. No guardes datos privados en el repositorio de GitHub.

El service worker habilita caché básica; para probar la instalación PWA y el modo sin conexión, publica primero el sitio mediante HTTPS.

## Copias de seguridad en la nube (reglas de Firestore)
Para que la app guarde una copia diaria en la nube (14 días) hay que pegar las reglas actualizadas:
1. Firebase Console → Firestore Database → pestaña **Reglas**.
2. Sustituye todo por el contenido de `firestore.rules` de este proyecto y pulsa **Publicar**.
Sin este paso la sincronización funciona igual, pero no se crean las copias en la nube (en Ajustes → Cuenta → «Ver copias en la nube» lo avisa).
