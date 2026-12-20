/* Chromium plays the packaged Opus audio. The microphone, phone and the
   delivery to Central are isolated local fakes. No credentials or network. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const bank=require('../assets/compania360/voz/indice.json');
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{}),args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
  page.setDefaultTimeout(9500);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const html=fs.readFileSync(path.join(root,'socio.html'),'utf8');
  const section=html.slice(html.indexOf('<section class="tab-panel" id="tab-compania360"'),html.indexOf('</main>',html.indexOf('id="tab-compania360"')));
  await page.route('**/*',route=>{
   const u=new URL(route.request().url());
   if(u.host!=='local.test')return route.abort();
   if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!DOCTYPE html><html lang="es"><meta charset="utf-8"><link rel="stylesheet" href="/css/compania360.css"><body style="margin:0;font-family:sans-serif"><div id="appNormal"><button id="compania360Open">Emma</button>'+section+'<button id="nav-compania360">Emma</button><button id="nav-inicio">Inicio</button></div></body></html>'});
   const file=path.join(root,u.pathname);
   if(!file.startsWith(root+'/')||!fs.existsSync(file))return route.abort();
   return route.fulfill({path:file});
  });
  await page.goto('https://local.test/');
  await page.evaluate(()=>{
   window.Capacitor={Plugins:{SocioAccessibility:{listen:async()=>({})}}};window.calls=[];window.sends=0;window.incidents=[];
   window.E360Store={getActiveProfile:()=>({role:'socio',nombre:'Elena'}),getUser:()=>({id:'local'}),isLoggedIn:()=>true,getMyIncidents:()=>incidents};
   const tab=document.querySelector('#tab-compania360');
   document.querySelector('#nav-compania360').onclick=()=>tab.hidden=false;
   document.querySelector('#nav-inicio').onclick=()=>tab.hidden=true;
   window.lips=[];
   new MutationObserver(()=>lips.push(document.querySelector('#c360Avatar').dataset.lip)).observe(document.querySelector('#c360Avatar'),{attributes:true,attributeFilter:['data-lip']});
  });
  for(const js of ['compania360-core','emma-dialogo','emma-presencia','compania360'])await page.addScriptTag({url:'/js/'+js+'.js'});
  await page.click('#compania360Open');
  await page.waitForFunction(()=>new Set(lips.filter(Boolean)).size>=3);
  assert.equal(await page.getAttribute('#compania360','data-state'),'hablando');
  await page.waitForFunction(()=>document.querySelector('#c360Stop').hidden);
  assert.equal(await page.getAttribute('#c360Avatar','data-lip'),'');
  await page.click('#c360Repeat');
  await page.waitForFunction(()=>!!document.querySelector('#c360Avatar').dataset.lip);
  await page.click('#c360Stop');
  assert.equal(await page.getAttribute('#c360Avatar','data-lip'),'');
  await page.click('#c360Settings');await page.check('#c360Motion');
  await page.click('#c360Settings');
  await page.evaluate(()=>{
   window.queue=['necesito una ambulancia','ok'];
   window.Capacitor={Plugins:{SocioAccessibility:{
    speakCompanion:async({text})=>{calls.push(text);},
    listen:async o=>{
     const text=queue.shift();
     return o.mode==='confirmation'?{text,decision:'yes',confirmed:true}:{text};
    }
   }}};
   Compania360.bindSOS(async()=>{
    sends++;
    document.querySelector('#c360DispatchStatus').dataset.incident='synthetic';
    incidents.push({id:'synthetic',status:'RECIBIDA_SERVIDOR'});
    return 'Alerta registrada en servidor. Aguardando confirmación de Central.';
   });
   Compania360.refreshSession();
  });
  await page.click('#c360Mic');await page.waitForFunction(()=>sends===1&&calls.length===2);
  assert.equal(await page.evaluate(()=>calls[0]),'¿Aviso ahora de tu emergencia a Central emep?');
  await page.evaluate(()=>{
   incidents.unshift({id:'otro',status:'EN_CAMINO'});Compania360.refreshSession();
   incidents[1].status='MOVIL_ASIGNADO';Compania360.refreshSession();Compania360.refreshSession();
  });
  assert.deepEqual(await page.evaluate(()=>calls.slice(2)),['Central informó que hay un móvil asignado.']);
  await page.evaluate(()=>{incidents[1].status='EN_CAMINO';Compania360.refreshSession();});
  assert.equal(await page.evaluate(()=>calls.at(-1)),'Central informó que el móvil está en camino.');
  assert.ok((await page.evaluate(()=>calls)).every(t=>bank[t]));
  await page.click('#c360Back');
  await page.evaluate(()=>{incidents[1].status='EN_ESCENA';Compania360.refreshSession();});
  assert.deepEqual(await page.evaluate(()=>[calls.length,sends]),[4,1]);
  assert.deepEqual(errors,[]);
  console.log('OK · Audio Opus real, visemas, interrupción, un solo SOS simulado y seguimiento del incidente propio.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
