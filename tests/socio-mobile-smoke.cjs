/* Enrutamiento local exclusivo, sesión sintética, sin tráfico hacia EMP. */
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
function mock(){
  window.sosCount=0;window.words=[];window.prompts=[];window.slots=[];
  const S=window.E360Store,db=S._getState();
  const person={role:'socio',nombre:'Elena Ejemplo',dni:'00000000',id:'synthetic',userId:'demo',telefono:'12345678',
    plan:'BRONCE',carnetStatus:'activo',carnetValidUntil:'2099-01-01',familyGroup:[],homeAddress:'Domicilio de prueba'};
  const now=new Date();now.setHours(0,0,0,0);
  Object.assign(db,{session:{},profile:person,user:{id:'demo'},medicationsLoaded:true,
    medications:[{id:'fake',profileId:'synthetic',nombre:'Medicación de prueba',horarios:['00:00','23:59'],activo:true}],
    doseLogs:[{id:'demo1',profileId:'synthetic',medicationId:'fake',scheduledAt:now.toISOString(),status:'pendiente'}]});
  S.initSession=async()=>({loggedIn:true});
  S.loadBranding=S.applyBrandingToPage=async()=>({});
  S.syncDoseSchedule=async()=>db.doseLogs;
  S.logDose=async(id)=>{db.doseLogs.find(x=>x.id===id).status='tomada';};
  S.listFamilyContacts=async()=>[{id:'a',nombre:'Familiar de prueba',telefono:'12345678',owner_user_id:'demo',relacion:'Hija',activo:true,estado_vinculacion:'ACEPTADA',consentimiento_titular:true}];
  S.myServiceRequests=async()=>[{id:'a',estado:'RECIBIDA',tipo:'domicilio',created_at:new Date().toISOString()}];
  S.createServiceRequest=async data=>{prompts.push(data);return {id:'b',estado:'RECIBIDA',...data,created_at:new Date().toISOString()};};
  S.createSOSIncident=async()=>{sosCount++;throw Error('Solo pruebas');};
  window.Capacitor={isNativePlatform:()=>true,Plugins:{
    SocioAccessibility:{speakCompanion:async({text})=>words.push(text),listen:async o=>{
      (window.turns??=[]).push(o);
      if(window.queue?.length)return window.queue.shift();
      if(o.mode==='confirmation')return {text:window.answer||'',confirmed:window.approved===true,decision:window.approved&&window.answer!=='no'?'yes':window.answer==='no'?'no':'unclear'};
      const reply=window.reply;window.reply='';
      if(!reply)throw Error('No se detectó voz');
      return {text:reply};
    },requestCompanionMic:async()=>({granted:true}),setCompanionForeground:async()=>{}},
    SocioReminders:{consume:async()=>({}),sync:async o=>{slots=o.slots;const n=slots.filter(x=>!x.greeting).length;return {scheduled:n,expected:n+slots.length,followups:n,enabled:true,exact:true,greetings:slots.length-n};}},
    LocalNotifications:{addListener:()=>{},getPending:async()=>({notifications:[]})}
  }};
}
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{}),args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},timezoneId:'America/Argentina/Buenos_Aires',isMobile:true,hasTouch:true});
 page.setDefaultTimeout(4500);
 const errors=[];page.on('pageerror',e=>{console.error(e);errors.push(e.message);});
 page.on('dialog',d=>d.dismiss());
 await page.route('**/*',async r=>{
   const u=new URL(r.request().url()),file=path.join(root,u.pathname);
   if(u.hostname==='api.github.com')return r.fulfill({json:[{tag_name:'v1.1.999',assets:[{name:'EMP-socio-release.apk',size:123,browser_download_url:'https://github.com/InstructorMap/emergencias-360/releases/download/v1.1.999/EMP-socio-release.apk'}]}]});
   if(u.hostname!=='socio.test')return r.abort();
   if(u.pathname==='/emp-build.json')return r.fulfill({json:{tag:'v1.1.1'}});
   if(!file.startsWith(root+'/')||!fs.existsSync(file))return r.fulfill({status:404,body:''});
   if(u.pathname==='/js/store.js')return r.fulfill({contentType:'application/javascript',body:fs.readFileSync(file,'utf8')+'\n;('+mock.toString()+')();'});
   return r.fulfill({path:file});
 });
 const shot=async name=>{if(process.env.EMP_PREVIEW)await page.screenshot({path:process.env.EMP_PREVIEW+'/'+name+'.png'});};
 const click=async sel=>page.locator(sel).first().click();
 await page.clock.setFixedTime(new Date('2026-12-20T14:33:00Z'));
 await page.goto('https://socio.test/socio.html');
 await page.waitForFunction(()=>document.querySelector('#socioGreeting').textContent.includes('Elena'));
 await page.waitForTimeout(350);
 await shot('inicio');
 assert.equal(await page.locator('.bottom-nav button:visible').count(),5);
 assert.equal(await page.locator('.simple-grid button:visible').count(),4);
 assert.equal(await page.evaluate(()=>slots.length),2);
 await page.evaluate(()=>{document.documentElement.dataset.theme='light';document.body.dataset.theme='light';document.body.classList.remove('theme-dark');document.body.classList.add('theme-light');});
 await shot('claro');
 await click('[data-go=asistencia]');await shot('asistencia');
 await click('[data-kind=domicilio]');await shot('form');
 assert.equal(await page.inputValue('#tr-domicilio'),'Domicilio de prueba');
 await page.selectOption('#tr-motivo','Control de salud');await page.selectOption('#tr-inicio','Hoy');
 await page.selectOption('#tr-empeora','No');await page.selectOption('#tr-alarma','No');await click('#tr-form button[type=submit]');
 assert.equal(await page.evaluate(()=>prompts.length),0);
 await page.selectOption('#tr-alarma','Sí');await click('#tr-form button[type=submit]');
 assert.equal(await page.evaluate(()=>prompts.length),0);
 await click('#simpleBack');await click('[data-go=solicitudes]');await shot('solicitudes');
 await click('#nav-inicio');await click('[data-go=salud]');await shot('salud');await click('#tab-salud [data-go=med]');await shot('med');
 assert.match(await page.innerText('#alarmResult'),/registró/);
 await click('#nav-alertas');await shot('alertas');
 assert.match(await page.innerText('#alertList'),/actualización/);
 await click('#markAll');assert.equal(await page.locator('#unreadBadge').isVisible(),false);
 await click('#nav-ficha');await shot('perfil');
 await click('#nav-inicio');await click('[data-go=family]');await shot('family');
 await click('#familyReport');await shot('informe');
 await click('#nav-inicio');await click('#vida360Open');await shot('vida');
 await page.getByRole('button',{name:'Mis juegos',exact:true}).click();await shot('juegos');
 await click('#nav-inicio');await click('#compania360Open');await shot('emma');
 await click('#nav-inicio');await click('.simple-emergency');await shot('sos');
 await click('#nav-credencial');await shot('credencial');
 await click('#nav-inicio');await click('#btnSOSInicio');
 assert.equal(await page.evaluate(()=>sosCount),0);
 for(const w of [320,360,430]){
   await page.setViewportSize({width:w,height:w===320?640:790});
   await page.evaluate(()=>{document.getElementById('socioSize').value='xl';document.getElementById('socioSize').onchange();});
   for(const id of ['inicio','asistencia','med','salud','family','alertas','ficha','credencial','sos','vida360','compania360']){
     await page.evaluate(p=>window.SocioUI.go(p),id);
     const dims=await page.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);
     assert.ok(dims[0]<=dims[1]+1,id+' · '+dims);
     if(w===320&&['inicio','salud','family','alertas','ficha'].includes(id))await shot('xl-'+id);
   }
 }
 assert.equal(await page.evaluate(()=>sosCount),0);
 assert.match(await page.evaluate(()=>words[0]),/Emma.*emep/);
 const talk=async(text,answer,approved)=>{
   await page.evaluate(a=>Object.assign(window,a),{reply:text,answer,approved});
   await click('#c360Mic');await page.waitForTimeout(420);
 };
 await talk('sí','sí',true);
 await talk('necesito ayuda','no',false);
 await talk('necesito ayuda','sí',false);
 assert.equal(await page.evaluate(()=>sosCount),0);
 await talk('ya la tomé','sí',true);
 assert.equal(await page.evaluate(()=>E360Store.getDoseHistory()[0].status),'tomada');
 await click('#nav-inicio');
 await page.evaluate(()=>{window.turns=[];window.queue=[
  {text:'Estoy contenta'},{text:'Me gusta leer'},{text:'Emma por favor me siento mal'},
  {text:'mmm',confirmed:false,decision:'unclear'},{text:'ok dale',confirmed:true,decision:'yes'}];});
 await click('#compania360Open');
 await page.waitForFunction(()=>sosCount===1);
 assert.deepEqual(await page.evaluate(()=>turns.map(t=>t.mode)),['conversation','conversation','conversation','confirmation','confirmation']);
 assert.match(await page.innerText('#c360DispatchStatus'),/No se confirmó/);
 await page.waitForTimeout(400);
 assert.equal(await page.evaluate(()=>sosCount),1);
 await shot('emma-fallo');
 await page.evaluate(()=>{window.queue=[{text:'auxilio'},{text:'sí',decision:'yes',confirmed:false},{text:'no',decision:'no',confirmed:false}];});
 await click('#c360Mic');await page.waitForTimeout(450);
 assert.equal(await page.evaluate(()=>sosCount),1);
 await page.evaluate(()=>{window.turns=[];window.queue=[{text:'quiero conversar'},{text:'hasta luego'}];});
 await click('#c360Mic');await page.waitForTimeout(660);
 assert.equal(await page.evaluate(()=>turns.length),2);
 await page.evaluate(()=>{window.turns=[];window.queue=[{text:'necesito una ambulancia'},{text:'si no',decision:'no',confirmed:false}];});
 await click('#c360Mic');await page.waitForTimeout(350);
 assert.equal(await page.evaluate(()=>turns.length),2);
 assert.equal(await page.evaluate(()=>sosCount),1);
 // A delayed final result after leaving Emma cannot dispatch or restart capture.
 await page.evaluate(()=>{
   window.turns=[];
   Capacitor.Plugins.SocioAccessibility.listen=async o=>{
     turns.push(o);
     if(o.mode==='conversation')return {text:'Emma necesito ayuda'};
     return new Promise(resolve=>window.releaseSOS=resolve);
   };
 });
 await click('#c360Mic');await page.waitForFunction(()=>!!window.releaseSOS);
 await click('#nav-inicio');
 await page.evaluate(()=>releaseSOS({text:'sí',confirmed:true,decision:'yes'}));await page.waitForTimeout(300);
 assert.equal(await page.evaluate(()=>sosCount),1);
 assert.equal(await page.evaluate(()=>turns.length),2);
 // Swiping the dock must not start recording.
 const rect=await page.locator('#compania360Open').boundingBox();
 await page.mouse.move(rect.x+rect.width/2,rect.y+20);await page.mouse.down();
 await page.mouse.move(22,rect.y+20,{steps:6});await page.mouse.up();
 assert.equal(await page.locator('.bottom-nav').getAttribute('data-emma'),'left');
 assert.equal(await page.isVisible('#tab-inicio'),true);
 await click('#accessDock');assert.equal(await page.isVisible('#empAccessibilityPanel'),true);
 assert.deepEqual(errors,[]);
 console.log('OK · Socio completo con navegación, alarmas, alertas, permisos y pantallas móviles.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
