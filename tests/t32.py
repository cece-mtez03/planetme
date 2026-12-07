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
    d=mk(routines=[])
    ctx,pg,errs=page(d,w=1280,h=1400); nav(pg,'calendar'); pg.click('[data-act=hours-toggle]'); pg.wait_for_timeout(300)
    pg.fill('#brush-form [name=name]','Trabajo'); pg.locator('#brush-form [name=work]').check(); pg.click('#brush-form .primary'); pg.wait_for_timeout(300)
    R=ls(pg)['routines']
    check('tipo creado L-V 9-17',len(R)==1 and R[0]['days']==[1,2,3,4,5] and R[0]['start']=='09:00' and R[0]['work'])
    check('tarjeta abierta',pg.locator('.rtype.open').count()==1 and pg.locator('.rt-day').count()==7)
    # cambiar el miercoles a 10-14
    pg.locator('.rt-day').nth(2).locator('[data-tr=start]').select_option('10:00'); pg.wait_for_timeout(200)
    pg.locator('.rt-day').nth(2).locator('[data-tr=end]').select_option('14:00'); pg.wait_for_timeout(200)
    R=ls(pg)['routines']; mie=[r for r in R if 3 in r['days']]
    check('miercoles 10-14',len(mie)==1 and mie[0]['start']=='10:00' and mie[0]['end']=='14:00' and mie[0]['days']==[3],str(R))
    check('resto sigue 9-17',any(r['start']=='09:00' and r['end']=='17:00' and r['days']==[1,2,4,5] for r in R))
    # inicio posterior al fin -> ajusta
    pg.locator('.rt-day').nth(0).locator('[data-tr=start]').select_option('18:00'); pg.wait_for_timeout(200)
    lun=[r for r in ls(pg)['routines'] if 1 in r['days']][0]
    check('inicio>fin ajusta fin',lun['start']=='18:00' and lun['end']>'18:00',str(lun))
    # quitar tramo del viernes con ×
    pg.locator('.rt-day').nth(4).locator('[data-act=tr-del]').click(); pg.wait_for_timeout(200)
    check('viernes libre',not any(5 in r['days'] for r in ls(pg)['routines']))
    # añadir otro tramo el jueves
    pg.locator('.rt-day').nth(3).locator('[data-act=tr-add]').click(); pg.wait_for_timeout(200)
    jue=[r for r in ls(pg)['routines'] if 4 in r['days']]
    check('jueves 2 tramos',len(jue)==2,str(jue))
    # poner horas el sabado y copiar a L-V
    pg.locator('.rt-day').nth(5).locator('[data-act=tr-add]').click(); pg.wait_for_timeout(200)
    pg.locator('.rt-day').nth(5).locator('[data-act=tr-copy]').click(); pg.wait_for_timeout(200)
    R=ls(pg)['routines']
    check('copiar a L-V',all(any(d in r['days'] and r['start']=='09:00' and r['end']=='17:00' for r in R) for d in [1,2,3,4,5]),str(R))
    # color / es trabajo / renombrar
    pg.locator('[data-tr=work]').uncheck(); pg.wait_for_timeout(200)
    check('quitar es trabajo',not any(r['work'] for r in ls(pg)['routines']))
    pg.fill('[data-tr=name]','Curro'); pg.locator('[data-tr=name]').press('Tab'); pg.wait_for_timeout(300)
    check('renombrado y sigue abierto',all(r['name']=='Curro' for r in ls(pg)['routines']) and pg.locator('.rtype.open').count()==1)
    # nuevo tipo comida y se ve en la cuadricula
    pg.fill('#brush-form [name=name]','Comida'); pg.click('#brush-form .primary'); pg.wait_for_timeout(300)
    check('2 tipos',pg.locator('.rtype').count()==2 and pg.locator('.rtype.open').count()==1)
    check('bloques en la semana',pg.locator('.gweek .gb, .gweek .gblock').count()>0)
    # quitar tipo entero
    pg.locator('[data-act=del-brush]').click(); pg.wait_for_timeout(300)
    check('tipo quitado',pg.locator('.rtype').count()==1)
    pg.screenshot(path=SP+'t32.png',full_page=False)
    check('sin errores JS',not errs,str(errs))
    ctx.close()
    ctx,pg,errs=page(mk(routines=[]),w=390,h=1200,mobile=True); nav(pg,'calendar'); pg.click('[data-act=hours-toggle]'); pg.wait_for_timeout(300)
    pg.fill('#brush-form [name=name]','Trabajo'); pg.click('#brush-form .primary'); pg.wait_for_timeout(300)
    check('movil sin scroll horizontal',pg.evaluate("document.documentElement.scrollWidth<=window.innerWidth+1"))
    pg.locator('.rtype').scroll_into_view_if_needed(); pg.screenshot(path=SP+'t32m.png')
    b.close()
finally: srv.terminate()
print('RESULTADO:', 'TODO OK' if ok else 'HAY FALLOS')
