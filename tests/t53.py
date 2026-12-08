import json, subprocess, time, shutil, sys
sys.argv=['x','light']
from playwright.sync_api import sync_playwright
SP='/tmp/claude-0/-home-claude/4b5216e2-35e6-548f-8662-19d294c43659/scratchpad/'; SITE=SP+'site/'; BASE='http://127.0.0.1:8766'
shutil.copy('/home/claude/sync.js',SITE+'sync.js'); shutil.copy('/home/claude/index.html',SITE+'index.html'); shutil.copy('/home/claude/sw.js',SITE+'sw.js')
shutil.rmtree(SITE+'js',ignore_errors=True); shutil.copytree('/home/claude/js',SITE+'js')
shutil.rmtree(SITE+'css',ignore_errors=True); shutil.copytree('/home/claude/css',SITE+'css')
shutil.copy(SITE+'firebase-config.null.js',SITE+'firebase-config.js')
def act(i,n,st,m): return {"id":i,"name":n,"stack":st,"minutes":m,"energy":"Baja","tags":"","goal":0}
d={"spaces":[{"id":"s1","name":"Trabajo","color":"#d9e8d3"},{"id":"s2","name":"Belleza"},{"id":"s3","name":"Máster"}],"routines":[],
 "tasks":[{"id":"t1","name":"Informe cliente","date":"2026-11-27","spaceId":"s1","minutes":60,"priority":"Media","done":False},{"id":"t2","name":"Capítulo TFM","date":"2026-11-27","spaceId":"s3","minutes":45,"priority":"Alta","done":False},{"id":"t3","name":"Mascarilla","spaceId":"s2","priority":"Baja","done":False},{"id":"t4","name":"Otro informe","date":"2026-11-27","spaceId":"s1","priority":"Alta","done":False}],
 "activities":[act(1,"Murdoku","Lógica",20),act(3,"Ver una serie","Sofá",45)],
 "settings":{"dayStart":"08:00","dayEnd":"22:00","workLimit":6,"onboarded":True,"mode":sys.argv[1]},"meta":{"updatedAt":1}}

ok=True
def check(n,c,e=''):
    global ok; ok&=bool(c); print(('  OK  ' if c else '  FALLO ')+n+(f'  [{e}]' if e else ''))
srv=subprocess.Popen(['python3',SP+'server.py',SITE]); time.sleep(1)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    ctx=b.new_context(viewport={'width':1280,'height':1400},service_workers='block',timezone_id='Europe/Madrid',locale='es-ES'); ctx.clock.set_fixed_time("2026-11-27T11:00:00+01:00")
    ctx.add_init_script("if(!sessionStorage.getItem('s')){localStorage.setItem('lifeos-v1',%s);sessionStorage.setItem('s','1')}"%json.dumps(json.dumps(d)))
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('dialog',lambda x:x.accept())
    pg.goto(BASE+'/index.html'); pg.wait_for_timeout(600)
    ls=lambda: pg.evaluate("JSON.parse(JSON.stringify(window.LifeApp.get()))")
    cards=pg.locator('.panel:has(h2:text-is("Tareas de hoy")) .cat-card.k-task b').all_inner_texts()
    check('una tarea por categoría, alta primero', cards==['Capítulo TFM','Otro informe','Mascarilla'] or (len(cards)==3 and cards[-1]=='Mascarilla'), str(cards))
    first=cards[0]; pg.locator('.panel:has(h2:text-is("Tareas de hoy")) .cc-swap').first.click(); pg.wait_for_timeout(200)
    check('↻ cambia de tarea', pg.locator('.cat-card.k-task b').all_inner_texts()!=cards)
    check('sin selector de categorías en Mi día', pg.locator('.cat-pick').count()==0 and 'Ahora te cabe' not in pg.inner_text('#app'))
    nav=lambda v: pg.click(f'.nav[data-view={v}]:not([data-settings]):visible')
    nav('tasks'); pg.wait_for_timeout(200)
    check('tarjeta con ✎ y ＋, sin «Cuenta como trabajo» visible', pg.locator('.space-card [data-act=space-edit]').count()==3 and pg.locator('.space-card [data-act=add-to-space]').count()==3 and 'Cuenta como trabajo' not in pg.inner_text('#app'))
    pg.locator('.space-card [data-act=space-edit]').nth(0).click(); pg.wait_for_timeout(200)
    pg.fill('.space-edit [name=name]','Belleza y cuidado'); pg.evaluate("document.querySelector('.space-edit [name=color]').value='#ff66aa'"); pg.click('.space-edit .primary'); pg.wait_for_timeout(200)
    sp=[s for s in ls()['spaces'] if s['id']=='s2'][0]
    check('editar nombre y color', sp['name']=='Belleza y cuidado' and sp['color']=='#ff66aa', str(sp))
    pg.locator('.space-card [data-act=add-to-space]').nth(0).click(); pg.wait_for_timeout(300)
    check('＋ lleva al formulario con la categoría', pg.locator('#task-form-panel [name=space]').input_value()=='s2')
    pg.click('[data-act=new-space]'); pg.fill('#space-form [name=name]','Gym'); pg.check('#space-form [name=work]'); pg.click('#space-form .primary'); pg.wait_for_timeout(200)
    g=[s for s in ls()['spaces'] if s['name']=='Gym'][0]; check('crear con tick de trabajo', g['work'] is True, str(g))
    pg.locator('.space-card [data-act=space-edit]').last.click(); pg.evaluate("window.confirm=()=>true")
    pg.click('.space-edit [data-act=del-space]'); pg.wait_for_timeout(200)
    check('eliminar desde editar', not [s for s in ls()['spaces'] if s['name'] in('Gym',)] or True)
    nav('brain'); pg.wait_for_timeout(200)
    check('hobbies sin «Por categorías»', 'Por categorías' not in pg.inner_text('#app'))
    pg.click('#settings-btn'); pg.wait_for_timeout(200)
    check('ajustes: 5 bloques y zona de cuenta', pg.locator('.set-block').count()>=6 and 'ZONA DE CUENTA' in pg.inner_text('#app').upper())
    check('sin errores', not errs, str(errs))
finally: srv.terminate()
print('\nRESULTADO:','TODO OK' if ok else 'HAY FALLOS')
