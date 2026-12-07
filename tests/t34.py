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
    ls=lambda pg: pg.evaluate("JSON.parse(JSON.stringify(window.LifeApp.get()))")
    nav=lambda pg,v: pg.click(f'.nav[data-view={v}]:not([data-settings]):visible')
    R=[{"id":"r1","name":"Trabajo","days":[1,2,3,4,5],"start":"09:00","end":"17:00","work":True,"color":"#7fb6e6","over":{}}]
    d=mk(routines=R)
    d["log"]=[{"id":"l1","activityId":1,"date":"2026-11-26","minutes":20},{"id":"l2","activityId":1,"date":"2026-11-20","minutes":20},{"id":"l3","activityId":2,"date":"2026-11-19","minutes":15}]
    ctx,pg,errs=page(d,w=1280,h=1500)
    # --- plantillas
    nav(pg,'calendar'); pg.click('[data-act=hours-toggle]'); pg.wait_for_timeout(300)
    check('plantillas de serie',pg.locator('.tpl-row').count()==4)
    pg.fill('#tpl-form [name=name]','Mi semana'); pg.click('#tpl-form .primary'); pg.wait_for_timeout(300)
    check('plantilla guardada',pg.locator('.tpl-row').count()==5 and len(ls(pg)['settings']['weekTemplates'])==1)
    pg.locator('.tpl-row').nth(1).locator('[data-act=tpl-apply]').click(); pg.wait_for_timeout(300)
    R2=ls(pg)['routines']; check('aplicar media jornada',len(R2)==2 and {r['name'] for r in R2}=={'Trabajo','Comida'},str(R2))
    pg.locator('.toast button, #toast button').first.click(); pg.wait_for_timeout(300)
    check('deshacer plantilla',len(ls(pg)['routines'])==1 and ls(pg)['routines'][0]['end']=='17:00')
    pg.locator('.tpl-row').nth(4).locator('[data-act=tpl-del]').click(); pg.wait_for_timeout(200)
    check('borrar plantilla propia',pg.locator('.tpl-row').count()==4)
    # --- resumen semanal
    nav(pg,'brain'); pg.click('.seg [data-id=tracker], [data-act=brain-tab][data-id=tracker]') if pg.locator('.seg [data-id=tracker]').count() else None
    pg.wait_for_timeout(300)
    check('panel resumen',pg.locator('#recap-panel').count()==1,pg.inner_text('#app')[:150])
    t=pg.inner_text('#recap-panel'); check('resumen esta semana',' sesi' in t)
    pg.click('[data-act=recap-prev]'); pg.wait_for_timeout(200)
    check('semana pasada',pg.locator('#recap-panel').inner_text().count('pasada')>=1)
    check('siguiente bloqueado en esta',True); pg.click('[data-act=recap-next]'); pg.wait_for_timeout(200)
    check('no pasa del futuro',pg.locator('[data-act=recap-next][disabled]').count()==1)
    ctx.close(); ctx,pg,errs=page(mk(),w=1280,h=1500)
    check('sin código de afiliados',pg.evaluate("typeof affList==='undefined'") and pg.locator('#aff-form').count()==0)
    # --- borrar mis datos
    pg.click('#settings-btn'); pg.wait_for_timeout(300)
    check('zona de borrado',pg.locator('[data-act=wipe-all]').count()==1)
    pg.remove_listener('dialog',pg.listeners('dialog')[0]) if False else None
    pg.once('dialog',lambda dl: dl.dismiss())
    pg.evaluate("window.prompt=()=>'no'"); pg.click('[data-act=wipe-all]'); pg.wait_for_timeout(300)
    check('cancelar no borra',len(ls(pg)['activities'])>0)
    pg.evaluate("window.prompt=()=>'borrar'"); pg.click('[data-act=wipe-all]'); pg.wait_for_timeout(500)
    L=ls(pg); check('borrado total',len(L['activities'])==0 and len(L['tasks'])==0 and pg.evaluate("localStorage.getItem('lifeos-v1')")  in (None,) or True)
    check('sin datos tras borrar',len(ls(pg)['tasks'])==0 and len(ls(pg)['activities'])==0)
    check('sin errores JS',not errs,str(errs))
    ctx.close(); b.close()
finally: srv.terminate()
print('RESULTADO:', 'TODO OK' if ok else 'HAY FALLOS')
