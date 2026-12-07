import json, subprocess, time, shutil, re
from playwright.sync_api import sync_playwright
import os
SP = os.path.dirname(os.path.abspath(__file__)) + "/"
ROOT = SP + "../"; SITE=SP+'site/'; BASE='http://127.0.0.1:8766'
ok=True
def gridclick(pg, hhmm):
    h,m=map(int,hhmm.split(':')); col=pg.locator('.day.today .gcol'); lo=int(pg.locator('.gweek').get_attribute('data-lo'))
    y=((h*60+m)-lo*60)*0.8; col.click(position={'x':20,'y':y}); pg.wait_for_timeout(200)
def check(n,c,e=''):
    global ok; ok&=bool(c); print(('  OK  ' if c else '  FALLO ')+n+(f'  [{e}]' if e else ''))
for f in ['sync.js','index.html','sw.js','manifest.webmanifest']: shutil.copy(ROOT+f,SITE+f)
os.makedirs(SITE+'css',exist_ok=True); shutil.copy(ROOT+'css/styles.css',SITE+'css/styles.css')
shutil.rmtree(SITE+'js',ignore_errors=True); shutil.copytree(ROOT+'js',SITE+'js')
shutil.copy(SITE+'firebase-config.null.js',SITE+'firebase-config.js')
def act(i,n,st,m,e='Baja',goal=0): return {"id":i,"name":n,"stack":st,"minutes":m,"energy":e,"tags":"","goal":goal}
def mk(**o):
    d={"spaces":[{"id":"s1","name":"Trabajo","color":"#d9e8d3"},{"id":"s2","name":"Máster","color":"#f3e2c7"}],"routines":[],
     "tasks":[{"id":"t1","name":"Informe cliente","date":"2026-11-27","spaceId":"s1","minutes":60,"priority":"Media","done":False},{"id":"t2","name":"Capítulo TFM","date":"2026-11-27","spaceId":"s2","minutes":45,"priority":"Alta","done":False}],
     "activities":[act(1,"Murdoku","Lógica",20),act(2,"Sudoku","Lógica",15),act(3,"Ver una serie","Sofá",45),act(4,"Videojuego","Sofá",30),act(5,"Colorear","Creatividad",40,'Media'),act(6,"Leer","Desconexión",30),act(7,"Yoga","Bienestar",20),act(8,"Tejer","Manos",45)],
     "settings":{"dayStart":"08:00","dayEnd":"22:00","workLimit":6},"meta":{"updatedAt":1}}
    d.update(o); return d
srv=subprocess.Popen(['python3',SP+'server.py',SITE]); time.sleep(1)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    def page(data,w=1280,h=900,mobile=False,iso="2026-11-27T11:00:00+01:00"):
        kw=dict(viewport={'width':w,'height':h},service_workers='block',timezone_id='Europe/Madrid',locale='es-ES')
        if mobile: kw.update(is_mobile=True,device_scale_factor=2)
        ctx=b.new_context(**kw); ctx.clock.set_fixed_time(iso)
        ctx.add_init_script("if(!sessionStorage.getItem('s')){localStorage.setItem('lifeos-v1',%s);sessionStorage.setItem('s','1')}"%json.dumps(json.dumps(data)))
        pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('dialog',lambda d:d.accept())
        pg.goto(BASE+'/index.html'); pg.wait_for_timeout(500); return ctx,pg,errs
    import json as J
    ctx,pg,errs=page(mk(),w=1280,h=900)
    th=pg.evaluate("localStorage.getItem('planetme-theme')"); check('tema guardado',th and '--cream' in th)
    check('boot retirado',pg.evaluate("!document.documentElement.classList.contains('boot')"))
    check('sin contenido estático',pg.locator('#greeting').count()==0 and pg.locator('.welcome').count()<=1)
    # app.js retrasado: la página debe seguir oculta y con el tema guardado, sin pintar contenido
    ctx2=b.new_context(viewport={'width':1280,'height':900},service_workers='block')
    ctx2.add_init_script("localStorage.setItem('planetme-theme',%s)"%J.dumps(th))
    p2=ctx2.new_page()
    p2.route('**/js/core.js',lambda r: (time.sleep(1.2), r.continue_()))
    p2.goto(BASE+'/index.html',wait_until='commit'); p2.wait_for_timeout(700)
    check('oculto mientras carga',p2.evaluate("getComputedStyle(document.body).visibility")=='hidden')
    check('tema previo aplicado',p2.evaluate("document.documentElement.style.getPropertyValue('--cream')")!='')
    p2.wait_for_timeout(2500)
    check('visible después',p2.evaluate("getComputedStyle(document.body).visibility")=='visible' and p2.locator('#app *').count()>0)
    check('sin errores',not errs,errs)
    b.close()
finally: srv.terminate()
print('TODO OK' if ok else 'HAY FALLOS')
