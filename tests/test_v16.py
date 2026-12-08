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
    T=lambda i,n,d,s,pr,done=False: {"id":i,"name":n,"date":d,"spaceId":s,"minutes":30,"priority":pr,"done":done,**({"doneAt":"2026-11-26"} if done else {})}
    return {"spaces":[{"id":"s1","name":"Trabajo","color":"#d9e8d3"}],"routines":[],
     "tasks":[T("a","Atrasada uno","2026-11-20","s1","Alta"),T("b","De hoy","2026-11-27","s1","Media"),T("c","De mañana","2026-11-28","","Baja"),T("d","La semana próxima","2026-12-02","","Media"),T("e","Más adelante","2026-12-30","","Baja"),T("f","Sin fecha","","","Media"),T("g","Ya hecha","2026-11-26","","Media",True)],
     "activities":[{"id":1,"name":"Murdoku","stack":"Sofá","minutes":20,"energy":"Baja","tags":"","goal":0},{"id":2,"name":"Leer","stack":"Desconexión","minutes":30,"energy":"Baja","tags":"","goal":3}],
     "settings":{"dayStart":"08:00","dayEnd":"22:00","workLimit":6},"meta":{"updatedAt":1}}
srv=subprocess.Popen(['python3',SP+'server.py',SITE]); time.sleep(1)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    def page(data,w=1280,h=900,mobile=False,iso="2026-11-27T11:00:00+01:00"):
        kw=dict(viewport={'width':w,'height':h},service_workers='block',timezone_id='Europe/Madrid',locale='es-ES')
        if mobile: kw.update(is_mobile=True,device_scale_factor=2)
        ctx=b.new_context(**kw); ctx.clock.set_fixed_time(iso)
        if data is not None: ctx.add_init_script("if(!sessionStorage.getItem('s')){localStorage.setItem('lifeos-v1',%s);sessionStorage.setItem('s','1')}"%json.dumps(json.dumps(data)))
        pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('dialog',lambda d:d.accept())
        pg.goto(BASE+'/index.html'); pg.wait_for_timeout(500); return ctx,pg,errs
    ls=lambda pg: pg.evaluate("JSON.parse(JSON.stringify(window.LifeApp.get()))")
    nav=lambda pg,v: pg.click(f'.nav[data-view={v}]:not([data-settings]):visible')
    print('1) Celebración al completar')
    ctx,pg,errs=page(mk())
    pg.click('.timeline input[data-plan]') if pg.locator('.timeline input[data-plan]').count() else None
    nav(pg,'tasks'); pg.wait_for_timeout(200)
    pg.locator('input[data-task]:not(:checked)').first.click(); pg.wait_for_timeout(150)
    check('salen chispas', pg.locator('.spark').count()>=8, str(pg.locator('.spark').count()))
    check('mensaje amable', pg.locator('#toast.show').count()==1 and len(pg.inner_text('#toast'))>5, pg.inner_text('#toast') if pg.locator('#toast').count() else '')
    pg.wait_for_timeout(1000)
    check('las chispas desaparecen', pg.locator('.spark').count()==0)
    check('sin errores JS', not errs, str(errs)); ctx.close()
    ctx=b.new_context(viewport={'width':1280,'height':900},service_workers='block',reduced_motion='reduce',locale='es-ES'); pg=ctx.new_page()
    pg.add_init_script("localStorage.setItem('lifeos-v1',%s)"%json.dumps(json.dumps(mk()))); pg.goto(BASE+'/index.html'); pg.wait_for_timeout(400)
    nav(pg,'tasks'); pg.locator('input[data-task]:not(:checked)').first.click(); pg.wait_for_timeout(150)
    check('con «reducir movimiento» no hay chispas pero sí mensaje', pg.locator('.spark').count()==0 and pg.locator('#toast.show').count()==1); ctx.close()
    print('2) Tareas por día')
    ctx,pg,errs=page(mk())
    nav(pg,'tasks')
    check('selector Por espacio / Por día', pg.locator('.seg button').count()==2 and 'Nueva categoría' in pg.inner_text('#app'))
    pg.click('.seg [data-id=days]'); pg.wait_for_timeout(200)
    t=pg.inner_text('#app'); heads=pg.locator('.day-group h2').all_inner_texts()
    check('grupos en orden: Atrasadas, Hoy, Mañana, Esta semana, Más adelante, Sin fecha', heads==['Atrasadas','Hoy','Mañana','Esta semana','Más adelante','Sin fecha'], str(heads))
    check('cada tarea en su grupo', pg.locator('.day-group:has(h2:text-is("Atrasadas")) :text("Atrasada uno")').count()>=1 and pg.locator('.day-group:has(h2:text-is("Esta semana")) :text("La semana próxima")').count()>=1)
    check('hechas recientemente plegadas', 'Completadas (1)' in t)
    pg.fill('form[data-form=task-form] [name=name]','Comprar pan'); pg.evaluate("document.querySelectorAll('details.more-opts').forEach(d=>d.open=true)"); pg.select_option('form[data-form=task-form] [name=space]','s1'); pg.click('form[data-form=task-form] .primary'); pg.wait_for_timeout(250)
    d=ls(pg); nt=[x for x in d['tasks'] if x['name']=='Comprar pan']
    check('crear tarea desde Por día', nt and nt[0]['spaceId']=='s1' and nt[0]['date']=='')
    check('la vista Por día se mantiene', pg.locator('.seg button.on').inner_text()=='Por día' and 'Comprar pan' in pg.inner_text('.day-group:has(h2:text-is("Sin fecha"))'))
    pg.locator('.day-group:has(:text("De mañana")) [data-act=task-menu]').first.click(); pg.locator('.day-group:has(:text("De mañana")) [data-act=edit-task]').click(); pg.wait_for_timeout(200)
    check('se puede editar', pg.locator('.task-edit').count()==1)
    pg.click('[data-act=cancel-task-edit]')
    pg.click('.seg [data-id=spaces]'); pg.wait_for_timeout(200)
    check('volver a Por espacio', 'Nueva categoría' in pg.inner_text('#app'))
    pg.click('.seg [data-id=days]'); pg.screenshot(path=SP+'shots/v16-dias.png',full_page=True)
    check('sin errores JS', not errs, str(errs)); ctx.close()
    print('3) Inicio guiado')
    ctx,pg,errs=page(None)
    t=pg.inner_text('#app')
    check('usuario nuevo ve la bienvenida', 'Qué alegría tenerte por aquí' in t and 'paso 1 de 6' in t.lower())
    pg.screenshot(path=SP+'shots/v16-bienvenida1.png',full_page=True)
    NEXT='form[data-form=onb-form] .primary'
    pg.locator('input[name=profile][value=ambos]').check(force=True); pg.click(NEXT); pg.wait_for_timeout(250)
    check('paso 2 con dos filas (trabajo y clases)', 'paso 2 de 6' in pg.inner_text('#app').lower() and pg.locator('.onb-row').count()==2)
    pg.fill('[name=name0]','Oficina'); pg.fill('[name=end0]','18:00'); pg.click(NEXT); pg.wait_for_timeout(300)
    R=ls(pg)['routines']
    check('crea trabajo (work) y clases (no work)', len(R)==2 and R[0]['name']=='Oficina' and R[0]['work'] and R[0]['end']=='18:00' and R[0]['days']==[1,2,3,4,5] and R[1]['name']=='Clases' and not R[1]['work'], str(R))
    check('paso 3: tu día', 'paso 3 de 6' in pg.inner_text('#app').lower())
    pg.fill('[name=dayStart]','07:30'); pg.fill('[name=wdTime]','21:00'); pg.click(NEXT); pg.wait_for_timeout(300)
    d=ls(pg)
    check('guarda día, comida y aviso', d['settings']['dayStart']=='07:30' and d['settings']['windDown']=={'on':True,'time':'21:00'} and any(r['name']=='Comida' and len(r['days'])==7 and not r['work'] for r in d['routines']), str(d['settings']))
    pg.screenshot(path=SP+'shots/v16-bienvenida4.png',full_page=True)
    check('paso 4: hobbies con Descanso marcado', 'paso 4 de 6' in pg.inner_text('#app').lower() and pg.locator('input[name=hobby]:checked').count()==5)
    pg.locator('input[name=hobby][value="Sofá|Ver una serie"]').check(force=True); pg.fill('[name=extra]','yoga, hacer puzzles'); pg.click(NEXT); pg.wait_for_timeout(300)
    A=ls(pg)['activities']; names=[a['name'] for a in A]
    check('hobbies creados con categoría', 'Ver una serie' in names and 'Yoga' in names and 'Hacer puzzles' in names and len([a for a in A if a['stack']=='Descanso'])==5, str(names))
    pz=[a for a in A if a['name']=='Hacer puzzles'][0]
    check('con minutos y categoría sugeridos', pz['minutes']>0 and pz['stack']=='Sofá', str(pz))
    check('paso 5: espacios', 'paso 5 de 6' in pg.inner_text('#app').lower() and pg.locator('input[name=space]:checked').count()>=2)
    pg.fill('[name=extra]','Mudanza'); pg.click(NEXT); pg.wait_for_timeout(300)
    sp=[x['name'] for x in ls(pg)['spaces']]
    check('crea espacios', 'Casa' in sp and 'Trabajo' in sp and 'Estudios' in sp and 'Mudanza' in sp, str(sp))
    check('paso 6', 'paso 6 de 6' in pg.inner_text('#app').lower())
    pg.click('[data-act=onb-back]'); check('se puede volver atrás', 'paso 5 de 6' in pg.inner_text('#app').lower()); pg.click(NEXT); pg.wait_for_timeout(200)
    pg.click('.onb [data-act=onb-finish]:visible'); pg.wait_for_timeout(300)
    check('no duplica espacios al repasar', len(ls(pg)['spaces'])==len(set(sp)))
    check('termina en Mi día con el horario aplicado', 'Oficina' in pg.inner_text('.timeline'))
    check('marcado como hecho', ls(pg)['settings'].get('onboarded') is True)
    pg.reload(); pg.wait_for_timeout(400)
    check('al recargar no vuelve a salir', 'Qué alegría tenerte por aquí' not in pg.inner_text('#app'))
    pg.click('#settings-btn'); pg.click('[data-id=intro]'); pg.click('[data-act=onb-restart]'); pg.wait_for_timeout(300)
    check('repasar desde Ajustes', 'Vamos a repasarlo' in pg.inner_text('#app'))
    pg.locator('input[name=profile][value=otra]').check(force=True); pg.click(NEXT); pg.wait_for_timeout(250)
    check('Otra cosa salta el horario', 'paso 3 de 6' in pg.inner_text('#app').lower())
    pg.click('[data-act=onb-back]'); check('y al volver pasa por Tu día→inicio', 'paso 1 de 6' in pg.inner_text('#app').lower())
    check('sin errores JS', not errs, str(errs)); ctx.close()
    ctx,pg,errs=page(mk()); check('quien ya usa la app no ve la bienvenida', 'Qué alegría tenerte por aquí' not in pg.inner_text('#app')); ctx.close()
    ctx,pg,errs=page(None,w=390,h=844,mobile=True); pg.click('[data-act=onb-finish]'); pg.wait_for_timeout(300)
    check('«Saltar la introducción» lleva a Mi día', 'Buenos días' in pg.inner_text('#app') or 'Buenas' in pg.inner_text('#app')); ctx.close()
    print('4) Ayuda')
    ctx,pg,errs=page(mk()); pg.click('#settings-btn'); pg.click('[data-id=guide]'); pg.wait_for_timeout(300)
    check('guía rápida en Ajustes', 'Cómo funciona Planet Me' in pg.inner_text('#app')); ctx.close()
    b.close()
finally: srv.terminate()
print('\nRESULTADO:','TODO OK' if ok else 'HAY FALLOS')
