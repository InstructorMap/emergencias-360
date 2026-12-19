// Local headless UI test; simulated device/account, no real personal data.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://vida360.test/',r=>r.fulfill({contentType:'text/html',body:'<html><body><section id="vida360" hidden><button id="vida360Open">Vida 360</button><div id="vida360Panel" hidden><button id="vida360Read">Escuchar</button><p id="vida360Status"></p><div id="vida360Body"></div></div></section></body></html>'}));
 await page.goto('https://vida360.test/');
 await page.evaluate(()=>{window.account='a';window.E360Store={isLoggedIn:()=>!!window.account,getUser:()=>({id:window.account}),getActiveProfile:()=>({}),getDosesForDay:()=>[],listFamilyContacts:async()=>[]};});
 for(const f of ['vida360-core','vida360-games','vida360'])await page.addScriptTag({path:path.join(__dirname,'../js',f+'.js')});
 await page.getByRole('button',{name:'Vida 360'}).click();
 await page.getByRole('button',{name:'😊 Muy bien',exact:true}).click();
 await page.getByText('Configurar objetivos y horarios').click();
 await page.getByLabel('Objetivo personal de pasos (opcional)').fill('1500');
 await page.getByLabel('Juegos distintos por día (opcional, 1–8)').fill('2');
 await page.getByLabel('Horarios de hidratación (HH:MM separados por comas, hasta 8)').fill('10:00, 16:00');
 await page.getByRole('button',{name:'Guardar preferencias'}).click();
 await page.getByRole('button',{name:'10:00 · Confirmar'}).click();
 assert.equal(await page.getByRole('button',{name:'10:00 · Confirmado'}).isDisabled(),true);
 assert.match(await page.locator('#vida360Body').innerText(),/Objetivo personal: 1.500 pasos/);
 await page.getByRole('button',{name:/Jardín de bloques/}).click();
 for(const [r,c] of [[1,1],[1,3],[2,1],[2,3]])await page.getByRole('button',{name:'Fila '+r+', columna '+c+', libre'}).click();
 assert.match(await page.locator('.v360-game-message').innerText(),/Actividad completada/);
 await page.getByRole('button',{name:'Volver a Mi día'}).click();
 assert.match(await page.locator('#vida360Body').innerText(),/1 actividades diferentes completadas/);
 for(const name of ['Encuentra las parejas','Rompecabezas deslizante','Secuencias de colores','Palabras escondidas','Encuentra las diferencias','Dominó de asociación','Baúl de los recuerdos']){
  await page.getByRole('button',{name:new RegExp(name)}).click();
  assert.ok(await page.locator('.v360-tile').count()>0,name);
  await page.getByRole('button',{name:'Volver a Mi día'}).click();
 }
 await page.evaluate(()=>{window.account='b';window.Vida360.refreshSession();});
 await page.getByRole('button',{name:'Vida 360'}).click();
 assert.match(await page.locator('#vida360Body').innerText(),/Sin objetivo configurado/);
 assert.equal(await page.getByRole('button',{name:'😊 Muy bien',exact:true}).getAttribute('aria-pressed'),'false');
 assert.equal(errors.length,0,errors.join('\n'));console.log('OK: UI, mood, settings, hydration, game victory, 8 mounts, account isolation.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
