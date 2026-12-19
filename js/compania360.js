/* EMP Compañía 360: explicit consent, operational actions never execute from Gemini. */
(function(){
'use strict';
const C=window.Compania360Core,S=window.E360Store,$=id=>document.getElementById(id);
const root=$('compania360'),tab=$('tab-compania360'),open=$('compania360Open'),vidaOpen=$('compania360VidaOpen');
if(!C||!S||!root||!tab||!open)return;
const avatar=$('c360Avatar'),status=$('c360Status'),history=$('c360History'),input=$('c360Input'),mic=$('c360Mic'),send=$('c360Send'),cancel=$('c360Cancel'),stop=$('c360Stop'),cloud=$('c360Cloud'),voice=$('c360Voice'),motion=$('c360Motion'),interest=$('c360Interest');
const native=()=>window.Capacitor?.Plugins?.SocioAccessibility;
const current=()=>S.isLoggedIn()&&S.getActiveProfile()?.role==='socio'&&!S.getActiveProfile()?.mustChangePassword?S.getUser()?.id:null;
const key=id=>'emp-compania360-preference-v1:'+id;
const endpoint='https://udvpgthitdxtkicenits.supabase.co/functions/v1/emp-compania360-chat';
const labels={reposo:'A tu disposición',saludo:'Hola, qué gusto verte',escuchando:'Escucha activa · micrófono encendido',hablando:'Hablando',empatia:'Te escucho',alegria:'Me alegra escucharte',preocupacion:'Estoy atenta',calma:'A tu disposición',despedida:'Hasta pronto'};
const still={reposo:'neutral',saludo:'saludo-alegre',escuchando:'escucha-atenta',hablando:'boca-e',empatia:'calma',alegria:'sonrisa',preocupacion:'escucha-atenta',calma:'calma',despedida:'sonrisa-suave'};
const animated=new Set(['reposo','saludo','escuchando','hablando','empatia','alegria','preocupacion','despedida']);
const preferReduced=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
let owner=null,active=false,epoch=0,state='reposo',pending=null,listening=false,reading=false,busy=false,lastReply='',speechId=0,cloudHistory=[];
const valid=()=>active&&owner&&current()===owner&&!tab.hidden&&!document.hidden;
function pose(next,message){state=next;const name=motion.checked||preferReduced()||!animated.has(next)?still[next]||'neutral':next;avatar.src='assets/compania360/avatar/'+name+'.webp';status.textContent=message||labels[next]||labels.reposo;}
function controls(){mic.disabled=busy||listening||reading||!native();send.disabled=busy||listening||reading;cancel.hidden=!listening;stop.hidden=!reading;cloud.disabled=false;}
function bubble(who,text){const box=document.createElement('div'),whoLabel=document.createElement('strong'),content=document.createElement('div');box.className='c360-bubble';box.dataset.speaker=who;whoLabel.className='c360-who';whoLabel.textContent=who==='socio'?'Vos':'Compañía 360';content.textContent=text;box.append(whoLabel,content);history.append(box);while(history.children.length>18)history.firstChild.remove();history.scrollTop=history.scrollHeight;}
function stopVoice(){if(listening)void native()?.cancelListen?.().catch(()=>{});if(reading){void native()?.stopCompanion?.().catch(()=>{});try{window.speechSynthesis?.cancel();}catch(_){}}speechId++;listening=false;reading=false;controls();}
function interrupt(wipe=false){epoch++;pending?.abort();pending=null;busy=false;stopVoice();cloudHistory=[];cloud.checked=false;if(wipe){history.replaceChildren();input.value='';lastReply='';voice.checked=false;}controls();}
function route(target){if(!valid())return;
 const services={'service-consulta':'consulta','service-domicilio':'domicilio','service-traslado':'traslado'};
 if(Object.hasOwn(services,target)){const kind=services[target];leave();$('nav-inicio')?.click();const host=$('empTriaje');const button=host?.querySelector('[data-kind="'+kind+'"]');if(button){button.click();button.focus();host.scrollIntoView({block:'start'});}return;}
 const map={med:['ficha','account-med'],family:['ficha','account-family'],games:['vida360','games'],water:['vida360','water'],steps:['vida360','steps'],mood:['vida360','mood']};const [nav,section]=map[target]||[target];if(!['inicio','ficha','credencial','vida360','sos'].includes(nav))return;leave();$('nav-'+nav)?.click();if(nav==='vida360'&&section)window.Vida360?.openSection(section);if(nav==='ficha'&&section){const d=$(section);if(d){d.open=true;d.scrollIntoView({block:'start'});}}}
function greeting(){let t='Hola. Soy tu asistente digital de EMP. ¿Cómo estás hoy?';if(interest.value==='games')t+=' Si querés, podemos jugar.';if(interest.value==='steps')t+=' También podemos ver tu actividad.';bubble('compania',t);lastReply=t;pose('saludo');}
function loadPreference(){interest.value='';motion.checked=!!preferReduced();try{const p=localStorage.getItem(key(owner));if(['games','steps','chat'].includes(p))interest.value=p;}catch(_){}}
function sync(){const who=current();if(who!==owner){leave();$('c360DispatchStatus').textContent='';$('c360Incident').textContent='';$('c360ContactStatus').textContent='';owner=who;if(owner)loadPreference();}open.hidden=!who;if(vidaOpen)vidaOpen.hidden=!who;root.hidden=!who;if(!who&&!tab.hidden)$('nav-inicio')?.click();if(valid())renderIncidentStatus();}
function enter(){sync();if(!owner||tab.hidden||active)return;active=true;epoch++;history.replaceChildren();input.value='';cloud.checked=false;voice.checked=false;cloudHistory=[];loadPreference();greeting();controls();renderIncidentStatus();root.scrollIntoView({block:'start'});}
function leave(){if(!active&&!listening&&!reading&&!pending)return;active=false;interrupt(true);clearFamily();pose('despedida');}
function launch(){sync();if(!owner)return;$('nav-compania360')?.click();enter();}
async function speak(text,mood){if(!valid()||!voice.checked)return;const id=++speechId;reading=true;controls();pose(mood,'Preparando la voz…');
 try{if(native()){await native().speakCompanion({text});}else if(window.speechSynthesis&&window.SpeechSynthesisUtterance){await new Promise((resolve,reject)=>{const u=new SpeechSynthesisUtterance(text);u.lang='es-AR';u.rate=.9;u.onstart=()=>{if(valid()&&id===speechId)pose('hablando');};u.onend=resolve;u.onerror=reject;window.speechSynthesis.speak(u);});}else throw Error('Voz no disponible');}
 catch(_){if(valid()&&id===speechId)pose(mood,'No se pudo reproducir la voz. Podés leer la respuesta.');}
 finally{if(id===speechId){reading=false;controls();if(valid()&&(state==='hablando'||status.textContent==='Preparando la voz…'))pose(mood);}}}
async function localOrCloud(text,classification,mark){if(classification.kind!=='chat'||!cloud.checked||!navigator.onLine||!C.safeCloudText(text))return {text:classification.reply,mood:classification.mood,cloud:false};
 const sb=S._getState?.()?.supabase;const session=await sb?.auth.getSession();if(mark!==epoch||!valid()||!cloud.checked)throw Error('session');
 const token=session?.data?.session?.access_token;if(!token)throw Error('session');
 const controller=new AbortController();pending=controller;const timer=setTimeout(()=>controller.abort(),25000);
 try{const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({message:text,history:cloudHistory.slice(-4),consent:true}),signal:controller.signal,cache:'no-store',credentials:'omit',redirect:'error'});
 const j=await r.json();if(!r.ok||!C.safeReply(j.reply))throw Error('provider');return {text:j.reply,mood:classification.mood,cloud:true};}
 finally{clearTimeout(timer);if(pending===controller)pending=null;}}
