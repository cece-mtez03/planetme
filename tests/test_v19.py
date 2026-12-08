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
    print('1) Orden y tarjetas')
    ctx,pg,errs=page(mk())
    order=pg.eval_on_selector_all('#app > section, #app > button','els=>els.map(e=>(e.querySelector(".eyebrow")||e).textContent.trim().slice(0,14))')
    check('orden: agenda, tareas, próximo plan, cielo', order[2]=='AGENDA' and order[3].startswith('Tareas de hoy') and order[4]=='Tu próximo pla' and 'MI CIELO' in order[-1], str(order))
    first=pg.locator('.now-panel .sugg').first
    labs=[x.split('\n')[0] for x in first.locator('.cat-grid').first.locator('.cat-card').all_inner_texts()]
    check('sin tarjeta de tarea', 'TAREA' not in labs and 'Tarea' not in ' '.join(labs), str(labs))
    check('6 a la vista con descanso', len(labs)==6 and 'DESCANSO' in labs, str(labs))
    check('ya no hay «una de cada»', pg.locator('[data-act=plan-add-all]').count()==0)
    # ocultar categoría
    pg.click('#settings-btn'); pg.click('[data-id=prefs]'); pg.wait_for_timeout(100)
    pg.locator('#app .chips .chip', has_text='Bienestar').click(); pg.wait_for_timeout(200)
    pg.click('.back-btn'); pg.click('[data-act=settings-back]'); pg.wait_for_timeout(200)
    check('ocultar categoría la quita', 'BIENESTAR' not in pg.inner_text('.now-panel .sugg') and 'SOFÁ' in pg.inner_text('.now-panel .sugg') and ls(pg)['settings']['hideCats']==['Bienestar'])
    pg.click('#settings-btn'); pg.click('[data-id=prefs]'); pg.wait_for_timeout(100)
    pg.locator('#app .chips .chip', has_text='Bienestar').click(); pg.wait_for_timeout(200)
    check('volver a mostrarla', ls(pg)['settings']['hideCats']==[])
    check('sin errores', not errs, str(errs)); ctx.close()

    print('2) Añadir, editar, tiempo real')
    ctx,pg,errs=page(mk())
    pg.locator('.now-panel .cat-card:has-text("Yoga") .cc-main').first.click(); pg.wait_for_timeout(200)
    check('plan añadido en la agenda', pg.locator('.timeline li.k-plan').count()==1)
    check('tiene asa de arrastre', pg.locator('.timeline li.k-plan .tl-grip').count()==1)
    pg.click('.timeline li.k-plan [data-act=edit-plan]'); pg.wait_for_timeout(150)
    check('se abre el editor', pg.locator('.plan-form').count()==1)
    pg.fill('.plan-form [name=start]','12:00'); pg.fill('.plan-form [name=end]','12:45')
    pg.click('.plan-form .primary'); pg.wait_for_timeout(200)
    p0=ls(pg)['plan'][0]
    check('guarda hora de inicio y fin', p0['start']=='12:00' and p0['end']=='12:45', str(p0))
    check('la agenda no muestra minutos reales/previstos', 'reales' not in pg.inner_text('.timeline') and 'previstos' not in pg.inner_text('.timeline'))
    pg.check('.timeline li.k-plan input[data-plan]'); pg.wait_for_timeout(200)
    check('al marcar hecho se abre el editor de horas', pg.locator('.plan-form').count()==1 and pg.input_value('.plan-form [name=end]')=='12:45')
    check('el Tracker recibe 45 min', [l['minutes'] for l in ls(pg)['log']]==[45], str(ls(pg)['log']))
    pg.fill('.plan-form [name=end]','12:25'); pg.click('.plan-form .primary'); pg.wait_for_timeout(200)
    check('cambiar la hora de fin actualiza el log', [l['minutes'] for l in ls(pg)['log']]==[25] and len(ls(pg)['log'])==1)
    check('hecho no sale tachado', pg.evaluate("getComputedStyle(document.querySelector('.timeline .tl-name')).textDecorationLine")=='none')
    check('las estrellas siguen por sesión (1 sesión)', len(ls(pg)['log'])==1)
    check('sin errores', not errs, str(errs)); ctx.close()

    print('3) Solapes')
    ctx,pg,errs=page(mk(routines=[{"id":"r1","name":"Clase","days":[5],"start":"13:00","end":"14:00","work":False}]))
    pg.locator('.now-panel .cat-card:has-text("Yoga") .cc-main').first.click(); pg.wait_for_timeout(200)
    msgs=[]; pg.on('dialog',lambda d:msgs.append(d.message))
    pg.click('.timeline li.k-plan [data-act=edit-plan]'); pg.fill('.plan-form [name=start]','12:50'); pg.fill('.plan-form [name=end]','13:20'); pg.click('.plan-form .primary'); pg.wait_for_timeout(200)
    check('rechaza solaparse con la clase', msgs and 'Clase' in msgs[0] and ls(pg)['plan'][0]['start']!='12:50', str(msgs))
    check('sin errores', not errs, str(errs)); ctx.close()

    print('4) Arrastrar')
    ctx,pg,errs=page(mk(routines=[{"id":"r1","name":"Clase","days":[5],"start":"13:00","end":"14:00","work":False}]))
    pg.locator('.now-panel .cat-card:has-text("Yoga") .cc-main').first.click(); pg.wait_for_timeout(200)
    st0=ls(pg)['plan'][0]['start']
    pg.evaluate('window.scrollTo(0,0)'); g=pg.locator('.timeline li.k-plan .tl-grip').bounding_box()
    tgt=pg.locator('.timeline li.tl[data-k=routine]').bounding_box()
    pg.mouse.move(g['x']+5,g['y']+5); pg.mouse.down()
    pg.mouse.move(g['x']+5,(g['y']+tgt['y'])/2,steps=5)
    print('DBG2', pg.evaluate("[document.querySelector('li.dragging')&&1, document.querySelector('li.k-plan').style.transform]")); pg.mouse.move(g['x']+60,tgt['y']+tgt['height']-4,steps=8)
    check('se ve el indicador de destino', pg.locator('.tl.drop-down').count()==1)
    pg.mouse.up(); pg.wait_for_timeout(250)
    p0=ls(pg)['plan'][0]
    check('se recoloca justo después de la clase', p0['start']=='14:00' and p0['end']=='14:20', str(p0))
    # arrastrar encima de la clase por arriba: acaba justo antes
    pg.evaluate('window.scrollTo(0,0)'); g=pg.locator('.timeline li.k-plan .tl-grip').bounding_box(); tgt=pg.locator('.timeline li.tl[data-k=routine]').bounding_box()
    pg.mouse.move(g['x']+5,g['y']+5); pg.mouse.down(); pg.mouse.move(g['x']+5,g['y']-20,steps=4); pg.mouse.move(g['x']+60,tgt['y']+3,steps=8); pg.mouse.up(); pg.wait_for_timeout(250)
    p0=ls(pg)['plan'][0]
    check('arrastrar por encima lo coloca antes (12:40)', p0['start']=='12:40' and p0['end']=='13:00', str(p0))
    # destino imposible: hueco no cabe -> se queda
    check('sin errores', not errs, str(errs)); ctx.close()

    print('5) Hueco con ＋')
    ctx,pg,errs=page(mk())
    check('el hueco libre tiene ＋', pg.locator('.timeline .tl-plus').count()>=1)
    pg.click('.timeline .tl-plus'); pg.wait_for_timeout(600)
    check('sin errores', not errs, str(errs)); ctx.close()

    print('6) Modo oscuro')
    ctx,pg,errs=page(mk())
    check('modo claro de día', pg.evaluate("document.documentElement.dataset.phase")=='manana' and pg.get_attribute('#mode-toggle','aria-checked')=='false')
    pg.click('#mode-toggle'); pg.wait_for_timeout(200)
    check('se activa el oscuro', pg.evaluate("document.documentElement.dataset.phase")=='noche' and ls(pg)['settings']['mode']=='dark' and pg.get_attribute('#mode-toggle','aria-checked')=='true')
    pg.screenshot(path=SP+'shots/v19-oscuro.png',full_page=True)
    pg.click('#mode-toggle'); pg.wait_for_timeout(200)
    check('vuelve al claro', pg.evaluate("document.documentElement.dataset.phase")=='manana' and ls(pg)['settings']['mode']=='light')
    ctx.close()
    ctx,pg,errs=page(mk(),iso="2026-11-27T23:30:00+01:00")
    check('de noche empieza oscuro', pg.evaluate("document.documentElement.dataset.phase")=='noche')
    pg.click('#mode-toggle'); pg.wait_for_timeout(200)
    check('de noche se puede forzar claro', pg.evaluate("document.documentElement.dataset.phase")!='noche')
    ctx.close()
    ctx,pg,errs=page(mk(),w=390,h=800,mobile=True)
    pg.screenshot(path=SP+'shots/v19-movil.png',full_page=True)
    pg.locator('.now-panel .cat-card:has-text("Yoga") .cc-main').first.click(); pg.wait_for_timeout(200)
    pg.click('.timeline li.k-plan [data-act=edit-plan]'); pg.wait_for_timeout(200)
    pg.screenshot(path=SP+'shots/v19-movil-edit.png',full_page=True)
    check('sin errores móvil', not errs, str(errs)); ctx.close()
    ctx,pg,errs=page(mk())
    pg.locator('.now-panel .cat-card:has-text("Yoga") .cc-main').first.click(); pg.wait_for_timeout(200)
    pg.screenshot(path=SP+'shots/v19-dia.png',full_page=True); ctx.close()
    b.close()
finally:
    srv.terminate()
print('RESULTADO:', 'TODO OK' if ok else 'HAY FALLOS')
