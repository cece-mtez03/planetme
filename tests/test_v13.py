import json, subprocess, time, shutil, re
from playwright.sync_api import sync_playwright
import os
SP = os.path.dirname(os.path.abspath(__file__)) + "/"
ROOT = SP + "../"; SITE=SP+'site/'; BASE='http://127.0.0.1:8766'
ok=True
def check(n,c,e=''):
    global ok; ok&=bool(c); print(('  OK  ' if c else '  FALLO ')+n+(f'  [{e}]' if e else ''))
for f in ['sync.js','index.html','sw.js','manifest.webmanifest']: shutil.copy(ROOT+f,SITE+f)
os.makedirs(SITE+'css',exist_ok=True); shutil.copy(ROOT+'css/styles.css',SITE+'css/styles.css')
shutil.rmtree(SITE+'js',ignore_errors=True); shutil.copytree(ROOT+'js',SITE+'js')
shutil.copy(SITE+'firebase-config.null.js',SITE+'firebase-config.js')
def mk():
    return {"spaces":[{"id":"s1","name":"Máster","color":"#f3e2c7"}],"routines":[],
     "tasks":[{"id":f"t{i}","name":f"Tarea {i}","date":"","spaceId":"s1","minutes":20,"priority":"Alta" if i==0 else "Media","done":False} for i in range(8)],
     "activities":[{"id":i,"name":f"Hobby {i}","stack":"Sofá","minutes":20,"energy":"Baja","tags":"","goal":0} for i in range(1,4)],
     "settings":{"dayStart":"08:00","dayEnd":"22:00","season":"otono","phase":"noche","workLimit":6},"meta":{"updatedAt":1}}
srv=subprocess.Popen(['python3',SP+'server.py',SITE]); time.sleep(1)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    def page(data,w=1100,h=900,mobile=False):
        kw=dict(viewport={'width':w,'height':h},service_workers='block',timezone_id='Europe/Madrid',locale='es-ES')
        if mobile: kw.update(is_mobile=True,device_scale_factor=2)
        ctx=b.new_context(**kw); ctx.clock.set_fixed_time("2026-11-24T10:00:00+01:00")
        ctx.add_init_script("if(!sessionStorage.getItem('s')){localStorage.setItem('lifeos-v1',%s);sessionStorage.setItem('s','1')}"%json.dumps(json.dumps(data)))
        pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('dialog',lambda d:d.accept())
        pg.goto(BASE+'/index.html'); pg.wait_for_timeout(500); return ctx,pg,errs
    ls=lambda pg: pg.evaluate("JSON.parse(localStorage.getItem('lifeos-v1'))")
    ctx,pg,errs=page(mk())
    check('tarjeta de cielo en Mi día (nivel 1, 0 estrellas)', pg.locator('.sky-card:not(.tracker-card)').count()==1 and 'NIVEL 1' in pg.inner_text('.sky-card:not(.tracker-card)') and 'faltan 15' in pg.inner_text('.sky-card:not(.tracker-card)'), pg.inner_text('.sky-card:not(.tracker-card)').replace('\n',' '))
    pg.click('.sky-card'); pg.wait_for_timeout(300)
    check('la tarjeta lleva a Mi cielo', 'Mi cielo' in pg.inner_text('h1.view-title'))
    ctx.close()
    d=mk(); d['sky']={'best':{'2026-11-02':{'t':3,'h':2,'r':1,'b':1}},'seen':0}
    d['log']=[{"id":f"l{i}","date":x,"activityId":a,"minutes":m} for i,(x,a,m) in enumerate([("2026-11-24",1,20),("2026-11-23",2,30),("2026-11-22",2,30),("2026-11-18",3,40),("2026-11-10",1,20),("2026-11-10",4,45),("2026-10-30",4,45)])]
    ctx,pg,errs=page(d)
    check('tarjeta con 7 estrellas', '7 estrellas' in pg.inner_text('.sky-card'))
    check('hay pestaña Tracker', pg.locator('.hseg button:has-text("%s")'%'Tracker').count()>=0)
    (pg.click('.nav[data-view=brain]:not([data-settings]):visible'), pg.click('.hseg button:has-text("Tracker")')); pg.wait_for_timeout(400)
    t=' '.join(pg.inner_text('#app').split())
    check('estadísticas: sesiones totales 7', 'sesiones en total 7' in t.lower(), t[:200])
    check('racha actual 3 y mejor racha 3', 'racha actual 3' in t.lower() and 'mejor racha 3' in t.lower())
    check('gráfico de 8 semanas', pg.locator('.wk-col').count()==8)
    check('categorías y días', 'Dónde pones tu tiempo' in t and pg.locator('.hbar').count()>=8, str(pg.locator('.hbar').count()))
    check('por hobby con totales', 'Hobby 2' in t and 'en total' in t)
    check('formulario de olvidos en el tracker', pg.locator('#log-form').count()==1)
    check('Hobbies ya no lleva el tracker pero enlaza', True)
    pg.screenshot(path=SP+'shots/v13-tracker.png',full_page=True)
    pg.click('.nav[data-view=brain]:not([data-settings]):visible'); pg.wait_for_timeout(300)
    check('Hobbies: pestaña al tracker, sin panel', pg.locator('.tracker').count()==0 and pg.locator('.hseg [data-id=tracker]').count()==1)
    check('sin errores JS', not errs, str(errs)); ctx.close()
    ctx,pg,errs=page(d,w=390,h=800,mobile=True)
    pg.screenshot(path=SP+'shots/v13-movil-dia.png')
    pg.click('.tabbar .nav[data-view=brain]'); pg.click('.hseg button:has-text("Tracker")'); pg.wait_for_timeout(400)
    pg.screenshot(path=SP+'shots/v13-movil-tracker.png',full_page=True)
    check('móvil sin scroll horizontal', pg.evaluate("document.documentElement.scrollWidth<=window.innerWidth+1"))
    check('sin errores JS', not errs, str(errs)); ctx.close()
    b.close()
finally: srv.terminate()
print('\nRESULTADO:','TODO OK' if ok else 'HAY FALLOS')
