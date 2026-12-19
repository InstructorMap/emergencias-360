/* Test DOM aislado: no usa datos reales ni envía alertas. Ejecutar
   con las dependencias playwright instaladas y los scripts base del repo. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=process.env.VIDA_ROOT||path.resolve(__dirname,'..');
const base=process.env.VIDA_BASE||root;
const assets=process.env.VIDA_ASSETS||root;
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{}),args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://vida360.test/**',async r=>{
  const pathname=new URL(r.request().url()).pathname;
  if(pathname.startsWith('/assets/')){const f=path.join(assets,pathname);if(fs.existsSync(f))return r.fulfill({path:f,contentType:'image/webp'});}
  if(pathname!=='/')return r.fulfill({status:404,body:''});
  await r.fulfill({contentType:'text/html',body:'<html><body class="emp-themed"><div id="appNormal"><div class="tab-panel" id="tab-inicio"><button id="vida360Open" hidden>Vida 360</button></div><div class="tab-panel" id="tab-vida360" hidden><section id="vida360" hidden><header class="v360-hero"><img class="v360-logo" src="assets/vida360/logo-emp.webp"><div><h1>Vida 360</h1><p>Tu bienestar, todos los días.</p></div></header><div id="vida360Panel" hidden><div class="v360-toolbar"><button id="vida360Read">Escuchar mi resumen</button><button id="vida360Access">Accesibilidad</button></div><p id="vida360Status"></p><div id="vida360Body"></div></div></section></div><div class="tab-panel" id="tab-sos" hidden>SOS</div><nav class="bottom-nav"><button class="nav-btn" id="nav-inicio" data-target="inicio">Inicio</button><button class="nav-btn" id="nav-sos" data-target="sos">SOS</button><button class="nav-btn" id="nav-vida360" data-target="vida360">Vida 360</button></nav></div><button id="empAccessibilityToggle">Accesibilidad flotante</button></body></html>'});
 });
 await page.goto('https://vida360.test/');
 await page.addStyleTag({content:'body{font-family:system-ui;background:#101b2c;color:#fff;--e-card:#20324a;--e-text:#fff;--e-border:#53718a;margin:14px}button{font-family:inherit}*[hidden]{display:none!important}.bottom-nav{display:flex;gap:6px}.bottom-nav button{padding:12px}'});
 await page.addStyleTag({path:path.join(root,'css/vida360.css')});
 await page.evaluate(()=>{
  window.account='a';window.E360Store={isLoggedIn:()=>!!window.account,getUser:()=>({id:window.account}),getActiveProfile:()=>({}),getDosesForDay:()=>[],listFamilyContacts:async()=>[]};
  window.musicLog=[];window.Audio=class{constructor(src){this.src=src;window.musicLog.push('create');}play(){window.musicLog.push('play');return Promise.resolve();}pause(){window.musicLog.push('pause');}};
  document.querySelectorAll('.nav-btn').forEach(b=>b.onclick=()=>document.querySelectorAll('.tab-panel').forEach(p=>p.hidden=p.id!=='tab-'+b.dataset.target));
 });
 await page.addScriptTag({path:path.join(base,'js','vida360-core.js')});
 for(const f of ['vendor/vida360/sudoku','vendor/vida360/wordfind','vendor/vida360/headbreaker','vendor/vida360/adapted','vida360-game-engine','vida360-games'])await page.addScriptTag({path:path.join(root,'js',f+'.js')});
 await page.addScriptTag({path:path.join(root,'js/vida360-music.js')});
 await page.addScriptTag({path:path.join(root,'js/vida360.js')});
 await page.locator('#vida360Open').click();
 assert.equal(await page.locator('#tab-vida360').isVisible(),true);assert.equal(await page.locator('#tab-inicio').isVisible(),false);
 assert.equal(await page.locator('.v360-menu-item').count(),7);assert.equal(await page.locator('#empAccessibilityToggle').isVisible(),false);
 if(process.env.VIDA_PREVIEW)await page.screenshot({path:process.env.VIDA_PREVIEW,fullPage:true});
 await page.getByRole('button',{name:'¿Cómo estoy?',exact:true}).click();
 await page.getByRole('button',{name:'Muy bien',exact:true}).click();
 assert.equal(await page.getByRole('button',{name:'Muy bien',exact:true}).getAttribute('aria-pressed'),'true');
 await page.getByRole('button',{name:'← Volver a Vida 360'}).click();await page.getByRole('button',{name:'Objetivos y horarios'}).click();
 await page.getByText('Configurar objetivos y horarios').click();
 await page.getByLabel('Objetivo personal de pasos (opcional)').fill('1500');await page.getByLabel('Horarios de hidratación (HH:MM separados por comas, hasta 8)').fill('10:00, 16:00');
 await page.getByRole('button',{name:'Guardar preferencias'}).click();
 await page.getByRole('button',{name:'← Volver a Vida 360'}).click();await page.getByRole('button',{name:'Hidratación',exact:true}).click();
 await page.getByRole('button',{name:'10:00 · Confirmar'}).click();assert.equal(await page.getByRole('button',{name:'10:00 · Confirmado'}).isDisabled(),true);
 await page.getByRole('button',{name:'← Volver a Vida 360'}).click();await page.getByRole('button',{name:'Mis juegos',exact:true}).click();
 assert.equal(await page.locator('.v360-game-tile').count(),13);
 await page.getByRole('button',{name:'Música: activada',exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>window.musicLog.filter(x=>x==='play').length),1);
 await page.getByRole('button',{name:'Música: activada',exact:true}).click();
 assert.equal(await page.getByRole('button',{name:'Música: apagada',exact:true}).isVisible(),true);
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('emp-vida360-v1:a')).gameMusic),false);
 await page.getByRole('button',{name:'Música: apagada',exact:true}).click();
 await page.getByRole('button',{name:'Música: activada',exact:true}).waitFor();

 await page.getByRole('button',{name:'Sudoku',exact:true}).click();
 const before=await page.evaluate(()=>JSON.parse(localStorage.getItem('emp-vida360-v1:a')).gameSessions.sudoku.state.cells);
 const pos=before.indexOf(0);
 await page.locator('.v360-sudoku .v360-cell').nth(pos).click();
 await page.locator('.v360-keypad button').nth(0).click();
 const expected=await page.evaluate(()=>JSON.parse(localStorage.getItem('emp-vida360-v1:a')).gameSessions.sudoku.state.cells);
 assert.equal(expected[pos],1);
 await page.getByRole('button',{name:'Sonido: activado'}).click();
 assert.equal(await page.getByRole('button',{name:'Sonido: apagado'}).getAttribute('aria-pressed'),'false');
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('emp-vida360-v1:a')).gameSound),false);

 await page.getByRole('button',{name:'Volver a mis juegos'}).click();
 await page.locator('.v360-game-tile').filter({hasText:'Sudoku'}).click();
 assert.equal(await page.locator('.v360-sudoku .v360-cell').nth(pos).innerText(),'1');
 await page.getByRole('button',{name:'Volver a mis juegos'}).click();
 for(const name of ['Sopa de letras','Bloques 360','Solitario clásico','Dominó clásico','Encuentra las parejas','Rompecabezas con fotos','Crucigrama','Mahjong solitario','Encuentra las diferencias','Cultura general','Cálculo mental','Memoria musical']){
   await page.locator('.v360-game-tile').filter({hasText:name}).click();
   assert.ok(await page.locator('.v360-arena button').count()>0,name);
   assert.equal(await page.locator('.v360-arena').isVisible(),true,name);
   if(name==='Rompecabezas con fotos'){
    const st=await page.evaluate(()=>JSON.parse(localStorage.getItem('emp-vida360-v1:a')).gameSessions.puzzle.state);
    assert.ok(st.pieces.length>=4);await page.locator('[data-piece="'+st.order[0]+'"]').click();await page.locator('[data-slot="'+st.order[0]+'"]').click();
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('emp-vida360-v1:a')).gameSessions.puzzle.state.placed.length),1);
   }
   if(name==='Memoria musical')assert.equal(await page.getByRole('button',{name:'Música: en pausa para escuchar'}).isDisabled(),true);
   if(name==='Bloques 360'){await page.getByRole('button',{name:'Bajar',exact:true}).click();assert.ok(await page.locator('.v360-next-preview').isVisible());}
   await page.getByRole('button',{name:'Volver a mis juegos'}).click();
 }
 await page.locator('.v360-game-tile').filter({hasText:'Cálculo mental'}).click();
 const maths=await page.evaluate(()=>JSON.parse(localStorage.getItem('emp-vida360-v1:a')).gameSessions.math.state.items);
 for(const item of maths)await page.locator('.v360-quiz-options').getByRole('button',{name:item.answer,exact:true}).click();
 assert.match(await page.locator('.v360-game-message').innerText(),/Completaste/);
 const recorded=await page.evaluate(()=>Object.values(JSON.parse(localStorage.getItem('emp-vida360-v1:a')).days).flatMap(d=>d.games));
 assert.equal(recorded.filter(x=>x==='math').length,1);
 await page.getByRole('button',{name:'Volver a mis juegos'}).click();
 await page.locator('#nav-sos').click();assert.equal(await page.evaluate(()=>window.musicLog.at(-1)),'pause');assert.equal(await page.locator('#tab-sos').isVisible(),true);assert.equal(await page.locator('#empAccessibilityToggle').isVisible(),true);
 await page.evaluate(()=>{window.account='b';window.Vida360.refreshSession();});await page.locator('#nav-vida360').click();
 await page.getByRole('button',{name:'¿Cómo estoy?',exact:true}).click();assert.equal(await page.getByRole('button',{name:'Muy bien',exact:true}).getAttribute('aria-pressed'),'false');
 assert.equal(errors.length,0,errors.join('\n'));
 // Familia: consulta autorizada y estado vacío, sin llamadas externas.
 await page.setContent('<div id="vidaFamilyPanel"><div id="vidaFamilyFilters" hidden><select id="vidaFamilyPerson"></select><select id="vidaFamilyDays"><option value="7">7</option></select></div><button id="vidaFamilyRefresh">Actualizar</button><p id="vidaFamilyStatus"></p><div id="vidaFamilyResults"></div></div>');
 await page.addScriptTag({path:path.join(root,'js/vida360-family.js')});
 await page.evaluate(async()=>{window.mockRows=[];window.sb={rpc:async()=>({data:window.mockRows,error:null}),auth:{getUser:async()=>({data:{user:{id:'f'}}})}};await window.Vida360Family.refresh(window.sb,'f');});
 assert.equal(await page.getByText('Esperando autorización').isVisible(),true);assert.equal(await page.locator('#vidaFamilyFilters').isVisible(),false);
 await page.evaluate(async()=>{window.mockRows=[{contact_id:'s',nombre:'Socio de prueba',day:'2026-12-19',mood:'bien',steps:500,step_goal:1000,games_done:2,water_done:2,water_goal:3}];await window.Vida360Family.refresh(window.sb,'f');});
 assert.equal(await page.locator('#vidaFamilyFilters').isVisible(),true);assert.equal(await page.getByText('500 / 1000 pasos').isVisible(),true);
 await page.evaluate(()=>window.Vida360Family.clear());assert.equal(await page.locator('#vidaFamilyFilters').isVisible(),false);assert.equal(await page.locator('#vidaFamilyResults').innerText(),'');
 assert.equal(errors.length,0,errors.join('\n'));
 console.log('OK: menú independiente, 7 destinos de bienestar, ánimo, preferencias, hidratación, 13 juegos montados y guardado de Sudoku, navegación SOS, accesibilidad, aislamiento de cuentas, resumen familiar con y sin autorización, limpieza.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
