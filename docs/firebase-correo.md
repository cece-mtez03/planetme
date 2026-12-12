# Activar el acceso con correo (Firebase)

Una vez, en la consola de Firebase (console.firebase.google.com → tu proyecto **planetme-ca722**).

1. **Activar el método.** Authentication → *Sign-in method* (Método de acceso) → *Add new provider* → **Email/Password** → activa solo la primera casilla (*Email/Password*), deja *Email link* desactivado → **Save**.
2. **Dominios autorizados.** Authentication → *Settings* → *Authorized domains*. Debe estar `cece-mtez03.github.io` (y `localhost` si pruebas en local). Si falta, *Add domain*.
3. **Reglas de Firestore.** Firestore Database → *Rules* → pega el contenido de `firestore.rules` → **Publish**. Ahora solo las cuentas con correo verificado pueden leer y guardar datos (las de Google ya vienen verificadas).
4. **Correos en español.** Authentication → *Templates*: para *Email address verification* y *Password reset* pulsa el lápiz, cambia *Language* a **Español**, pon un *Sender name* (p. ej. «Planet Me») y un asunto. Guarda.
5. **Probar.** En la app: Ajustes → Cuenta → «Entrar con correo y contraseña» → «Crear una cuenta nueva». Llega el correo (mira el spam), abre el enlace y pulsa «Ya lo he verificado».

Si ves «Este método de acceso no está activado», falta el paso 1. Si ves «dominio no autorizado», falta el paso 2.
