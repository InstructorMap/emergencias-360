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
const labels={reposo:'Tocá Hablar para conversar',saludo:'Hola, qué gusto verte',escuchando:'Escuchando… hablá con tranquilidad',hablando:'Hablando',empatia:'Te escucho',alegria:'Me alegra escucharte',preocupacion:'Estoy atenta',calma:'A tu disposición',despedida:'Hasta pronto'};
const still={reposo:'neutral',saludo:'saludo-alegre',escuchando:'escucha-atenta',hablando:'boca-e',empatia:'calma',alegria:'sonrisa',preocupacion:'escucha-atenta',calma:'calma',despedida:'sonrisa-suave'};
const animated=new Set(['reposo','saludo','escuchando','hablando','empatia','alegria','preocupacion','despedida']);
const preferReduced=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
let owner=null,active=false,epoch=0,state='reposo',pending=null,listening=false,reading=false,busy=false,permissionPrompt=false,lastReply='',speechId=0,cloudHistory=[],bgBusy=false,bgRunning=false,bgError='',nativeCheck=false;
const valid=()=>active&&owner&&current()===owner&&!tab.hidden&&!document.hidden;
function pose(next,message){state=next;root.dataset.state=next;const name=motion.checked||preferReduced()||!animated.has(next)?still[next]||'neutral':next;avatar.src='assets/compania360/avatar/'+name+'.webp';status.textContent=message||labels[next]||labels.reposo;}
function controls(){mic.hidden=listening||reading;mic.disabled=busy||!native();send.disabled=busy||listening||reading;cancel.hidden=!listening;stop.hidden=!reading;cloud.disabled=false;$('c360Repeat').disabled=!lastReply||reading||listening||busy;if(!listening){$('c360Partial').hidden=true;$('c360Partial').textContent='';}}
let lastScope=null;function visibility(){const local=active&&!tab.hidden&&!document.hidden;document.body.classList.toggle('c360-active',active&&!tab.hidden);if(local!==lastScope){lastScope=local;void native()?.setCompanionForeground?.({active:local}).catch(()=>{});}const nav=document.querySelector('#appNormal .bottom-nav');if(nav?.offsetHeight)document.body.style.setProperty('--c360-nav-height',nav.offsetHeight+'px');}
function panel(buttonId,panelId,show,scroll=true){const button=$(buttonId),box=$(panelId);if(!button||!box)return false;const opened=show??box.hidden;box.hidden=!opened;button.setAttribute('aria-expanded',String(opened));if(opened&&scroll)box.scrollIntoView({block:'nearest',behavior:'instant'});return opened;}
function closePanels(){for(const ids of [['c360Settings','c360SettingsPanel'],['c360More','c360MorePanel'],['c360Help','c360EmergencyDetails'],['c360Write','c360Form']])panel(...ids,false,false);}
function failure(e,fallback){const msg=String(e?.message||'');return /permiso/i.test(msg)?'Permití el micrófono de EMP en los ajustes del teléfono.':/no se detectó|agotado/i.test(msg)?'No escuché palabras. Tocá Hablar e intentá otra vez.':/modelo/i.test(msg)?'No se pudo cargar el reconocimiento local. Intentá nuevamente.':/voz|español|motor/i.test(msg)?'Voz de Android no disponible. Entrá en Ajustes → Configurar voz.':fallback;}
function bubble(who,text){const box=document.createElement('div'),whoLabel=document.createElement('strong'),content=document.createElement('div');box.className='c360-bubble';box.dataset.speaker=who;whoLabel.className='c360-who';whoLabel.textContent=who==='socio'?'Vos':'Clara';content.textContent=text;box.append(whoLabel,content);history.append(box);while(history.children.length>18)history.firstChild.remove();history.scrollTop=history.scrollHeight;}
function stopVoice(){if(listening)void native()?.cancelListen?.().catch(()=>{});permissionPrompt=false;if(reading){void native()?.stopCompanion?.().catch(()=>{});try{window.speechSynthesis?.cancel();}catch(_){}}speechId++;listening=false;reading=false;controls();}
function interrupt(wipe=false){epoch++;pending?.abort();pending=null;busy=false;stopVoice();cloudHistory=[];cloud.checked=false;if(wipe){history.replaceChildren();input.value='';lastReply='';}controls();}
function route(target){if(!valid())return;
 const services={'service-consulta':'consulta','service-domicilio':'domicilio','service-traslado':'traslado'};
 if(Object.hasOwn(services,target)){const kind=services[target];leave();($('nav-asistencia')||$('nav-inicio'))?.click();const host=$('empTriaje');const button=host?.querySelector('[data-kind="'+kind+'"]');if(button){button.click();button.focus();host.scrollIntoView({block:'start'});}return;}
 if(window.SocioUI&&['med','family','salud','asistencia','solicitudes','alertas'].includes(target)){leave();window.SocioUI.go(target);return;}
 const map={med:['ficha','account-med'],family:['ficha','account-family'],games:['vida360','games'],water:['vida360','water'],steps:['vida360','steps'],mood:['vida360','mood']};const [nav,section]=map[target]||[target];if(!['inicio','ficha','credencial','vida360','sos'].includes(nav))return;leave();$('nav-'+nav)?.click();if(nav==='vida360'&&section)window.Vida360?.openSection(section);if(nav==='ficha'&&section){const d=$(section);if(d){d.open=true;d.scrollIntoView({block:'start'});}}}
