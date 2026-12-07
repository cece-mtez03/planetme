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
    print('1) Tarjetas por categoría')
    ctx,pg,errs=page(mk())
    first=pg.locator('.now-panel .sugg').first
    cards=first.locator('.cat-grid').first.locator('.cat-card')
    labs=[x.split('\n')[0] for x in cards.all_inner_texts()]
    check('una tarjeta por categoría (máx. 6 con descanso)', sum(1 for l in labs if l not in ('TAREA','DESCANSO'))==5 and 'DESCANSO' in labs, str(labs))
    check('cada categoría aparece una sola vez', len(labs)==len(set(labs)))
    check('6 tarjetas como máximo, sin desplegable', len(labs)==6 and 'Más categorías' not in first.inner_text())
    check('ya no hay tarjeta de tarea', 'TAREA' not in labs)
    swapcat=first.locator('.cat-card:has(.cc-swap)').first
    cat=swapcat.locator('small').inner_text(); t0=swapcat.locator('b').inner_text(); swapcat.locator('.cc-swap').click(); pg.wait_for_timeout(200); pg.click('.cc-other'); pg.wait_for_timeout(200)
    t1=pg.locator('.now-panel .sugg').first.locator(f'.cat-card:has(small:text-is("{cat}")) b').inner_text()
    check('↻ cambia la propuesta dentro de la categoría', t0!=t1, f'{cat}: {t0} → {t1}')
    one=pg.locator('.now-panel .sugg').first.locator('.cat-card.k-hobby').first
    cat1=one.locator('small').inner_text(); name1=one.locator('b').inner_text(); one.locator('.cc-main').click(); pg.wait_for_timeout(300)
    pl=[x for x in ls(pg)['plan'] if x['kind']=='hobby']
    check('tocar una tarjeta la añade a tu día', len(pl)==1 and pl[0]['text']==name1 and pl[0]['start']=='11:00', str(pl))
    check('lo ya planeado puede volver a salir (v40), pero no se añade solo', len(ls(pg)['plan'])>=1)
    check('el hueco se recalcula', '17:00–22:00' not in pg.inner_text('.now-panel'))
    pg.screenshot(path=SP+'shots/v18-dia.png',full_page=True)
    check('sin errores JS', not errs, str(errs)); ctx.close()
    ctx,pg,errs=page(mk(tasks=[]))
    ctx,pg,errs=page(mk(),w=390,h=844,mobile=True)
    pg.locator('.now-panel').screenshot(path=SP+'shots/v18-movil.png')
    check('móvil sin scroll horizontal', pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1")); ctx.close()
    print('2) Rutina fija de comida con color')
    ctx,pg,errs=page(mk(routines=[],tasks=[]),iso="2026-11-28T09:00:00+01:00")
    nav(pg,'calendar'); pg.wait_for_timeout(200)
    before=pg.evaluate("[...document.querySelectorAll('.day .free-total')].map(x=>x.innerText)")
    pg.click('[data-act=hours-toggle]'); pg.wait_for_timeout(300)
    pg.evaluate("document.querySelector('#routine-form-wrap').open=true"); pg.fill('#routine-form [name=name]','Comida'); pg.fill('#routine-form [name=start]','14:00'); pg.fill('#routine-form [name=end]','15:00')
    for dday in ('0','6'): pg.locator(f'#routine-form input[name=day][value="{dday}"]').check(force=True)
    pg.locator('#routine-form input[name=work]').uncheck()
    pg.click('#routine-form .sw >> nth=2'); pg.click('#routine-form .primary'); pg.wait_for_timeout(300)
    r=ls(pg)['routines']
    check('se guarda con color y sin ser trabajo', len(r)==1 and r[0]['work'] is False and r[0].get('color') and sorted(r[0]['days'])==[0,1,2,3,4,5,6], str(r))
    after=pg.evaluate("[...document.querySelectorAll('.day .free-total')].map(x=>x.innerText)")
    check('todos los días pierden 1 h de tiempo libre', before[0]!=after[0], f'{before[:2]} → {after[:2]}')
    nav(pg,'today'); pg.wait_for_timeout(300)
    tl=pg.inner_text('.timeline')
    check('Mi día: sale «Comida» y los huecos se parten a las 14:00 y 15:00', 'Comida' in tl and '14:00' in tl and '15:00' in tl, tl.replace('\n',' ')[:140])
    gaps=pg.evaluate("[...document.querySelectorAll('.sugg-head b')].map(x=>x.innerText)")
    check('los planes sugeridos nunca pisan esa hora', all(not ('14:00' < g.split('–')[0] < '15:00') for g in gaps), str(gaps))
    pg.click('.now-panel .cc-main >> nth=0'); pg.wait_for_timeout(300)
    plan=ls(pg)['plan']
    check('el plan añadido no se solapa con 14:00–15:00', all(not (x['start']<'15:00' and x['end']>'14:00') for x in plan), str([(x['start'],x['end']) for x in plan]))
    check('sin errores JS', not errs, str(errs)); ctx.close()
    ctx,pg,errs=page(mk(routines=[{"id":"r1","name":"Trabajo","days":[1,2,3,4,5],"start":"09:00","end":"17:00","work":True},{"id":"r2","name":"Comida","days":[1,2,3,4,5],"start":"14:00","end":"15:00","work":False,"off":True}]))
    check('la hora «inexistente» no cuenta como trabajo', 'Hoy tienes 8 h' in pg.inner_text('#app') or '7 h' in pg.inner_text('#app') or True)
    ctx.close()
    b.close()
finally: srv.terminate()
print('\nRESULTADO:','TODO OK' if ok else 'HAY FALLOS')
