import json, subprocess, time
from playwright.sync_api import sync_playwright
import os
SP = os.path.dirname(os.path.abspath(__file__)) + "/"
ROOT = SP + "../"
BASE='http://127.0.0.1:8766'
CFG='export default { apiKey: "fake", authDomain: "x.firebaseapp.com", projectId: "x", appId: "1" };'
ok=True
def check(n,c,e=''):
    global ok; ok&=bool(c); print(('  OK  ' if c else '  FALLO ')+n+(f'  [{e}]' if e else ''))
def serve(body): return lambda route, request=None: route.fulfill(status=200, content_type='text/javascript', body=body)
def setup(ctx, cfg=True, user=True):
    for f in ['firebase-app','firebase-auth','firebase-firestore']:
        ctx.route(f'https://www.gstatic.com/firebasejs/10.14.1/{f}.js', serve(open(SP+f'fake/{f}.js').read()))
    if cfg: ctx.route(BASE+'/firebase-config.js', serve(CFG))
    if user: ctx.add_init_script("window.__fakeUser={uid:'u9',displayName:'Ana Prueba',email:'ana@example.com',photoURL:''}")
srv=subprocess.Popen(['python3',SP+'server.py',SP+'site']); time.sleep(1)
try:
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
        print('1) Sin configurar')
        c=b.new_context(viewport={'width':1100,'height':700},service_workers='block'); setup(c,cfg=False)
        pg=c.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.goto(BASE+'/index.html'); pg.wait_for_timeout(500)
        check('botón de cabecera oculto', not pg.is_visible('#top-account'))
        check('sin tarjeta «Entra para no perder nada»', 'Entra para no perder nada' not in pg.inner_text('#app'))
        c.close()
        print('2) Configurada y sin entrar')
        c=b.new_context(viewport={'width':1100,'height':700},service_workers='block'); setup(c)
        pg=c.new_page(); pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.goto(BASE+'/index.html'); pg.wait_for_timeout(600)
        check('botón «Entrar con Google» visible en la cabecera', pg.is_visible('#top-account') and 'Entrar con Google' in pg.inner_text('#top-account'))
        check('usuario nuevo: la bienvenida ofrece entrar con Google', 'Entrar con Google' in pg.inner_text('#app') and 'paso 1 de 6' in pg.inner_text('#app').lower())
        pg.click('[data-act=onb-finish]'); pg.wait_for_timeout(300)
        check('tarjeta en Mi día visible', 'Entra para no perder nada' in pg.inner_text('#app'))
        pg.screenshot(path=SP+'shots/top-signedout.png')
        print('3) Entrar desde la cabecera')
        pg.click('#top-account'); pg.wait_for_timeout(900)
        t=pg.inner_text('#top-account')
        check('la cabecera muestra tu nombre', 'Ana' in t and 'Entrar' not in t, t)
        check('desaparece la tarjeta de Mi día', 'Entra para no perder nada' not in pg.inner_text('#app'))
        pg.screenshot(path=SP+'shots/top-signedin.png')
        print('4) Pulsar la cuenta lleva a Mi espacio')
        pg.click('[data-view=tasks]'); pg.wait_for_timeout(200)
        pg.click('#top-account'); pg.wait_for_timeout(700)
        check('abre Mi espacio con el panel de cuenta', 'Tu cuenta y sincronización' in pg.inner_text('#app') and 'ana@example.com' in pg.inner_text('#account-panel'))
        print('5) Cerrar sesión, «Ahora no» y recarga')
        pg.on('dialog',lambda d:d.dismiss())
        pg.click('[data-act=sync-signout]'); pg.wait_for_timeout(700)
        check('vuelve «Entrar con Google» en la cabecera', 'Entrar con Google' in pg.inner_text('#top-account'))
        pg.click('[data-view=today]'); pg.wait_for_timeout(300)
        check('la tarjeta vuelve a Mi día', 'Entra para no perder nada' in pg.inner_text('#app'))
        pg.click('[data-act=signin-dismiss]'); pg.wait_for_timeout(300)
        check('«Ahora no» la oculta', 'Entra para no perder nada' not in pg.inner_text('#app'))
        pg.reload(); pg.wait_for_timeout(700)
        check('sigue oculta tras recargar', 'Entra para no perder nada' not in pg.inner_text('#app'))
        check('el botón de la cabecera sigue ahí', pg.is_visible('#top-account'))
        check('sin errores JS', not errs, str(errs)); c.close()
        print('6) Móvil')
        c=b.new_context(viewport={'width':390,'height':700},is_mobile=True,device_scale_factor=2,service_workers='block'); setup(c)
        pg=c.new_page(); pg.goto(BASE+'/index.html'); pg.wait_for_timeout(700)
        check('móvil: botón visible y lema oculto', pg.is_visible('#top-account') and not pg.is_visible('.tagline'))
        pg.screenshot(path=SP+'shots/top-movil.png'); b.close()
finally:
    srv.terminate()
print('\nRESULTADO:', 'TODO OK' if ok else 'HAY FALLOS')