function greeting(read=true){const name=String(S.getActiveProfile()?.nombre||'').trim().split(/[ ,]+/)[0];let t='Hola'+(name?', '+name:'')+'. Soy Clara, tu acompañante de EMP. ¿Cómo estás hoy?';if(interest.value==='games')t+=' Si querés, podemos jugar.';if(interest.value==='steps')t+=' También podemos ver tu actividad.';bubble('compania',t);lastReply=t;pose('saludo');controls();if(read)void speak(t,'saludo');}
function preference(k,value){
 if(!owner)return null;
 const id='emp-clara:'+owner+':'+k;
 try{if(value!=null)localStorage.setItem(id,value);return localStorage.getItem(id);}catch{return null;}
}
function loadPreference(){interest.value='';motion.checked=!!preferReduced();try{const p=localStorage.getItem(key(owner));if(['games','steps','chat'].includes(p))interest.value=p;}catch(_){}}
function sync(){const who=current();if(who!==owner){if(owner)void native()?.stopCompanionBackground?.().catch(()=>{});leave();$('c360DispatchStatus').textContent='';$('c360Incident').textContent='';$('c360ContactStatus').textContent='';owner=who;if(owner)loadPreference();}open.hidden=!who;if(vidaOpen)vidaOpen.hidden=!who;root.hidden=!who;$('nav-compania360').hidden=!who;if(!who&&!tab.hidden)$('nav-inicio')?.click();if(valid())renderIncidentStatus();if(who)void checkNativeBackground();}
function enter(){sync();if(!owner||tab.hidden||active)return;active=true;epoch++;history.replaceChildren();input.value='';cloud.checked=preference('online')==='yes';voice.checked=preference('speech')!=='no';cloudHistory=[];loadPreference();closePanels();visibility();tab.scrollTop=0;greeting();controls();renderIncidentStatus();}
function leave(){if(!active&&!listening&&!reading&&!pending)return;active=false;interrupt(true);clearFamily();closePanels();visibility();pose('despedida');}
function launch(){sync();if(!owner)return;$('nav-compania360')?.click();enter();}
async function speak(text,mood,force=false){if(!valid()||(!voice.checked&&!force))return;text=text.replace(/\bEMP\b/gi,'emep');const id=++speechId;reading=true;controls();pose(mood,'Preparando la voz…');
 try{if(native()){await native().speakCompanion({text});}else if(window.speechSynthesis&&window.SpeechSynthesisUtterance){await new Promise((resolve,reject)=>{const u=new SpeechSynthesisUtterance(text);u.lang='es-AR';u.rate=.9;u.onstart=()=>{if(valid()&&id===speechId)pose('hablando');};u.onend=resolve;u.onerror=reject;window.speechSynthesis.speak(u);});}else throw Error('Voz no disponible');return id===speechId&&valid();}
 catch(e){if(valid()&&id===speechId)pose(mood,failure(e,'No se pudo reproducir la voz. Probá Repetir o Configurar voz.'));}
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
function selectAction(target){if(!valid())return;if(target==='family-call')panel('c360More','c360MorePanel',true,false);else panel('c360Help','c360EmergencyDetails',true,false);if(target==='status'){renderIncidentStatus();$('c360Incident').scrollIntoView({block:'center'});return;}const b=Array.from(root.querySelectorAll('[data-c360-action]')).find(x=>x.dataset.c360Action===target);if(b){b.focus();b.scrollIntoView({block:'center'});}}
function handleAction(e){if(!e.isTrusted||!valid())return;const action=e.currentTarget.dataset.c360Action;if(action==='family-call'){void showFamily();return;}const number=phoneFor(action);if(!number){contactStatus('Número de EMP no disponible. Utilizá las opciones de emergencia o consultá tu base.');return;}const labels={'call-emp':'EMP','call-107':'SAME','call-911':'Policía / emergencias','call-100':'Bomberos'};if(Object.hasOwn(labels,action))void dial(number,labels[action]);}

// Solo se acepta una respuesta final del micrófono local a una pregunta recién pronunciada.
// Los mensajes escritos, parciales y respuestas remotas no llegan a esta función.
let sendConfirmed=null;
async function askLocal(question,target,row){
 const who=owner,mark=epoch;
 const currentTurn=()=>valid()&&owner===who&&mark===epoch;
 bubble('compania',question);lastReply=question;
 if(!voice.checked||!native()?.listen||!(await speak(question,'preocupacion'))||!currentTurn())return;
 listening=true;controls();pose('escuchando','Decí sí o no. Para cancelar, tocá Detener escucha.');
 const start=performance.now();
 let yes=false;
 try{
   const answer=await native().listen({mode:'confirmation',target});
   yes=performance.now()-start<11000&&answer?.confirmed===true&&
     (target==='sos'?['si','si enviar alerta','si necesito ayuda']:['si','si ya la tome']).includes(C.normalize(answer.text));
 }catch{}finally{if(mark===epoch){listening=false;controls();}}
 if(!currentTurn())return;
 let message=target==='sos'?'No envié ninguna alerta. Si necesitás ayuda, usá SOS o llamá por teléfono.':'No registré la toma.';
 if(yes){
   if(target==='sos'){
     const response=await sendConfirmed?.(who);
     message=response||'No se confirmó el envío. Revisá SOS o llamá por teléfono.';
   }else{
     const confirmed=await window.SocioDoseActions?.confirmDose(row);
     message=confirmed?'Listo. Registré tu confirmación.':'No pude registrar la toma. Revisá Mi medicación.';
   }
 }
 if(currentTurn()){lastReply=message;bubble('compania',message);void speak(message,'calma');}
}
async function handleDose(spoken){
 const m=window.SocioMedication;
 const list=m?m.today(S.getMedications(),S.getDoseHistory(),new Date()).filter(d=>!d.confirmed&&Date.parse(d.scheduledAt)<=Date.now()):[];
 if(spoken&&voice.checked&&list.length===1&&list[0].id){
   const row=list[0];
   return askLocal('¿Confirmás que ya tomaste '+row.med.nombre+' del horario de las '+row.hora+'? Decí sí o no.','med',row);
 }
 const mark=epoch;
 const t='No registré ninguna toma. Revisá el horario y confirmá solo la que realizaste.';
 bubble('compania',t);await speak(t,'calma');if(valid()&&mark===epoch)route('med');
}
async function submit(event,spoken){event?.preventDefault();if(!valid()||busy||listening||reading)return;const text=String(spoken??input.value).trim().slice(0,420);if(!text)return;input.value='';bubble('socio',text);const classification=C.classify(text);
 if(classification.kind==='dose')return handleDose(!!spoken);
 if(classification.kind==='action'){bubble('compania',classification.reply);lastReply=classification.reply;pose('preocupacion');selectAction(classification.target);void speak(lastReply,'preocupacion');return;}
 if(classification.kind==='route'){bubble('compania',classification.reply);lastReply=classification.reply;const mark=epoch;await speak(lastReply,'saludo');if(mark===epoch&&valid())route(classification.target);return;}
 if(classification.kind==='sos'){bubble('compania',classification.reply);lastReply=classification.reply;pose('preocupacion');panel('c360Help','c360EmergencyDetails',true,false);$('c360ConfirmSOS').focus();
 if(spoken&&voice.checked&&sendConfirmed&&!/quiero morir|suicid|matarme|hacerme daño|no quiero vivir/i.test(text))
   return askLocal('¿Necesitás ayuda? ¿Envío ahora una alerta de emergencia a Central EMP? Decí sí o no.','sos');
 void speak(lastReply,'preocupacion');return;}
 const mark=epoch;busy=true;controls();pose('calma','Preparando una respuesta…');let result;
 try{result=await localOrCloud(text,classification,mark);}catch(_){result={text:classification.reply,mood:classification.mood,cloud:false,offline:true};}
 if(mark!==epoch||!valid())return;busy=false;controls();lastReply=result.text;bubble('compania',result.text);pose(result.mood,result.offline?'Seguimos conversando sin conexión':undefined);
 if(result.cloud){cloudHistory.push({role:'user',text},{role:'model',text:result.text});cloudHistory=cloudHistory.slice(-4);}
 void speak(lastReply,result.mood);
}
async function checkNativeBackground(){
 const n=native();if(!n||nativeCheck||(!n.companionBackgroundStatus&&!n.consumeCompanionWake)||document.hidden)return;
 nativeCheck=true;
 try{
  if(n.companionBackgroundStatus){
   const r=await n.companionBackgroundStatus();bgRunning=!!r.running;
   const p=$('c360BackgroundStatus'),button=$('c360BackgroundToggle'),text=bgError||String(r.status||'Desactivado');
   if(p&&p.textContent!==text)p.textContent=text;
   if(button){button.disabled=bgBusy;button.textContent=bgRunning?'Desactivar escucha local':'Activar escucha local';}
  }
  if(n.consumeCompanionWake&&current()===owner){const r=await n.consumeCompanionWake();if(r.target==='help'){leave();$('nav-sos')?.click();}else if(r.target==='companion')launch();}
 }catch(_){}finally{nativeCheck=false;}
}
async function voiceSession(){
 const who=current(),p=S.getActiveProfile();
 const session=(await S._getState?.()?.supabase?.auth?.getSession())?.data?.session;
 if(!who||who!==current()||session?.user?.id!==who||p.userId!==who||!session?.access_token||!p.dni)return {};
 return {owner:who,token:session.access_token,api:window.E360SupabaseConfig.ANON_KEY,dni:p.dni,
         base:p.baseId,expiresAt:session.expires_at};
}
async function renewVoiceSession(){
 const n=native();if(!bgRunning||!n?.refreshCompanionSession||!owner||current()!==owner||document.hidden)return;
 try{const auth=await voiceSession();if(auth.owner&&auth.owner===owner)await n.refreshCompanionSession(auth);}catch{}
}
setInterval(renewVoiceSession,60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void renewVoiceSession();});
async function toggleBackground(){
 if(!valid()||bgBusy)return;const n=native(),p=$('c360BackgroundStatus'),button=$('c360BackgroundToggle');bgError='';
 if(!n?.startCompanionBackground){p.textContent='Disponible en Android con la APK actualizada.';return;}
 bgBusy=true;button.disabled=true;
 try{
  if(bgRunning){await n.stopCompanionBackground();bgRunning=false;p.textContent='Desactivando…';return;}
  if(!confirm('¿Activás la escucha local de palabras de ayuda incluso con la app minimizada? Android mostrará el micrófono y una notificación con opción de desactivar. Si detecta un pedido de ayuda, Clara preguntará si querés enviar un SOS real. Si respondés sí, avisará a Central con tu sesión vigente, sin capturar GPS en segundo plano. Otras voces cercanas podrían responder. Podés detener la escucha desde la notificación.'))return;
  permissionPrompt=true;
  const micGrant=await n.requestCompanionMic();if(!micGrant?.granted)throw Error('Permiso de micrófono denegado');
  const notifGrant=await n.requestCompanionNotifications();if(!notifGrant?.granted)throw Error('Permití las notificaciones para que la escucha permanezca visible.');
  for(let i=0;i<10&&document.hidden;i++)await new Promise(r=>setTimeout(r,200));
  if(!valid())return;
  const context=await voiceSession();if(!valid())return;await n.startCompanionBackground(context);p.textContent='Activando…';bgRunning=true;
 }catch(e){bgError=String(e?.message||'No se pudo activar el acompañamiento.');p.textContent=bgError;}
 finally{permissionPrompt=false;bgBusy=false;button.disabled=false;void checkNativeBackground();}
}
async function listen(){
 if(!valid()||busy||reading||listening||!native())return;
 const mark=epoch;listening=true;controls();pose('reposo','Preparando micrófono…');
 let words='';
 try{
  if(native().requestCompanionMic){
   permissionPrompt=true;
   const grant=await native().requestCompanionMic();
   if(mark!==epoch||!listening)return;if(!grant?.granted)throw Error('Permiso de micrófono denegado');
   // A system permission dialog may transiently pause the WebView, before recording begins.
   for(let i=0;i<10&&document.hidden&&mark===epoch;i++)await new Promise(r=>setTimeout(r,200));
   permissionPrompt=false;
  }
  if(mark!==epoch||!valid()||!listening)return;
  const r=await native().listen({mode:'conversation'});
  if(mark!==epoch||!valid()||!listening)return;
  words=String(r.text||'').trim().slice(0,420);
  if(!words)throw Error('No se detectó voz');
 }catch(e){if(mark===epoch&&valid()&&listening)pose('reposo',failure(e,'No pude escucharte. Probá de nuevo o escribí.'));
 }finally{if(mark===epoch){permissionPrompt=false;listening=false;controls();}}
 if(words&&mark===epoch&&valid())await submit(null,words);
}
open.onclick=launch;if(vidaOpen)vidaOpen.onclick=launch;$('c360Back').onclick=()=>route('inicio');$('c360SOS').onclick=()=>route('sos');
$('c360Form').onsubmit=submit;mic.onclick=e=>{if(e.isTrusted)void listen();};
$('c360Write').onclick=()=>{if(panel('c360Write','c360Form'))input.focus();};
$('c360BackgroundToggle').onclick=toggleBackground;
$('c360Settings').onclick=()=>panel('c360Settings','c360SettingsPanel');
$('c360More').onclick=()=>panel('c360More','c360MorePanel');
$('c360Help').onclick=()=>panel('c360Help','c360EmergencyDetails');
$('c360Repeat').onclick=()=>{if(lastReply)void speak(lastReply,'calma',true);};
$('c360VoiceSetup').onclick=async()=>{try{if(!native()?.openVoiceSettings)throw Error();await native().openVoiceSettings();}catch(_){pose('reposo','Abrí Ajustes del teléfono → Texto a voz y seleccioná una voz en español.');}};cancel.onclick=()=>{epoch++;stopVoice();pose('reposo','Escucha cancelada');};
stop.onclick=()=>{stopVoice();pose('reposo','Voz detenida');};voice.onchange=()=>{preference('speech',voice.checked?'yes':'no');if(!voice.checked&&reading){stopVoice();pose('reposo');}else if(voice.checked&&lastReply&&!listening&&!busy)void speak(lastReply,'calma');};
cloud.onchange=()=>{if(cloud.checked&&!confirm('¿Autorizás enviar a Google Gemini el texto que escribas o se reconozca cuando pulses Hablar? No incluyas datos personales ni médicos. Podés desactivarlo cuando quieras.'))cloud.checked=false;preference('online',cloud.checked?'yes':'no');if(!cloud.checked){cloudHistory=[];if(busy){epoch++;pending?.abort();pending=null;busy=false;controls();pose('reposo','Conversación en línea desactivada.');}}};
motion.onchange=()=>pose(state,status.textContent);$('c360Clear').onclick=()=>{interrupt(true);if(valid())greeting();};
$('c360Remember').onclick=()=>{if(!valid())return;try{if(interest.value)localStorage.setItem(key(owner),interest.value);else localStorage.removeItem(key(owner));pose('calma','Preferencia guardada en este dispositivo.');}catch(_){pose('calma','No se pudo guardar la preferencia.');}};
$('c360Forget').onclick=()=>{if(!valid())return;try{localStorage.removeItem(key(owner));interest.value='';pose('calma','Preferencia eliminada.');}catch(_){pose('calma','No se pudo eliminar la preferencia.');}};
root.querySelectorAll('[data-c360-route]').forEach(b=>b.onclick=()=>route(b.dataset.c360Route));
root.querySelectorAll('[data-c360-action]').forEach(b=>b.addEventListener('click',handleAction));
$('c360FamilyClose').onclick=clearFamily;
document.addEventListener('click',e=>{const target=e.target.closest('#appNormal .bottom-nav .nav-btn')?.dataset.target;if(target==='compania360')enter();else if(target)leave();});
new MutationObserver(()=>{if(tab.hidden)leave();else enter();}).observe(tab,{attributes:true,attributeFilter:['hidden']});
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(permissionPrompt)return;lastScope=null;visibility();interrupt(true);clearFamily();if(active)pose('reposo','Conversación pausada');}else{visibility();sync();if(valid()&&!history.children.length)greeting(false);}});
window.addEventListener('pagehide',()=>interrupt(true));
document.addEventListener('pointerdown',e=>{if(e.target.closest?.('#btnSOS,#btnSOSInicio,#nav-sos,#empAccessibilityToggle')&&active){interrupt(true);pose('reposo','Conversación pausada');}},true);
try{if(window.Capacitor?.isNativePlatform?.())window.Capacitor.Plugins.App?.addListener('appStateChange',e=>{if(!e.isActive&&active&&!permissionPrompt){lastScope=null;void native()?.setCompanionForeground?.({active:false}).catch(()=>{});interrupt(true);clearFamily();pose('reposo','Conversación pausada');}else if(e.isActive){lastScope=null;visibility();sync();}});}catch(_){}
try{const n=native();if(n?.addListener){Promise.resolve(n.addListener('companionMicActive',()=>{if(valid()&&listening)pose('escuchando');})).catch(()=>{});Promise.resolve(n.addListener('companionPartial',e=>{if(valid()&&listening){$('c360Partial').textContent=String(e.text||'').slice(0,180);$('c360Partial').hidden=!e.text;}})).catch(()=>{});Promise.resolve(n.addListener('companionSpeechActive',()=>{if(valid()&&reading)pose('hablando');})).catch(()=>{});}}catch(_){}
S.subscribe?.(()=>sync());setInterval(sync,1000);window.addEventListener('resize',visibility);if(window.ResizeObserver){const nav=document.querySelector('#appNormal .bottom-nav');if(nav)new ResizeObserver(visibility).observe(nav);}
window.Compania360={bindSOS(fn){if(!sendConfirmed)sendConfirmed=fn;},pauseForAssistance,async beforeLogout(){const stopped=native()?.stopCompanionBackground?.().catch(()=>{});leave();owner=null;root.hidden=true;open.hidden=true;$('nav-compania360').hidden=true;if(vidaOpen)vidaOpen.hidden=true;await stopped;},refreshSession:sync};
sync();
})();
