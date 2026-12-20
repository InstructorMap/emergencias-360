/* Tests run with synthetic store only. No external calls, no real dispatch. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const app=fs.readFileSync(path.join(__dirname,'..','js','app-socio.js'),'utf8');
const funcs=app.slice(app.indexOf('  function initCompanionSOS()'),app.indexOf('  // RENDER INCIDENTE',app.indexOf('  function initCompanionSOS()')));
function context(){
 const status={textContent:''},btn={disabled:false,addEventListener(_,fn){this.click=fn;}},tab={hidden:false};
 const h={calls:[],accept:true,id:'synthetic',role:'socio',online:true,loggedIn:true,notifications:true};
 const c=vm.createContext({document:{hidden:false,getElementById:id=>({'c360ConfirmSOS':btn,'c360DispatchStatus':status,'tab-compania360':tab})[id]},navigator:{get onLine(){return h.online;}},window:{confirm:()=>h.accept,Compania360:{pauseForAssistance(){},bindSOS(fn){h.voice=fn;}}},Store:{getUser:()=>({id:h.id}),getActiveProfile:()=>({role:h.role,dni:'synthetic'}),isLoggedIn:()=>h.loggedIn,createSOSIncident:async x=>{h.calls.push(x);if(h.fail)throw Error('offline');return {id:'test-incident'};},notifySOSEmitted:async()=>{if(!h.notifications)throw Error('notifier');}},setProgress(){},setSOSVisual(){},onlineOrToast:()=>h.online,runLoading:(_,fn)=>fn(),renderIncident(){},renderMisIncidentes(){},startEtaRefresh(){},toast(){},fmtErr:e=>e.message,setTimeout:()=>{},sosFired:false,holdTimer:null,currentLocation:null,manualAddress:'',b2bContext:null,currentIncident:null});
 vm.runInContext(funcs+'\ninitCompanionSOS();',c);
 return {h,c,btn,status,tab,trigger:trusted=>btn.click({isTrusted:trusted})};
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
test('untrusted, logged-out, wrong profile, hidden, offline, cancelled do not send',async()=>{for(const change of [x=>{},x=>x.h.loggedIn=false,x=>x.h.role='admin',x=>x.tab.hidden=true,x=>x.h.online=false,x=>x.h.accept=false]){const x=context();change(x);const trusted=change.toString()!=='x=>{}';x.trigger(trusted);await tick();assert.equal(x.h.calls.length,0);}});
test('explicit trusted confirmation uses original incident path with required server persistence and repeat guard',async()=>{const x=context();x.trigger(true);x.trigger(true);await tick();assert.equal(x.h.calls.length,1);assert.equal(x.h.calls[0].requireServer,true);assert.match(x.status.textContent,/registrada en servidor/);});
test('server failure is not reported as successful; notification failure does not misreport incident',async()=>{let x=context();x.h.fail=true;x.trigger(true);await tick();assert.match(x.status.textContent,/No se confirmó/);x=context();x.h.notifications=false;x.trigger(true);await tick();assert.match(x.status.textContent,/Alerta registrada en servidor; no se pudo actualizar/);});
test('server-only companion path has no synthetic local success',()=>{const store=fs.readFileSync(path.join(__dirname,'..','js','store.js'),'utf8');const fn=store.slice(store.indexOf('async createSOSIncident(payload)'),store.indexOf('async createManualIncident(payload)'));assert.match(fn,/if \(p\.requireServer === true\)[\s\S]*requireUser\(\)/);assert.match(fn,/else \{\s*if \(p\.requireServer === true\) throw new Error/);});

test('confirmed voice uses the same server path once and never claims a dispatched ambulance',async()=>{
 const {h}=context();
 const results=await Promise.all([h.voice('synthetic'),h.voice('synthetic')]);
 assert.equal(h.calls.length,1);assert.equal(h.calls[0].requireServer,true);
 assert.match(results[0],/Aguardando confirmación de Central/);
 assert.doesNotMatch(results[0],/en camino|despachada/);
});
test('voice dispatch checks the current owner, role, connection and visible screen',async()=>{
 for(const mutate of [x=>x.h.id='other',x=>x.h.loggedIn=false,x=>x.h.role='admin',x=>x.tab.hidden=true,x=>x.h.online=false,x=>x.c.document.hidden=true]){
   const x=context();mutate(x);await x.h.voice('synthetic');assert.equal(x.h.calls.length,0);
 }
});
