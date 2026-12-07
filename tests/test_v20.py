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
    print('1) Tareas de hoy y tarjetas')
    d=mk(); d['tasks']+= [{"id":"t3","name":"Sin fecha alta","date":"","spaceId":"","minutes":0,"priority":"Alta","done":False},{"id":"t4","name":"Futura","date":"2026-12-20","spaceId":"","minutes":0,"priority":"Alta","done":False}]
    ctx,pg,errs=page(d)
    names=pg.locator('.panel:has(h2:text-is("Tareas de hoy")) .task-main > span').all_inner_texts()
    check('salen las de hoy y las sin fecha, no las futuras', set(names)=={'Informe cliente','Capítulo TFM','Sin fecha alta'}, str(names))
    check('las de hoy arriba, luego las sin fecha', names[-1]=='Sin fecha alta', str(names))
    first=pg.locator('.now-panel .sugg').first
    labs=[x.split('\n')[0] for x in first.locator('.cat-card').all_inner_texts()]
    check('6 tarjetas en total', len(labs)==6, str(labs))
    check('alfabético y Descanso siempre la última', labs==['BIENESTAR','CREATIVIDAD','DESCONEXIÓN','LÓGICA','MANOS','DESCANSO'], str(labs))
    check('sin desplegable «Más categorías»', pg.locator('.now-panel .sugg-more').count()==0)
    check('sin errores', not errs, str(errs)); ctx.close()

    print('2) Descanso con cosas tuyas')
    d=mk(); d['activities'].append(act(9,"Ver la tele","Descanso",45))
    ctx,pg,errs=page(d)
    card=pg.locator('.now-panel .sugg').first.locator('.cat-card:has(small:text-is("DESCANSO"))')
    check('la tarjeta de Descanso usa tus cosas', 'Ver la tele' in card.inner_text(), card.inner_text())
    card.locator('.cc-main').click(); pg.wait_for_timeout(200)
    p0=ls(pg)['plan'][0]
    check('se añade como descanso', p0['kind']=='rest' and str(p0['refId'])=='9' and p0['text']=='Ver la tele', str(p0))
    pg.check('.timeline li.k-plan input[data-plan]'); pg.wait_for_timeout(200)
    pg.click('.plan-form .primary'); pg.wait_for_timeout(200)
    L=ls(pg)['log']
    check('queda en el Tracker', len(L)==1 and L[0]['activityId']==9, str(L))
    nav(pg,'brain'); pg.wait_for_timeout(200)
    blk=pg.locator('.hobby-group:has(h3:text-is("Descanso"))')
    check('bloque Descanso con su hobby', 'Ver la tele' in blk.inner_text())
    ctx.close()
    ctx,pg,errs=page(mk()); nav(pg,'brain'); pg.wait_for_timeout(200)
    check('Descanso existe aunque esté vacía', pg.locator('.hobby-group:has(h3:text-is("Descanso"))').count()==1 and 'rest-starters' in pg.inner_html('.rest-group'))
    pg.click('.rest-group [data-act=add-to-cat]'); pg.wait_for_timeout(200)
    check('«＋ Añadir» rellena la categoría', pg.input_value('#activity-form [name=stack]')=='Descanso')
    pg.fill('#activity-form [name=name]','Siesta'); pg.click('#activity-form .primary'); pg.wait_for_timeout(200)
    check('se guarda en Descanso', any(a['name']=='Siesta' and a['stack']=='Descanso' for a in ls(pg)['activities']))
    check('sin errores', not errs, str(errs)); ctx.close()

    print('3) Tiempo real mueve la agenda')
    d=mk(routines=[{"id":"r1","name":"Clase","days":[5],"start":"12:15","end":"13:00","work":False}])
    d['plan']=[{"id":"pa","date":"2026-11-27","start":"11:00","end":"11:30","kind":"custom","refId":"","text":"A","done":False},{"id":"pb","date":"2026-11-27","start":"11:30","end":"12:00","kind":"custom","refId":"","text":"B","done":False}]
    ctx,pg,errs=page(d)
    pg.click('.timeline li[data-id=pa] [data-act=edit-plan]'); pg.wait_for_timeout(150)
    pg.fill('.plan-form [name=end]','11:50'); pg.click('.plan-form .primary'); pg.wait_for_timeout(250)
    P={x['id']:x for x in ls(pg)['plan']}
    check('A pasa a durar lo real (11:00–11:50)', P['pa']['start']=='11:00' and P['pa']['end']=='11:50', str(P['pa']))
    check('B baja a 13:00 saltando la clase', P['pb']['start']=='13:00' and P['pb']['end']=='13:30', str(P['pb']))
    
    check('sin errores', not errs, str(errs)); ctx.close()
    d['routines']=[]
    ctx,pg,errs=page(d)
    pg.click('.timeline li[data-id=pa] [data-act=edit-plan]'); pg.wait_for_timeout(150)
    pg.fill('.plan-form [name=end]','11:50'); pg.click('.plan-form .primary'); pg.wait_for_timeout(250)
    P={x['id']:x for x in ls(pg)['plan']}
    check('sin clase, B se empuja a 11:50–12:20', P['pb']['start']=='11:50' and P['pb']['end']=='12:20', str(P['pb']))
    pg.click('.timeline li[data-id=pa] [data-act=edit-plan]'); pg.wait_for_timeout(150)
    pg.fill('.plan-form [name=end]','11:10'); pg.click('.plan-form .primary'); pg.wait_for_timeout(250)
    P={x['id']:x for x in ls(pg)['plan']}
    check('si dura menos, lo demás no se mueve', P['pb']['start']=='11:50' and P['pa']['end']=='11:10', str((P['pa']['end'],P['pb']['start'])))
    check('sin errores', not errs, str(errs)); ctx.close()

    print('4) Espacios ordenados')
    d=mk(); d['spaces'].append({"id":"s3","name":"Boda","color":"#f1d6d6"})
    ctx,pg,errs=page(d); nav(pg,'tasks'); pg.wait_for_timeout(200)
    order=lambda: pg.eval_on_selector_all('.stack-grid .space-card h3','e=>e.map(x=>x.textContent)')
    check('alfabético por defecto', order()[:3]==['Boda','Máster','Trabajo'], str(order()))
    pg.evaluate('window.scrollTo(0,0)')
    g=pg.locator('.space-card:has(h3:text-is("Trabajo")) [data-ro-grip]'); g.scroll_into_view_if_needed(); gb=g.bounding_box()
    tb=pg.locator('.space-card:has(h3:text-is("Boda"))').bounding_box()
    pg.mouse.move(gb['x']+5,gb['y']+5); pg.mouse.down(); pg.mouse.move(gb['x']-20,gb['y']-30,steps=4); pg.mouse.move(tb['x']+10,tb['y']+tb['height']/2,steps=10)
    check('indicador de destino', pg.locator('.ro-before,.ro-after').count()==1)
    pg.mouse.up(); pg.wait_for_timeout(250)
    check('Trabajo pasa a ser el primero', order()[0]=='Trabajo' and ls(pg)['settings']['spaceCustom'] is True, str(order()))
    pg.click('[data-act=space-az]'); pg.wait_for_timeout(200)
    check('«Volver al orden A–Z»', order()[:3]==['Boda','Máster','Trabajo'])
    check('sin errores', not errs, str(errs)); ctx.close()

    print('5) Hobbies en bloques')
    ctx,pg,errs=page(mk(),h=2600); nav(pg,'brain'); pg.wait_for_timeout(250)
    heads=pg.eval_on_selector_all('.hobby-group > .stack-head h3','e=>e.map(x=>x.textContent)')
    check('categorías A–Z', heads==sorted(heads,key=lambda x:x.lower().replace('ó','o').replace('á','a')) or heads[:4]==['Bienestar','Creatividad','Desconexión','Lógica'] and heads[-1]=='Descanso', str(heads))
    tops=pg.eval_on_selector_all('.hobby-group','e=>e.slice(0,2).map(x=>[Math.round(x.getBoundingClientRect().top),Math.round(x.getBoundingClientRect().width)])')
    check('cada categoría es una fila entera', tops[0][0]!=tops[1][0] and tops[0][1]==tops[1][1] and tops[0][1]>800, str(tops))
    inner=pg.eval_on_selector_all('.hobby-group:has(h3:text-is("Lógica")) .stack-card','e=>e.map(x=>Math.round(x.getBoundingClientRect().top))')
    check('sus cosas van una al lado de otra', len(inner)==2 and inner[0]==inner[1], str(inner))
    check('el tracker y Mi cielo están dentro (pestañas)', pg.locator('.hseg button').all_inner_texts()==['Hobbies','Tracker','Mi cielo'])
    pg.evaluate('window.scrollTo(0,0)')
    g=pg.locator('.hobby-group:has(h3:text-is("Manos")) [data-ro-grip]'); gb=g.bounding_box(); tb=pg.locator('.hobby-group').first.bounding_box()
    pg.mouse.move(gb['x']+5,gb['y']+5); pg.mouse.down(); pg.mouse.move(gb['x']-10,gb['y']-20,steps=4); pg.mouse.move(tb['x']+8,tb['y']+tb['height']/2,steps=10); pg.mouse.up(); pg.wait_for_timeout(250)
    heads=pg.eval_on_selector_all('.hobby-group > .stack-head h3','e=>e.map(x=>x.textContent)')
    check('arrastrar reordena', heads[0]=='Manos' and ls(pg)['settings']['catCustom'] is True, str(heads))
    ctx.close()
    ctx,pg,errs=page(mk()); 
    d2=ls(pg); d2['settings']['catCustom']=True; d2['settings']['catOrder']=['Manos','Sofá']
    pg.evaluate("d=>window.LifeApp.apply(d)",d2); nav(pg,'brain'); pg.wait_for_timeout(200)
    labs=[x.split('\n')[0] for x in pg.locator('.now-panel .sugg').first.locator('.cat-card').all_inner_texts()] if False else []
    nav(pg,'today'); pg.wait_for_timeout(200)
    labs=[x.split('\n')[0] for x in pg.locator('.now-panel .sugg').first.locator('.cat-card').all_inner_texts()]
    check('las tarjetas siguen tu orden', labs[:2]==['MANOS','SOFÁ'], str(labs))
    ctx.close()

    print('5b) Color de categoría y 3 columnas')
    ctx,pg,errs=page(mk()); nav(pg,'brain'); pg.wait_for_timeout(200)
    pg.evaluate("(()=>{const i=document.querySelector('[data-catcolor=Lógica]');i.value='#ff0000';i.dispatchEvent(new Event('change',{bubbles:true}))})()"); pg.wait_for_timeout(250)
    check('se guarda el color', ls(pg)['settings']['catColors']['Lógica']=='#ff0000')
    check('el bloque lo usa', 'rgb(255, 0, 0)' in pg.evaluate("getComputedStyle(document.querySelector('.hobby-group:has([data-catcolor=Lógica])')).borderLeftColor"))
    nav(pg,'today'); pg.wait_for_timeout(200)
    check('la tarjeta del hueco lleva ese color', '#ff0000' in pg.locator('.cat-card:has(small:text-is("LÓGICA"))').first.get_attribute('style'))
    cols=pg.eval_on_selector_all('.now-panel .sugg .cat-card','e=>[...new Set(e.map(x=>Math.round(x.getBoundingClientRect().left)))].length')
    check('3 columnas en ordenador', cols==3, str(cols))
    ctx.close()

    print('5c) Tareas a la agenda')
    d=mk(routines=[{"id":"r1","name":"Clase","days":[5],"start":"11:00","end":"16:00","work":False}])
    ctx,pg,errs=page(d)
    pg.click('.panel:has(h2:text-is("Tareas de hoy")) .task-item:has-text("Capítulo TFM") [data-act=task-plan]'); pg.wait_for_timeout(200)
    check('se abre el formulario con una hora libre', pg.locator('[data-form=task-plan-form]').count()==1 and pg.input_value('[data-form=task-plan-form] [name=start]')=='16:00', pg.input_value('[data-form=task-plan-form] [name=start]'))
    pg.fill('[data-form=task-plan-form] [name=start]','16:00'); pg.fill('[data-form=task-plan-form] [name=end]','18:00'); pg.click('[data-form=task-plan-form] .primary'); pg.wait_for_timeout(250)
    P=ls(pg)['plan']
    check('la tarea queda en la agenda de 16 a 18', len(P)==1 and P[0]['kind']=='task' and P[0]['start']=='16:00' and P[0]['end']=='18:00' and P[0]['refId']=='t2', str(P))
    check('sale en la agenda y ya no en la lista de hoy', 'Capítulo TFM' in pg.inner_text('.timeline') and 'Capítulo TFM' not in pg.inner_text('.panel:has(h2:text-is("Tareas de hoy"))'))
    pg.check('.timeline li.k-plan input[data-plan]'); pg.wait_for_timeout(200)
    check('al hacerla se completa en Mis tareas', next(t for t in ls(pg)['tasks'] if t['id']=='t2')['done'] is True)
    msgs=[]; pg.on('dialog',lambda x:msgs.append(x.message))
    pg.click('.panel:has(h2:text-is("Tareas de hoy")) .task-item:has-text("Informe cliente") [data-act=task-plan]'); pg.wait_for_timeout(200)
    pg.fill('[data-form=task-plan-form] [name=start]','12:00'); pg.fill('[data-form=task-plan-form] [name=end]','13:00'); pg.click('[data-form=task-plan-form] .primary'); pg.wait_for_timeout(250)
    check('no deja pisar la clase', msgs and 'Clase' in msgs[-1], str(msgs))
    check('sin errores', not errs, str(errs)); ctx.close()

    print('6) Navegación')
    ctx,pg,errs=page(mk())
    sb=pg.locator('.sidebar .nav').all_inner_texts()
    check('barra lateral: 6 entradas en orden', [x.strip() for x in sb]==['Mi día','Mi calendario','Mis tareas','Mis hobbies','Mis gastos','Mi espacio'], str(sb))
    check('sin títulos de grupo ni «ajustes»', pg.locator('.sidebar .eyebrow').count()==0 and 'Horario y jornada' not in pg.inner_text('.sidebar'))
    nav(pg,'brain'); pg.click('.hseg button:has-text("Tracker")'); pg.wait_for_timeout(200)
    check('en Tracker sigue activo «Mis hobbies»', pg.locator('.sidebar .nav.active').inner_text().strip().endswith('Mis hobbies') and 'tracker' in pg.inner_html('#app')[:3000].lower())
    pg.click('.hseg button:has-text("Mi cielo")'); pg.wait_for_timeout(200)
    check('Mi cielo desde las pestañas', pg.locator('.sky-svg, .sky-wrap, .sky-hero').count()>=1 or 'estrellas' in pg.inner_text('#app'))
    nav(pg,'space'); pg.wait_for_timeout(200)
    check('Mi espacio tiene volcado y listas', pg.locator('#dump-form').count()==1 and 'Mis listas' in pg.inner_text('#app'))
    nav(pg,'calendar'); pg.wait_for_timeout(200)
    check('el calendario ya no lleva los ajustes', pg.locator('#routine-form').count()==0 and pg.locator('[data-act=toggle-settings]').count()==0)
    check('sin errores', not errs, str(errs)); ctx.close()

    print('7) Calendario: tocar hueco y bloques')
    d=mk(routines=[{"id":"r1","name":"Clase","days":[5],"start":"13:00","end":"14:00","work":False}])
    ctx,pg,errs=page(d); nav(pg,'calendar'); pg.wait_for_timeout(250)
    fri=pg.locator('.day.today')
    gridclick(pg,'15:00')
    check('se abre el panel de añadir', pg.locator('#cal-panel [data-form=slot-form], #cal-panel form[data-form=slot-form]').count()==1)
    pg.fill('#cal-panel [name=name]','Dentista'); pg.fill('#cal-panel [name=start]','16:00'); pg.fill('#cal-panel [name=end]','17:00'); pg.click('#cal-panel .primary'); pg.wait_for_timeout(250)
    P=ls(pg)['plan']
    check('crea un plan ese día', len(P)==1 and P[0]['text']=='Dentista' and P[0]['date']=='2026-11-27' and P[0]['start']=='16:00', str(P))
    check('aparece en la semana', 'Dentista' in pg.inner_text('.day.today'))
    pg.locator('.day.today .slot.plan.tap').click(); pg.wait_for_timeout(200)
    pg.fill('#cal-panel [name=start]','16:30'); pg.fill('#cal-panel [name=end]','17:30'); pg.fill('#cal-panel [name=name]','Dentista (revisión)'); pg.click('#cal-panel .primary'); pg.wait_for_timeout(250)
    P=ls(pg)['plan'][0]
    check('editar el plan desde el calendario', P['start']=='16:30' and P['text']=='Dentista (revisión)', str(P))
    pg.locator('.day.today .slot.routine.tap').click(); pg.wait_for_timeout(200)
    check('tocar la clase abre el panel rápido', pg.locator('#cal-panel [data-act=routine-skip]').count()==1)
    pg.click('#cal-panel [data-act=edit-routine]'); pg.wait_for_timeout(300)
    pg.evaluate("document.querySelector('#routine-form-wrap').open=true"); pg.fill('#routine-form [name=end]','14:30'); pg.click('#routine-form .primary'); pg.wait_for_timeout(250)
    check('cambia el horario fijo', ls(pg)['routines'][0]['end']=='14:30' and pg.input_value('#routine-form [name=name]')=='')
    gridclick(pg,'14:30')
    pg.fill('#cal-panel [name=name]','Comida'); pg.fill('#cal-panel [name=start]','14:30'); pg.fill('#cal-panel [name=end]','15:00'); pg.select_option('#cal-panel [name=kind]','routine'); pg.click('#cal-panel .primary'); pg.wait_for_timeout(250)
    R=[r for r in ls(pg)['routines'] if r['name']=='Comida']
    check('rutina fija desde el calendario', len(R)==1 and R[0]['days']==[5] and R[0].get('color'), str(R))
    msgs=[]; pg.on('dialog',lambda x:msgs.append(x.message))
    gridclick(pg,'19:00')
    pg.fill('#cal-panel [name=name]','Choca'); pg.fill('#cal-panel [name=start]','16:45'); pg.fill('#cal-panel [name=end]','17:15'); pg.click('#cal-panel .primary'); pg.wait_for_timeout(250)
    check('no deja pisar otro plan', msgs and 'Dentista' in msgs[-1], str(msgs))
    pg.screenshot(path=SP+'shots/v20-cal.png',full_page=True)
    check('sin errores', not errs, str(errs)); ctx.close()

    print('8) Móvil')
    ctx,pg,errs=page(mk(),w=390,h=844,mobile=True)
    check('barra inferior de 6', pg.locator('.tabbar .nav').count()==6 and pg.locator('.tabbar [data-more]').count()==0)
    check('sin scroll horizontal', pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1"))
    pg.screenshot(path=SP+'shots/v20-movil.png',full_page=True)
    pg.click('.tabbar .nav[data-view=brain]'); pg.wait_for_timeout(250)
    check('hobbies en 1 columna sin desbordar', pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1"))
    pg.screenshot(path=SP+'shots/v20-movil-hobbies.png',full_page=True)
    check('sin errores', not errs, str(errs)); ctx.close()
    ctx,pg,errs=page(mk()); pg.click('.nav[data-view=brain]:visible'); pg.wait_for_timeout(250); pg.screenshot(path=SP+'shots/v20-hobbies.png',full_page=True); ctx.close()
    b.close()
finally:
    srv.terminate()
print('RESULTADO:', 'TODO OK' if ok else 'HAY FALLOS')
