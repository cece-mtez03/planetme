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
    d=mk(); d['lists']=[{"id":"l1","name":"Compra","items":[{"id":"i1","text":"Leche","done":True},{"id":"i2","text":"Pan","done":False}]},{"id":"l2","name":"Casa","items":[{"id":"i3","text":"Detergente","done":False}]}]
    d['settings']['hideCats']=['Bienestar','Creatividad','Desconexión','Lógica','Manos']
    d['plan']=[{"id":"p9","date":"2026-11-27","start":"12:00","end":"12:45","kind":"hobby","refId":"3","text":"","done":False}]
    ctx,pg,errs=page(d,w=1280,h=1400)
    n0=len(ls(pg)['plan']); cards=pg.locator('.cat-card'); print('cards',cards.count())
    c=pg.locator('.cat-card:has(.cc-swap)').first
    c.locator('.cc-swap').click(); pg.wait_for_timeout(150)
    opts=c.locator('.cc-opt:not(.cc-other)'); k=opts.count(); print('opts',k)
    opts.nth(k-1).click(); pg.wait_for_timeout(200)
    check('elegir en desplegable no añade',len(ls(pg)['plan'])==n0)
    check('sin errores',not errs,errs)
    # serie ya planeada hoy aparece en su categoría
    pg.locator('.cat-card[style]').first.scroll_into_view_if_needed()
    allt=pg.evaluate("[...document.querySelectorAll('.cat-card .cc-swap')].length")
    # abrir menú de Sofá y comprobar que Ver una serie está
    print(pg.evaluate("[...document.querySelectorAll('.cat-card')].map(c=>c.innerText.split(String.fromCharCode(10)).join('|'))")); found=False
    for i in range(pg.locator('.cc-swap:visible').count()):
        pg.locator('.cc-swap:visible').nth(i).click(); pg.wait_for_timeout(100)
        if 'Ver una serie' in pg.locator('.cc-menu:visible').inner_text(): found=True; break
    check('serie ya planeada sigue en la lista',found)
    nav(pg,'space'); pg.wait_for_timeout(200)
    pg.click('[data-act=list-ideas][data-id=l1]'); pg.wait_for_timeout(150)
    ch=pg.locator('.list-ideas [data-act=list-idea]').all_inner_texts(); print(ch)
    check('solo lo de esa lista (Leche hecha), nada de otras listas ni plantillas',len(ch)==1 and 'Leche' in ch[0],ch)
    pg.locator('.list-ideas [data-act=list-idea]').first.click(); pg.wait_for_timeout(150)
    check('chip añade',len(ls(pg)['lists'][0]['items'])==3)
    # añadir, borrar y volver a verlo en la memoria
    pg.fill('[data-form=list-item-form][data-id=l1] input','Huevos'); pg.keyboard.press('Enter'); pg.wait_for_timeout(200)
    pg.fill('[data-form=list-item-form][data-id=l1] input','Huevos'); pg.keyboard.press('Enter'); pg.wait_for_timeout(200)
    L=ls(pg)['lists'][0]; check('memoria cuenta repeticiones',L['hist']['huevos']['n']==2,L.get('hist'))
    d2=ls(pg); d2['lists'][0]['items']=[i for i in d2['lists'][0]['items'] if i['text']!='Huevos']
    pg.evaluate("d=>window.LifeApp.set?window.LifeApp.set(d):null",d2) if False else None
    opts=pg.locator('#dl-l1 option').evaluate_all("o=>o.map(x=>x.value)"); print(opts)
    check('datalist sin plantillas ni otras listas','Detergente' not in opts and 'Pan' not in opts,opts)
    check('sin plantillas al crear',pg.locator('[data-act=list-starter]').count()==0)
    pg.click('[data-act=list-tpl-save][data-id=l1]'); pg.wait_for_timeout(200)
    T=ls(pg)['settings'].get('listTemplates',[]); check('plantilla guardada',len(T)==1 and T[0]['name']=='Compra' and 'Pan' in T[0]['items'],T)
    pg.click('[data-act=list-tpl-use]'); pg.wait_for_timeout(200)
    L=ls(pg)['lists']; check('lista desde plantilla con nombre distinto',any(l['name']=='Compra (2)' and len(l['items'])==len(T[0]['items']) and not any(i['done'] for i in l['items']) for l in L),[l['name'] for l in L])
    pg.click('[data-act=ltpl-del]'); pg.wait_for_timeout(200)
    check('plantilla borrada',len(ls(pg)['settings'].get('listTemplates',[]))==0 and pg.locator('[data-act=list-tpl-use]').count()==0)
    check('sin errores 2',not errs,errs)
    b.close()
finally: srv.terminate()
print('TODO OK' if ok else 'HAY FALLOS')