// Operational controls use only deterministic, allowlisted destinations and existing EMP APIs.
function renderIncidentStatus(){if(!valid())return;const p=$('c360Incident');const value=C.incidentStatus(S.getMyIncidents?.()||[],navigator.onLine);if(p&&p.textContent!==value)p.textContent=value;}
function clearFamily(){const box=$('c360FamilyChoices');if(box)box.hidden=true;$('c360FamilyList')?.replaceChildren();if($('c360FamilyStatus'))$('c360FamilyStatus').textContent='';}
function pauseForAssistance(){if(!valid())return;interrupt(false);pose('preocupacion','Asistencia prioritaria · conversación detenida');}
function phoneFor(action){return C.dialTarget(action,S.getActiveContext?.()?.base?.phone||$('btnCallBase')?.getAttribute('href')?.replace(/^tel:/,''));}
function contactStatus(t){const p=$('c360ContactStatus');if(p)p.textContent=t;}
async function dial(number,label){if(!valid()||!number||!(/^(107|911|100|\+?\d{6,15})$/.test(number)))return;
 const who=owner;
 pauseForAssistance();
 contactStatus('Número: '+number+' · el teléfono debe confirmar la llamada.');
 if(!confirm('¿Abrir el teléfono para llamar a '+label+' ('+number+')?')){contactStatus('Llamada cancelada.');return;}
 if(!valid()||who!==owner)return;
 try{if(window.Capacitor?.isNativePlatform?.()){
   await native().openDialer({number});
   if(valid()&&who===owner)contactStatus('Marcador abierto. Todavía no se confirmó ninguna llamada.');
 }else{window.location.href='tel:'+number;}
 }catch(_){if(valid()&&who===owner)contactStatus('No se pudo abrir el teléfono. Marcá '+number+' manualmente.');}
}
async function showFamily(){if(!valid())return;pauseForAssistance();const mark=epoch,who=owner,box=$('c360FamilyChoices'),list=$('c360FamilyList'),status=$('c360FamilyStatus');clearFamily();box.hidden=false;status.textContent='Consultando contactos autorizados…';
 try{const rows=await S.listFamilyContacts();if(mark!==epoch||!valid()||who!==owner||box.hidden)return;
  const contacts=(Array.isArray(rows)?rows:[]).filter(x=>x.activo===true&&x.estado_vinculacion==='ACEPTADA'&&x.consentimiento_titular===true&&C.phone(x.telefono));
  for(const item of contacts){const b=document.createElement('button');b.type='button';b.textContent='Llamar a '+String(item.nombre||'mi familiar');b.onclick=e=>{if(e.isTrusted&&valid()&&owner===who)void dial(C.phone(item.telefono),String(item.nombre||'tu familiar'));};list.append(b);}
  status.textContent=contacts.length?'Elegí el contacto. No se envía ningún aviso ni se comparte la conversación.':'No hay contactos aceptados con teléfono disponible. Revisá Mi familia.';
  box.scrollIntoView({block:'nearest'});
 }catch(_){if(mark===epoch&&valid()&&who===owner&&!box.hidden)status.textContent='No se pudieron consultar los contactos. Podés utilizar tu teléfono habitual.';}
}
function selectAction(target){if(!valid())return;if(target==='status'){renderIncidentStatus();$('c360Incident').scrollIntoView({block:'center'});return;}const b=Array.from(root.querySelectorAll('[data-c360-action]')).find(x=>x.dataset.c360Action===target);if(b){b.focus();b.scrollIntoView({block:'center'});}}
function handleAction(e){if(!e.isTrusted||!valid())return;const action=e.currentTarget.dataset.c360Action;if(action==='family-call'){void showFamily();return;}const number=phoneFor(action);if(!number){contactStatus('Número de EMP no disponible. Utilizá las opciones de emergencia o consultá tu base.');return;}const labels={'call-emp':'EMP','call-107':'SAME','call-911':'Policía / emergencias','call-100':'Bomberos'};if(Object.hasOwn(labels,action))void dial(number,labels[action]);}

