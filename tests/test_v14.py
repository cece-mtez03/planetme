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
    d=mk(); d['sky']={'best':{'2026-11-23':{'t':1,'h':1,'r':1,'b':1}},'seen':0}
    d['tasks'][0].update(done=True,doneAt='2026-11-24'); d['log']=[{"id":"l1","date":"2026-11-24","activityId":1,"minutes":20},{"id":"l2","date":"2026-11-24","activityId":1,"minutes":20}]
    d['plan']=[{"id":"p1","date":"2026-11-24","start":"18:00","end":"18:20","kind":"rest","refId":"","text":"Descansar","done":True}]
    ctx,pg,errs=page(d)
    check('martes: «Tu semana» con enlace al tracker', pg.locator('.week-card').count()==1 and pg.locator('.week-card [data-id=tracker]').count()==1 and pg.locator('.week-card .wk-day').count()==7)
    (pg.click('.nav[data-view=brain]:visible'), pg.click('.hseg button:has-text("Mi cielo")')); pg.wait_for_timeout(300)
    t=' '.join(pg.inner_text('#app').split())
    check('Mi cielo: resumen de la semana con datos', 'Resumen de esta semana' in t and '1 tarea hecha' in t and '2 sesiones de hobby' in t and '1 descanso' in t and '«Hobby 1» (2 veces)' in t, t[t.find('RESUMEN'):][:260])
    check('mensaje de semana equilibrada', 'Semana equilibrada' in t)
    check('enlace al tracker desde el cielo', pg.locator('#app [data-act=go][data-id=tracker]').count()>=1)
    pg.click('#app [data-act=go][data-id=tracker]'); pg.wait_for_timeout(300)
    check('lleva al tracker y este enlaza al cielo', 'Tracker' in pg.inner_text('h1.view-title') and pg.locator('#app .hseg [data-id=sky]').count()==1)
    ctx.close()
    for iso,label in (("2026-11-29T20:00:00+01:00",'domingo'),("2026-11-30T09:00:00+01:00",'lunes')):
        ctx=b.new_context(viewport={'width':390,'height':800},service_workers='block',timezone_id='Europe/Madrid',locale='es-ES',is_mobile=True,device_scale_factor=2)
        ctx.clock.set_fixed_time(iso)
        ctx.add_init_script("if(!sessionStorage.getItem('s')){localStorage.setItem('lifeos-v1',%s);sessionStorage.setItem('s','1')}"%json.dumps(json.dumps(d)))
        pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(BASE+'/index.html'); pg.wait_for_timeout(500)
        t=' '.join(pg.inner_text('#app').split())
        want='Tu semana'
        check(label+': tarjeta «'+want+'» en Mi día con datos', want in t and (label!='domingo' or '2 sesiones de hobby' in t), t[t.find('RESUMEN'):][:120])
        if label=='domingo': pg.locator('.recap-card').screenshot(path=SP+'shots/v14-resumen.png')
        check(label+': sin errores JS', not errs, str(errs)); ctx.close()
    ctx,pg,errs=page(mk())
    (pg.click('.nav[data-view=brain]:visible'), pg.click('.hseg button:has-text("Mi cielo")')); pg.wait_for_timeout(300)
    check('semana vacía: mensaje amable', 'Semana tranquila' in pg.inner_text('#app'))
    check('sin errores JS', not errs, str(errs)); ctx.close()
    b.close()
finally: srv.terminate()
print('\nRESULTADO:','TODO OK' if ok else 'HAY FALLOS')
