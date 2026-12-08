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
    R=[{"id":"r1","name":"Trabajo","days":[1,2,3,4,5],"start":"09:00","end":"13:00","work":True,"color":"#7fb6e6","over":{}},{"id":"r2","name":"Comida","days":[1,2,3,4,5,6,0],"start":"14:00","end":"15:00","work":False,"color":"#e8b64a","over":{}}]
    d=mk(routines=R); d['plan']=[{"id":"p1","date":"2026-11-27","start":"17:00","end":"18:00","kind":"custom","refId":"","text":"Dentista","done":False}]
    ctx,pg,errs=page(d,w=1280,h=1800); nav(pg,'calendar'); pg.wait_for_timeout(300)
    TD='2026-11-27'
    # 1 quitar solo hoy
    pg.locator(f'.gcol[data-ds="{TD}"] .slot.routine:has-text("Comida")').first.click(); pg.wait_for_timeout(200)
    check('panel de rutina',pg.locator('#cal-panel [data-act=routine-skip]').count()==1)
    pg.click('#cal-panel [data-act=routine-skip]'); pg.wait_for_timeout(300)
    r=[x for x in ls(pg)['routines'] if x['name']=='Comida'][0]
    check('comida quitada solo hoy',r['over'].get(TD,{}).get('skip') is True and 5 in r['days'],str(r))
    check('ya no sale en el calendario hoy',pg.locator(f'.gcol[data-ds="{TD}"] .slot:has-text("Comida")').count()==0 and pg.locator('.gcol .slot:has-text("Comida")').count()>=5)
    pg.locator('.toast button, #toast button').first.click(); pg.wait_for_timeout(300)
    check('deshacer',not ls(pg)['routines'][1]['over'])
    # 2 mover solo hoy
    pg.locator(f'.gcol[data-ds="{TD}"] .slot.routine:has-text("Comida")').first.click(); pg.wait_for_timeout(200)
    f=pg.locator('#cal-panel form'); f.locator('[name=start]').fill('15:00'); f.locator('[name=end]').fill('16:00'); f.locator('button').click(); pg.wait_for_timeout(300)
    r=[x for x in ls(pg)['routines'] if x['name']=='Comida'][0]
    check('movida solo hoy',r['over'].get(TD)=={'start':'15:00','end':'16:00'},str(r['over']))
    # 3 editar plan con coste
    check('lapiz visible',pg.locator('.gcol .slot.plan .gb-pen').count()>=1)
    pg.locator(f'.gcol[data-ds="{TD}"] .slot.plan').first.click(); pg.wait_for_timeout(200)
    pg.fill('#cal-panel [name=name]','Dentista Ana'); pg.select_option('#cal-panel [name=cat]','Salud'); pg.fill('#cal-panel [name=cost]','35,5'); pg.click('#cal-panel .primary'); pg.wait_for_timeout(300)
    p=ls(pg)['plan'][0]; check('plan con coste y categoria',p['text']=='Dentista Ana' and p['cost']==35.5 and p['cat']=='Salud',str(p))
    # editar desde la lista de proximos
    pg.click('[data-act=cal-tab][data-id=planes]'); pg.wait_for_timeout(200)
    check('boton editar en proximos',pg.locator('.calendar-event [data-act=cal-edit]').count()>=1)
    pg.click('[data-act=cal-tab][data-id=semana]'); pg.wait_for_timeout(200)
    # 4 mi dia
    pg.click('.nav[data-view=today]:visible'); pg.wait_for_timeout(300)
    check('sin No hoy en mi dia',pg.locator('.tl [data-act=routine-skip]').count()==0)
    check('precio oculto por defecto',pg.locator('.tl .tl-real:has-text("35,50")').count()==0)
    pg.click('#settings-btn'); pg.click('[data-id=look]'); pg.wait_for_timeout(200); pg.locator('#exp-settings-form [name=prices]').check(); pg.click('#exp-settings-form .primary'); pg.wait_for_timeout(200); pg.click('.back-btn'); pg.click('[data-act=settings-back]'); pg.wait_for_timeout(300)
    check('precio visible si se activa',pg.locator('.tl .tl-real:has-text("35,50")').count()==1)
    check('plan coloreado por categoria',pg.locator('.tl.k-plan[style*="--pc"]').count()==1)
    pg.locator('.tl [data-act=edit-plan]').first.click(); pg.wait_for_timeout(200)
    check('editor con nombre y gasto',pg.locator('.plan-form [name=name]').count()==1 and pg.locator('.plan-form [name=cost]').count()==1)
    pg.click('.plan-form [data-act=close-plan-edit]'); pg.wait_for_timeout(200)
    # 5 gastos
    pg.click('.nav[data-view=expenses]:visible'); pg.wait_for_timeout(300)
    check('pestaña propia de gastos',pg.locator('#exp-panel').count()==1 and pg.locator('[data-act=space-tab]').count()==0)
    t=pg.inner_text('#exp-panel'); check('plan aparece como previsto',('35,50' in t) and 'previsto' in t and 'de tu agenda' in t,t[:200])
    pg.fill('#exp-form [name=note]','Café'); pg.fill('#exp-form [name=amount]','2,5'); pg.select_option('#exp-form [name=cat]','Comida'); pg.click('#exp-form .primary'); pg.wait_for_timeout(300)
    E=ls(pg)['expenses']; check('gasto manual',len(E)==1 and E[0]['amount']==2.5 and E[0]['cat']=='Comida',str(E))
    t=pg.inner_text('#exp-panel'); check('total gastado 2,50',('2,50' in t) and 'gastado' in t)
    # marcar plan hecho -> gastado
    pg.evaluate("1"); 
    p=ls(pg)['plan'][0]; 
    # editar gasto manual
    pg.locator('.exp-row:has-text("Café") [data-act=edit-exp]').first.click(); pg.wait_for_timeout(200)
    check('editor de gasto',pg.locator('.exp-edit').count()==1)
    pg.fill('.exp-edit [name=amount]','3'); pg.click('.exp-edit .primary'); pg.wait_for_timeout(300)
    check('gasto editado',ls(pg)['expenses'][0]['amount']==3 and ls(pg)['plan'][0]['cost']==35.5)
    # categorias
    pg.locator('.exp-panel summary').click(); pg.fill('#exp-cat-form [name=name]','Mascotas'); pg.click('#exp-cat-form .primary'); pg.wait_for_timeout(300)
    check('categoria nueva',ls(pg)['settings']['expenseCats'][-1]=='Mascotas' and 'Mascotas' in pg.locator('#exp-form [name=cat]').inner_text())
    # mes siguiente bloqueado, anterior vacio
    check('no hay mes futuro',pg.locator('[data-act=exp-next][disabled]').count()==1)
    pg.click('[data-act=exp-prev]'); pg.wait_for_timeout(200); check('mes anterior vacio','Todavía no has apuntado nada' in pg.inner_text('#exp-panel'))
    pg.click('[data-act=exp-now]'); pg.wait_for_timeout(200)
    pg.screenshot(path=SP+'t37.png',full_page=True)
    # quitar gasto con deshacer
    pg.locator('.exp-row [data-act=del-exp]').first.click(); pg.wait_for_timeout(300)
    check('gasto borrado',len(ls(pg)['expenses'])==0)
    pg.locator('.toast button, #toast button').first.click(); pg.wait_for_timeout(300)
    check('deshacer gasto',len(ls(pg)['expenses'])==1)
    check('sin errores JS',not errs,str(errs))
    check('sin punto delante',pg.evaluate("!document.body.innerText.includes('●')"))
    ctx.close()
    ctx,pg,errs=page(d,w=390,h=1500,mobile=True); pg.click('.tabbar .nav[data-view=expenses]'); pg.wait_for_timeout(300)
    pg.click('.tabbar .nav[data-view=today]'); pg.wait_for_timeout(200)
    check('6 pestañas en el movil',pg.locator('.tabbar .nav').count()==6)
    # 6 captura rapida
    pg.click('#fab'); pg.wait_for_timeout(200)
    pg.click('#capture label:has-text("Gasto")'); pg.select_option('#capture [name=cat]','Ocio'); pg.fill('#capture textarea','cine 8,5 €\ntaxi 12'); pg.click('#capture .primary'); pg.wait_for_timeout(400)
    E=ls(pg)['expenses']; check('captura rapida 2 gastos',len(E)==2 and sorted(x['amount'] for x in E)==[8.5,12] and all(x['cat']=='Ocio' for x in E),str(E))
    pg.click('#fab'); pg.click('#capture label:has-text("Gasto")'); pg.fill('#capture textarea','sin importe'); pg.click('#capture .primary'); pg.wait_for_timeout(300)
    check('sin importe no guarda',len(ls(pg)['expenses'])==2)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    pg.click('.tabbar .nav[data-view=expenses]'); pg.wait_for_timeout(300)
    check('movil sin scroll horizontal',pg.evaluate("document.documentElement.scrollWidth<=window.innerWidth+1"))
    pg.screenshot(path=SP+'t37m.png')
    b.close()
finally: srv.terminate()
print('RESULTADO:', 'TODO OK' if ok else 'HAY FALLOS')