async function submit(event){event?.preventDefault();if(!valid()||busy||listening||reading)return;const text=input.value.trim().slice(0,420);if(!text)return;input.value='';bubble('socio',text);const classification=C.classify(text);
 if(classification.kind==='action'){bubble('compania',classification.reply);lastReply=classification.reply;pose('preocupacion');selectAction(classification.target);void speak(lastReply,'preocupacion');return;}
 if(classification.kind==='route'){bubble('compania',classification.reply);route(classification.target);return;}
 if(classification.kind==='sos'){bubble('compania',classification.reply);lastReply=classification.reply;pose('preocupacion');$('c360ConfirmSOS').focus();void speak(lastReply,'preocupacion');return;}
 const mark=epoch;busy=true;controls();pose('calma','Preparando una respuesta…');let result;
 try{result=await localOrCloud(text,classification,mark);}catch(_){result={text:classification.reply,mood:classification.mood,cloud:false,offline:true};}
 if(mark!==epoch||!valid())return;busy=false;controls();lastReply=result.text;bubble('compania',result.text);pose(result.mood,result.offline?'Gemini no disponible · respuesta local':undefined);
 if(result.cloud){cloudHistory.push({role:'user',text},{role:'model',text:result.text});cloudHistory=cloudHistory.slice(-4);}
 void speak(lastReply,result.mood);
}
async function listen(){if(!valid()||busy||reading||listening||!native())return;const mark=epoch;listening=true;controls();pose('reposo','Preparando micrófono · podés cancelar');
 try{const r=await native().listen({mode:'conversation'});if(mark!==epoch||!valid()||!listening)return;input.value=String(r.text||'').slice(0,420);const type=C.classify(input.value);pose(type.kind==='sos'?'preocupacion':'calma',type.kind==='sos'?'Si necesitás ayuda urgente, abrí SOS. Revisá lo que se reconoció.':'Revisá lo reconocido y pulsá Enviar.');if(type.kind==='sos')$('c360ConfirmSOS').focus();else input.focus();}
 catch(_){if(mark===epoch&&valid()&&listening)pose('reposo','No se pudo escuchar o se canceló. Podés escribir.');}
 finally{if(mark===epoch){listening=false;controls();}}}
