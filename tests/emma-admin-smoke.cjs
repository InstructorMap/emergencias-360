const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{}),args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 page.setDefaultTimeout(5500);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 let html=fs.readFileSync(path.join(root,'admin.html'),'utf8');
 const section=html.slice(html.indexOf('<section class="admin-card" id="emmaLab"'),html.indexOf('<!-- 1. SOCIOS -->')).replace(' hidden>','>');
 await page.route('**/*',r=>r.fulfill({contentType:'text/css',body:''}));
 await page.setContent('<meta name="viewport" content="width=device-width, initial-scale=1"><body class="admin-body"><main class="admin-main" id="adminApp">'+section+'</main></body>');
 for(const file of ['styles','stitch-admin','emp-premium-theme','emma-admin'])await page.addStyleTag({path:path.join(root,'css',file+'.css')});
 await page.evaluate(()=>{
   window.admin=false;window.isRunning=false;window.calls=[];
   window.E360Store={isLoggedIn:()=>true,isAdmin:()=>admin,getActiveProfile:()=>({}),getUser:()=>({id:'demo'}),createSOSIncident(){throw Error('Real adapter reached');}};
   window.Capacitor={isNativePlatform:()=>true,Plugins:{SocioAccessibility:{
     requestCompanionMic:async()=>({granted:true}),companionBackgroundStatus:async()=>({running:isRunning}),
     speakCompanion:async()=>{},listen:async o=>{calls.push(o);return o.mode==='conversation'?{text:'Me caí'}:{text:'sí',confidence:.80153,confirmed:true,decision:'yes'};}
   }}};
 });
 for(const f of ['compania360-core','emma-admin'])await page.addScriptTag({path:path.join(root,'js',f+'.js')});
 const run=async t=>{await page.fill('#labInput',t);await page.click('#labRun');};
 const state=()=>page.innerText('#labState');
 await run('ayuda');assert.equal(await page.locator('#labLog li').count(),0);
 await page.evaluate(()=>admin=true);
 await run('sí');assert.match(await state(),/No se identificó/);
 await page.click('#labReset');await run('me caí');await run('si no');
 assert.match(await state(),/cancelado/);assert.equal(await page.isVisible('#labNext'),false);
 await page.click('#labReset');await run('Me siento muy mal');await run('mmm');await run('OK');
 assert.match(await state(),/Aguardando/);assert.equal(await page.isVisible('#labNext'),true);
 for(const pattern of [/Central confirmó/,/asignado/,/en camino/,/llegada/]){
  await page.click('#labNext');assert.match(await state(),pattern);
 }
 assert.equal(await page.isVisible('#labNext'),false);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await page.click('#labReset');await page.evaluate(()=>isRunning=true);await page.click('#labVoice');
 assert.match(await state(),/Desactivá/);assert.equal(await page.evaluate(()=>calls.length),0);
 await page.evaluate(()=>isRunning=false);await page.click('#labReset');await page.click('#labVoice');
 await page.waitForSelector('#labNext');assert.match(await page.innerText('#labLog'),/0.80/);
 assert.equal(await page.evaluate(()=>calls.length),2);
 await page.evaluate(()=>document.querySelector('#emmaLab').hidden=true);
 assert.equal(await page.locator('#labLog li').count(),0);
 assert.deepEqual(errors,[]);
 console.log('OK · Simulador admin, carga local, negativa, repregunta, estado, voz y borrado.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