open.onclick=launch;if(vidaOpen)vidaOpen.onclick=launch;$('c360Back').onclick=()=>route('inicio');$('c360SOS').onclick=()=>route('sos');
$('c360Form').onsubmit=submit;mic.onclick=listen;cancel.onclick=()=>{epoch++;stopVoice();pose('reposo','Escucha cancelada');};
stop.onclick=()=>{stopVoice();pose('reposo','Voz detenida');};voice.onchange=()=>{if(!voice.checked&&reading){stopVoice();pose('reposo');}};
cloud.onchange=()=>{if(cloud.checked&&!confirm('¿Autorizás enviar el texto de esta conversación a Google Gemini? Evitá datos identificatorios o de salud. Podés desactivarlo cuando quieras.'))cloud.checked=false;if(!cloud.checked){cloudHistory=[];if(busy){epoch++;pending?.abort();pending=null;busy=false;controls();pose('reposo','Conexión con Gemini desactivada.');}}};
motion.onchange=()=>pose(state,status.textContent);$('c360Clear').onclick=()=>{interrupt(true);if(valid())greeting();};
$('c360Remember').onclick=()=>{if(!valid())return;try{if(interest.value)localStorage.setItem(key(owner),interest.value);else localStorage.removeItem(key(owner));pose('calma','Preferencia guardada en este dispositivo.');}catch(_){pose('calma','No se pudo guardar la preferencia.');}};
$('c360Forget').onclick=()=>{if(!valid())return;try{localStorage.removeItem(key(owner));interest.value='';pose('calma','Preferencia eliminada.');}catch(_){pose('calma','No se pudo eliminar la preferencia.');}};
root.querySelectorAll('[data-c360-route]').forEach(b=>b.onclick=()=>route(b.dataset.c360Route));
root.querySelectorAll('[data-c360-action]').forEach(b=>b.addEventListener('click',handleAction));
$('c360FamilyClose').onclick=clearFamily;
document.addEventListener('click',e=>{const target=e.target.closest('#appNormal .bottom-nav .nav-btn')?.dataset.target;if(target==='compania360')enter();else if(target)leave();});
new MutationObserver(()=>{if(tab.hidden)leave();else enter();}).observe(tab,{attributes:true,attributeFilter:['hidden']});
document.addEventListener('visibilitychange',()=>{if(document.hidden){interrupt(true);clearFamily();if(active)pose('reposo','Conversación pausada');}else{sync();if(valid()&&!history.children.length)greeting();}});
window.addEventListener('pagehide',()=>interrupt(true));
document.addEventListener('pointerdown',e=>{if(e.target.closest?.('#btnSOS,#btnSOSInicio,#nav-sos,#empAccessibilityToggle')&&active){interrupt(true);pose('reposo','Conversación pausada');}},true);
try{if(window.Capacitor?.isNativePlatform?.())window.Capacitor.Plugins.App?.addListener('appStateChange',e=>{if(!e.isActive&&active){interrupt(true);clearFamily();pose('reposo','Conversación pausada');}});}catch(_){}
try{const n=native();if(n?.addListener){Promise.resolve(n.addListener('companionMicActive',()=>{if(valid()&&listening)pose('escuchando');})).catch(()=>{});Promise.resolve(n.addListener('companionSpeechActive',()=>{if(valid()&&reading)pose('hablando');})).catch(()=>{});}}catch(_){}
S.subscribe?.(()=>sync());setInterval(sync,1000);
window.Compania360={pauseForAssistance,beforeLogout(){leave();owner=null;root.hidden=true;open.hidden=true;if(vidaOpen)vidaOpen.hidden=true;},refreshSession:sync};
sync();
})();
