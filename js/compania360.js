/* EMP Compañía 360: explicit consent, operational actions never execute from Gemini. */
(function(){
'use strict';
const C=window.Compania360Core,S=window.E360Store,$=id=>document.getElementById(id);
const root=$('compania360'),tab=$('tab-compania360'),open=$('compania360Open'),vidaOpen=$('compania360VidaOpen');
if(!C||!S||!root||!tab||!open)return;
const avatar=$('c360Avatar'),status=$('c360Status'),history=$('c360History'),input=$('c360Input'),mic=$('c360Mic'),send=$('c360Send'),cancel=$('c360Cancel'),stop=$('c360Stop'),cloud=$('c360Cloud'),voice=$('c360Voice'),motion=$('c360Motion'),interest=$('c360Interest');
const native=()=>window.Capacitor?.Plugins?.SocioAccessibility;
function current(){
 const p=S.getActiveProfile(),id=S.getUser()?.id;
 return S.isLoggedIn()&&p?.role==='socio'&&!p.mustChangePassword&&(!p.userId||p.userId===id)?id:null;
}
const key=id=>'emp-compania360-preference-v1:'+id;
const endpoint='https://udvpgthitdxtkicenits.supabase.co/functions/v1/emp-compania360-chat';
const labels={reposo:'Lista para conversar',saludo:'Hola, qué gusto verte',escuchando:'Escuchando… hablá con tranquilidad',hablando:'Emma está hablando',empatia:'Te escucho',alegria:'Me alegra escucharte',preocupacion:'Estoy atenta',calma:'A tu disposición',despedida:'Hasta pronto'};
const face=window.EmmaPresencia?.mount(avatar),dialog=window.EmmaDialogo?.create(C.normalize);
const voiceMode=$('emmaVoiceMode');
let speakingText='',stopClip=null,voiceIndex=null,watch=null;
function loadClips(){
 if(!voiceIndex)voiceIndex=fetch('assets/compania360/voz/indice.json').then(r=>r.ok?r.json():null).catch(()=>null);
 return voiceIndex;
}
const preferReduced=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
let owner=null,active=false,epoch=0,state='reposo',pending=null,listening=false,reading=false,busy=false,permissionPrompt=false,lastReply='',speechId=0,cloudHistory=[],bgBusy=false,bgRunning=false,bgError='',nativeCheck=false;
let live=false,loopTimer=0,awaitingSOS=false,dispatching=false;
const valid=()=>active&&owner&&current()===owner&&!tab.hidden&&!document.hidden&&!$('appNormal')?.hidden;
function pose(next,message){
 state=next;
 const still=motion.checked||!!preferReduced();
 root.toggleAttribute('data-static',still);root.dataset.state=next;
 face?.pose(next,!!valid(),still);
 status.textContent=message||labels[next]||labels.reposo;
}
function controls(){
 mic.hidden=listening||reading||live||awaitingSOS||dispatching;
 mic.disabled=busy||!native()?.listen;
 send.disabled=busy||live||listening||reading||awaitingSOS||dispatching;
 cancel.hidden=!listening;
 cancel.textContent=awaitingSOS?'Cancelar pedido':'Terminar conversación';
 stop.hidden=!reading;
 stop.textContent=awaitingSOS?'Cancelar pedido':live?'Hablar ahora':'Detener voz';
 $('c360End').hidden=!live||listening||awaitingSOS||dispatching;
 $('c360Repeat').disabled=!lastReply||reading||listening||busy||live||dispatching;
 $('c360HandsHint').hidden=!!awaitingSOS||!!dispatching;
 $('c360HandsHint').textContent=native()?.listen?(live?'Manos libres · Decí «hasta luego» para terminar.':'Tocá Hablar una vez. Emma volverá a escucharte después de cada respuesta.'):'Para conversar por voz, abrí la app de Android.';
 open.setAttribute('aria-pressed',String(live));
 if(!listening){$('c360Partial').hidden=true;$('c360Partial').textContent='';}
}
function endLoop(){
 live=false;clearTimeout(loopTimer);loopTimer=0;
 awaitingSOS=false;delete root.dataset.turn;
}
function resume(mark){
 if(!valid()||!live||mark!==epoch||awaitingSOS||dispatching||busy||reading||listening)return;
 clearTimeout(loopTimer);
 loopTimer=setTimeout(()=>{if(mark===epoch&&valid()&&live)void listen();},180);
}
function finishChat(message){
 interrupt(false);pose('calma',message||'Conversación terminada');
}
async function sayAndResume(text,mood){
 const mark=epoch;
 if(voice.checked&&!(await speak(text,mood))){
   if(mark===epoch){endLoop();controls();}
   return;
 }
 if(mark===epoch)resume(mark);
}
let lastScope=null;function visibility(){const local=active&&!tab.hidden&&!document.hidden&&!$('appNormal')?.hidden;document.body.classList.toggle('c360-active',active&&!tab.hidden);if(local!==lastScope){lastScope=local;void native()?.setCompanionForeground?.({active:local}).catch(()=>{});}const nav=document.querySelector('#appNormal .bottom-nav');if(nav?.offsetHeight)document.body.style.setProperty('--c360-nav-height',nav.offsetHeight+'px');}
function panel(buttonId,panelId,show,scroll=true){const button=$(buttonId),box=$(panelId);if(!button||!box)return false;const opened=show??box.hidden;box.hidden=!opened;button.setAttribute('aria-expanded',String(opened));if(opened&&scroll)box.scrollIntoView({block:'nearest',behavior:'instant'});return opened;}
function closePanels(){for(const ids of [['c360Settings','c360SettingsPanel'],['c360More','c360MorePanel'],['c360Help','c360EmergencyDetails'],['c360Write','c360Form']])panel(...ids,false,false);}
function failure(e,fallback){const msg=String(e?.message||'');return /permiso/i.test(msg)?'Permití el micrófono de EMP en los ajustes del teléfono.':/no se detectó|agotado/i.test(msg)?'No escuché palabras. Tocá Hablar e intentá otra vez.':/modelo/i.test(msg)?'No se pudo cargar el reconocimiento local. Intentá nuevamente.':/voz|español|motor/i.test(msg)?'Voz de Android no disponible. Entrá en Ajustes → Configurar voz.':fallback;}
function bubble(who,text){const box=document.createElement('div'),whoLabel=document.createElement('strong'),content=document.createElement('div');box.className='c360-bubble';box.dataset.speaker=who;whoLabel.className='c360-who';whoLabel.textContent=who==='socio'?'Vos':'Emma';content.textContent=text;box.append(whoLabel,content);history.append(box);while(history.children.length>18)history.firstChild.remove();history.scrollTop=history.scrollHeight;}
function stopVoice(){face?.stop();stopClip?.();speakingText='';if(listening)void native()?.cancelListen?.().catch(()=>{});permissionPrompt=false;if(reading){void native()?.stopCompanion?.().catch(()=>{});try{window.speechSynthesis?.cancel();}catch(_){}}speechId++;listening=false;reading=false;controls();}
function interrupt(wipe=false){epoch++;watch=null;dialog?.reset();endLoop();pending?.abort();pending=null;busy=false;stopVoice();cloudHistory=[];if(wipe){history.replaceChildren();input.value='';lastReply='';}controls();}
function route(target){if(!valid())return;
 const services={'service-consulta':'consulta','service-domicilio':'domicilio','service-traslado':'traslado'};
 if(Object.hasOwn(services,target)){const kind=services[target];leave();($('nav-asistencia')||$('nav-inicio'))?.click();const host=$('empTriaje');const button=host?.querySelector('[data-kind="'+kind+'"]');if(button){button.click();button.focus();host.scrollIntoView({block:'start'});}return;}
 if(window.SocioUI&&['med','family','salud','asistencia','solicitudes','alertas'].includes(target)){leave();window.SocioUI.go(target);return;}
 const map={med:['ficha','account-med'],family:['ficha','account-family'],games:['vida360','games'],water:['vida360','water'],steps:['vida360','steps'],mood:['vida360','mood']};const [nav,section]=map[target]||[target];if(!['inicio','ficha','credencial','vida360','sos'].includes(nav))return;leave();$('nav-'+nav)?.click();if(nav==='vida360'&&section)window.Vida360?.openSection(section);if(nav==='ficha'&&section){const d=$(section);if(d){d.open=true;d.scrollIntoView({block:'start'});}}}
function greeting(read=true){
 const name=String(S.getActiveProfile()?.nombre||'').trim().split(/[ ,]+/)[0].slice(0,36);
 const key=interest.value==='games'?'saludoJuegos':interest.value==='steps'?'saludoPasos':'saludo';
 const t=window.EmmaDialogo?.lines[key]||'Hola. Soy Emma, tu acompañante de EMP. ¿Cómo estás hoy?';
 bubble('compania',name?t.replace('Hola.', 'Hola, '+name+'.'):t);
 lastReply=t;pose('saludo');controls();if(read)void sayAndResume(t,'saludo');
}
function preference(k,value){
 if(!owner)return null;
 const id='emp-emma:'+owner+':'+k;
 // Consent for single-turn online chat does not opt anyone into continuous online chat.
 if(k==='speech'&&value==null){
  try{if(!localStorage.getItem(id)&&localStorage.getItem('emp-clara:'+owner+':speech')==='no')localStorage.setItem(id,'no');}catch{}
 }
 try{if(value!=null)localStorage.setItem(id,value);return localStorage.getItem(id);}catch{return null;}
}
function setDock(value){
 const side=['left','right'].includes(value)?value:'center';
 $('emmaPosition').value=side;
 const bar=open.closest('.bottom-nav');if(bar)bar.dataset.emma=side;
}
function loadPreference(){setDock(preference('side'));interest.value='';motion.checked=!!preferReduced()||preference('reduced')==='yes';if(voiceMode)voiceMode.value=preference('voice')==='system'?'system':'emma';try{const p=localStorage.getItem(key(owner));if(['games','steps','chat'].includes(p))interest.value=p;}catch(_){}}
function sync(){const who=current();if(who!==owner){dispatching=false;if(owner)void native()?.stopCompanionBackground?.().catch(()=>{});leave();delete $('c360DispatchStatus').dataset.incident;$('c360DispatchStatus').textContent='';$('c360Incident').textContent='';$('c360ContactStatus').textContent='';owner=who;if(owner)loadPreference();}open.hidden=!who;if(vidaOpen)vidaOpen.hidden=!who;root.hidden=!who;$('nav-compania360').hidden=!who;if(!who&&!tab.hidden)$('nav-inicio')?.click();if(valid())renderIncidentStatus();if(who)void checkNativeBackground();}
let startOnEnter=false;
function enter(){sync();if(!owner||tab.hidden||active)return;active=true;live=startOnEnter&&!dispatching&&!!native()?.listen;startOnEnter=false;epoch++;history.replaceChildren();input.value='';cloud.checked=preference('online')==='yes';voice.checked=preference('speech')!=='no';cloudHistory=[];loadPreference();closePanels();visibility();tab.scrollTop=0;if(!dispatching)greeting();controls();renderIncidentStatus();}
function leave(){if(!active&&!listening&&!reading&&!pending)return;active=false;interrupt(true);clearFamily();closePanels();visibility();pose('despedida');}
function launch(start=false){
 sync();if(!owner)return;
 if(valid()){
   if(start&&!busy&&!reading&&!listening&&!live&&!dispatching){live=true;void listen();}
   return;
 }
 if($('empAccessibilityPanel')&&!$('empAccessibilityPanel').hidden)$('empAccessibilityToggle')?.click();
 startOnEnter=start;
 $('nav-compania360')?.click();enter();startOnEnter=false;
}
function startSpeech(id,cues,media){
 if(!valid()||!reading||id!==speechId)return;
 pose('hablando',awaitingSOS?'Esperá la pregunta y respondé':undefined);
 face?.play(speakingText,cues,media);
}
async function browserClip(text,id){
 const catalog=await Promise.race([loadClips(),new Promise(resolve=>setTimeout(()=>resolve(null),650))]);
 const entry=catalog?.[text];
 if(id!==speechId||!valid()||!entry||!/^[A-Za-z0-9]+$/.test(entry.id))return false;
 return new Promise((resolve,reject)=>{
  const player=new Audio('assets/compania360/voz/'+entry.id+'.ogg');
  let began=false,ended=false;
  const timer=setTimeout(()=>finish(false),entry.ms+2300);
  function finish(ok){
   if(ended)return;ended=true;clearTimeout(timer);
   player.onplaying=player.onended=player.onerror=null;player.pause();player.removeAttribute('src');
   stopClip=null;
   if(!ok&&began)reject(Error('Voz interrumpida'));else resolve(ok);
  }
  stopClip=()=>finish(false);
  player.onplaying=()=>{began=true;startSpeech(id,entry.cues,player);};
  player.onended=()=>finish(began&&player.currentTime*1000>=entry.ms-170);
  player.onerror=()=>finish(false);
  player.play().catch(()=>finish(false));
 });
}
async function speak(text,mood,force=false){
 if(!valid()||(!voice.checked&&!force))return false;
 text=text.replace(/\bEMP\b/gi,'emep');
 const id=++speechId,systemVoice=voiceMode?.value==='system';
 speakingText=text;reading=true;controls();pose(mood,'Preparando la voz…');
 try{
  if(native()?.speakCompanion){
   await native().speakCompanion({text,turn:String(id),systemVoice});
  }else{
   const played=!systemVoice&&await browserClip(text,id);
   if(id!==speechId||!valid())return false;
   if(!played){
    if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)throw Error('Voz no disponible');
    await new Promise((resolve,reject)=>{
     const u=new SpeechSynthesisUtterance(text);u.lang='es-AR';u.rate=.94;
     const voices=window.speechSynthesis.getVoices().filter(v=>v.localService&&/^es[-_]/i.test(v.lang));
     const v=voices.find(v=>/^es[-_]AR$/i.test(v.lang))||voices[0];
     if(!v){reject(Error('Voz local no disponible'));return;}
     u.voice=v;
     u.onstart=()=>startSpeech(id);
     u.onboundary=e=>{if(id===speechId&&reading&&e.name==='word')face?.range(e.charIndex,e.charIndex+e.charLength);};
     u.onend=resolve;u.onerror=reject;window.speechSynthesis.speak(u);
    });
   }
  }
  return id===speechId&&valid();
 }catch(e){
  if(valid()&&id===speechId)pose(mood,failure(e,'No se pudo reproducir la voz. Probá Repetir o Configurar voz.'));
  return false;
 }finally{
  if(id===speechId){
   face?.stop();speakingText='';reading=false;controls();
   if(valid()&&(state==='hablando'||status.textContent==='Preparando la voz…'))pose(mood);
  }
 }
}
async function localOrCloud(text,classification,mark){if(classification.kind!=='chat'||!cloud.checked||!navigator.onLine||!C.safeCloudText(text))return {text:classification.reply,mood:classification.mood,cloud:false};
 const sb=S._getState?.()?.supabase;const session=await sb?.auth.getSession();if(mark!==epoch||!valid()||!cloud.checked)throw Error('session');
 const token=session?.data?.session?.access_token;if(!token)throw Error('session');
 const controller=new AbortController();pending=controller;const timer=setTimeout(()=>controller.abort(),8000);
 try{const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({message:text,history:cloudHistory.slice(-4),consent:true}),signal:controller.signal,cache:'no-store',credentials:'omit',redirect:'error'});
 const j=await r.json();if(!r.ok||!C.safeReply(j.reply))throw Error('provider');return {text:j.reply,mood:classification.mood,cloud:true};}
 finally{clearTimeout(timer);if(pending===controller)pending=null;}}
// Operational controls use only deterministic, allowlisted destinations and existing EMP APIs.
// Follow only the incident returned from this member's confirmed request.
const updates=new Map([
 ['ACEPTADA_POR_CENTRAL','Central confirmó recepción. Todavía no hay un móvil confirmado.'],
 ['CLASIFICADA','Central clasificó el incidente.'],
 ['MOVIL_ASIGNADO','Central informó que hay un móvil asignado.'],
 ['EN_CAMINO','Central informó que el móvil está en camino.'],
 ['EN_ESCENA','Central informó que el móvil llegó al lugar.'],
 ['EN_TRASLADO','Central informó que el traslado está en curso.'],
 ['CERRADA','El incidente se cerró.'],['CANCELADA','El incidente se canceló.']
]);
function renderIncidentStatus(){
 if(!valid())return;
 const p=$('c360Incident'),previous=$('c360DispatchStatus'),incidents=S.getMyIncidents?.()||[];
 const value=C.incidentStatus(incidents,navigator.onLine);
 if(p&&p.textContent!==value)p.textContent=value;
 const sent=incidents.find(i=>i.id===previous?.dataset.incident);
 const notice=updates.get(sent?.status);
 if(!notice)return;
 const copy=navigator.onLine?notice:'Sin conexión. Último estado guardado. '+notice;
 if(previous.textContent!==copy)previous.textContent=copy;
 if(!watch||watch.id!==sent.id||!navigator.onLine||watch.done.has(sent.status))return;
 if(!voice.checked||live||awaitingSOS||dispatching||reading||listening||busy)return;
 watch.done.add(sent.status);
 if(['CERRADA','CANCELADA'].includes(sent.status))watch=null;
 lastReply=notice;bubble('compania',notice);void speak(notice,'calma');
}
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
 const who=owner,mark=epoch,sos=target==='sos';
 const currentTurn=()=>valid()&&owner===who&&mark===epoch;
 // Only a completed, fresh, local question may open the one-shot confirmation window.
 endLoop();awaitingSOS=sos;
 if(sos){
   watch=null;const report=$('c360DispatchStatus');report.textContent='';delete report.dataset.incident;
   root.dataset.turn='sos';tab.scrollTop=0;
 }
 controls();
 let decision='unclear',message='';
 for(let attempt=0;attempt<(sos?2:1);attempt++){
   const prompt=attempt?'No te entendí bien. ¿Aviso a Central EMP?':question;
   bubble('compania',prompt);lastReply='';
   const played=voice.checked&&native()?.listen&&await speak(prompt,'preocupacion');
   if(!currentTurn())return;
   if(!played)break;
   listening=true;controls();pose('escuchando',sos?'¿Aviso a Central? Te escucho.':'Confirmá la toma con tu voz.');
   const start=performance.now();
   try{
     const answer=await native().listen({mode:'confirmation',target});
     if(!currentTurn())return;
     if(performance.now()-start>(sos?14500:11000)){decision='expired';break;}
     if(sos){
       if(answer?.text)bubble('socio',String(answer.text).slice(0,160));
       // Android already evaluated the whole final utterance, including negation.
       decision=answer?.decision==='yes'&&answer.confirmed===true?'yes':
         answer?.decision==='no'?'no':'unclear';
     }else if(answer?.confirmed===true&&['si','si ya la tome'].includes(C.normalize(answer.text)))decision='yes';
   }catch(e){
     if(!currentTurn())return;
     if(!/No se detectó voz|Sin confirmación/i.test(String(e?.message)))break;
   }finally{if(mark===epoch){listening=false;controls();}}
   if(decision!=='unclear')break;
 }
 if(!currentTurn())return;
 if(sos){
   endLoop();
   if(decision==='yes'){
     dispatching=true;controls();pose('preocupacion','Enviando SOS a Central…');
     try{message=await sendConfirmed?.(who);}catch{}
     finally{if(owner===who){dispatching=false;controls();}}
     if(!message)message='No pude verificar el envío. Consultá el estado del SOS o llamá a EMP.';
   }else if(decision==='no')message='Entendido. No envié una nueva alerta.';
   else{
     message='No envié la alerta. Usá el botón SOS o llamá por teléfono.';
     $('c360DispatchStatus').textContent=message;
   }
 }else{
   let saved=false;
   if(decision==='yes'){
     busy=true;controls();
     try{saved=await window.SocioDoseActions?.confirmDose(row);}catch{}
     finally{if(mark===epoch){busy=false;controls();}}
   }
   message=saved?'Listo. Registré tu confirmación.':'No registré la toma. Revisá Mi medicación.';
 }
 if(!currentTurn())return;
 if(sos){
   panel('c360Help','c360EmergencyDetails',decision!=='no',false);
   tab.scrollTop=0;renderIncidentStatus();
   const sentId=$('c360DispatchStatus').dataset.incident;
   if(decision==='yes'&&sentId){
    watch={id:sentId,done:new Set()};
    const current=S.getMyIncidents?.().find(i=>i.id===sentId);
    if(navigator.onLine&&updates.has(current?.status)){
     message=updates.get(current.status);watch.done.add(current.status);
    }
   }
 }
 lastReply=message;bubble('compania',message);controls();await speak(message,'calma');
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
function doseInfo(){
 const M=window.SocioMedication;
 if(!M||!S.getMedications||!S.getDoseHistory||S._getState?.()?.medicationsLoaded===false)return null;
 try{
  const now=new Date();
  const rows=M.today(S.getMedications(),S.getDoseHistory(),now).filter(r=>!r.confirmed);
  if(!rows.length)return window.EmmaDialogo?.lines.medVacio;
  const threshold=+now-now.getSeconds()*1000-now.getMilliseconds();
  const next=rows.find(r=>Date.parse(r.scheduledAt)>=threshold);
  const past=rows.some(r=>Date.parse(r.scheduledAt)<threshold);
  // Report the stored time, never suggest a dose or assume a missed intake.
  return [next?'El próximo horario de hoy es a las '+next.hora+'.':'',
          past?'Hay horarios anteriores sin confirmar.':'','Revisá Mi medicación.'].filter(Boolean).join(' ');
 }catch{return null;}
}
function responseFor(text,base){
 if(!dialog)return base;
 const nextDose=base.target==='nextDose'?doseInfo():null;
 const unread=base.target==='alerts'?window.SocioUI?.unreadCount?.():null;
 return dialog.respond(text,base,{nextDose,unread});
}
async function submit(event,spoken){event?.preventDefault();if(!valid()||busy||listening||reading||dispatching||awaitingSOS)return;const text=String(spoken??input.value).trim().slice(0,420);if(!text)return;input.value='';bubble('socio',text);const base=C.classify(text);
 const onlineChat=base.kind==='chat'&&cloud.checked&&navigator.onLine&&C.safeCloudText(text);
 const classification=onlineChat?base:responseFor(text,base);
 if(onlineChat)dialog?.discardOffer();
 if(classification.kind==='end'){watch=null;dialog?.reset();cloudHistory=[];endLoop();controls();lastReply=classification.reply;bubble('compania',lastReply);await speak(lastReply,'despedida');return;}
 if(classification.kind==='dose'){endLoop();controls();return handleDose(!!spoken);}
 if(classification.kind==='action'){endLoop();controls();
 if(classification.target==='family-call'){
  const message='Elegí a quién querés llamar. Todavía no hice ninguna llamada.';
  bubble('compania',message);lastReply=message;
  panel('c360More','c360MorePanel',true,false);void showFamily();void speak(message,'calma');return;
 }
 if(classification.target==='status')classification.reply=C.incidentStatus(S.getMyIncidents?.()||[],navigator.onLine);
 bubble('compania',classification.reply);lastReply=classification.reply;pose('preocupacion');selectAction(classification.target);void speak(lastReply,'preocupacion');return;}
 if(classification.kind==='route'){endLoop();controls();bubble('compania',classification.reply);lastReply=classification.reply;const mark=epoch;await speak(lastReply,'saludo');if(mark===epoch&&valid())route(classification.target);return;}
 if(classification.kind==='sos'){
   endLoop();controls();pose('preocupacion');
   if(spoken&&voice.checked&&sendConfirmed&&!dispatching){
     closePanels();return askLocal('¿Aviso ahora de tu emergencia a Central EMP?','sos');
   }
   lastReply=classification.reply;bubble('compania',lastReply);
   panel('c360Help','c360EmergencyDetails',true,false);$('c360ConfirmSOS').focus();
   void speak(lastReply,'preocupacion');return;
 }
 const mark=epoch;busy=true;controls();pose('calma','Preparando una respuesta…');let result;
 try{result=await localOrCloud(text,classification,mark);}catch(_){
  if(mark!==epoch||!valid())return;
  const fallback=responseFor(text,base);
  result={text:fallback.reply,mood:fallback.mood,cloud:false,offline:true};
 }
 if(mark!==epoch||!valid())return;busy=false;controls();lastReply=result.text;bubble('compania',result.text);pose(result.mood,result.offline?'Seguimos conversando sin conexión':undefined);
 if(result.cloud){dialog?.rememberTopic(text);cloudHistory.push({role:'user',text},{role:'model',text:result.text});cloudHistory=cloudHistory.slice(-4);}
 await sayAndResume(lastReply,result.mood);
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
  if(!confirm('¿Activás la escucha local de palabras de ayuda incluso con la app minimizada? Android mostrará el micrófono y una notificación con opción de desactivar. Si detecta un pedido de ayuda, Emma preguntará si querés enviar un SOS real. Si respondés sí, OK o dale, avisará a Central con tu sesión vigente, sin capturar GPS en segundo plano. Otras voces cercanas podrían responder. Podés detener la escucha desde la notificación.'))return;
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
 if(!valid()||busy||reading||listening||dispatching||awaitingSOS||!native()?.listen)return;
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
 }catch(e){if(mark===epoch&&listening){endLoop();if(valid())pose('reposo',failure(e,'No pude escucharte. Probá de nuevo o escribí.'));}
 }finally{if(mark===epoch){permissionPrompt=false;listening=false;controls();}}
 if(words&&mark===epoch&&valid())await submit(null,words);
}
let drag=null,skipClickUntil=0;
function saveDock(side){setDock(side);preference('side',side);}
$('emmaPosition').onchange=e=>saveDock(e.target.value);
open.addEventListener('pointerdown',e=>{
 if(!e.isPrimary||e.button!==0)return;
 drag={x:e.clientX,id:e.pointerId,moved:false};open.setPointerCapture(e.pointerId);
});
open.addEventListener('pointermove',e=>{
 if(drag?.id!==e.pointerId)return;
 const dx=e.clientX-drag.x;
 if(Math.abs(dx)>9)drag.moved=true;
 if(drag.moved)open.style.transform='translateX('+dx+'px)';
});
for(const event of ['pointerup','pointercancel','lostpointercapture']){
 open.addEventListener(event,e=>{
   if(drag?.id!==e.pointerId)return;
   open.style.transform='';
   if(drag.moved){
     skipClickUntil=performance.now()+450;
     if(event==='pointerup'){
       const offset=e.clientX-innerWidth/2,edge=Math.min(innerWidth,580)/6;
       saveDock(offset<-edge?'left':offset>edge?'right':'center');
     }
   }
   drag=null;
 });
}
open.onclick=e=>{if(performance.now()>=skipClickUntil)launch(e.isTrusted&&open.classList.contains('emma-float'));};
if(vidaOpen)vidaOpen.onclick=e=>launch(e.isTrusted);
$('c360Back').onclick=()=>route('inicio');$('c360SOS').onclick=()=>route('sos');
$('c360Form').onsubmit=submit;mic.onclick=e=>{if(e.isTrusted&&valid()&&!busy&&!dispatching&&!listening&&!reading){
 live=true;closePanels();tab.scrollTop=0;void listen();
}};
$('c360Write').onclick=()=>{finishChat();if(panel('c360Write','c360Form'))input.focus();};
$('c360BackgroundToggle').onclick=toggleBackground;
$('c360Settings').onclick=()=>{finishChat();panel('c360Settings','c360SettingsPanel');};
$('c360More').onclick=()=>{finishChat();panel('c360More','c360MorePanel');};
$('c360Help').onclick=()=>{finishChat();panel('c360Help','c360EmergencyDetails');};
$('c360Repeat').onclick=()=>{if(lastReply)void speak(lastReply,'calma',true);};
$('c360VoiceSetup').onclick=async()=>{try{if(!native()?.openVoiceSettings)throw Error();await native().openVoiceSettings();}catch(_){pose('reposo','Abrí Ajustes del teléfono → Texto a voz y seleccioná una voz en español.');}};cancel.onclick=()=>finishChat(awaitingSOS?'Pedido cancelado. No envié una alerta.':'Conversación terminada');
$('c360End').onclick=()=>finishChat();
stop.onclick=()=>{
 if(!live||awaitingSOS){finishChat(awaitingSOS?'Pedido cancelado. No envié una alerta.':'Voz detenida');return;}
 epoch++;stopVoice();void listen();
};
voice.onchange=()=>{preference('speech',voice.checked?'yes':'no');if(!voice.checked&&reading){stopVoice();pose('reposo');}else if(voice.checked&&lastReply&&!listening&&!busy)void speak(lastReply,'calma');};
cloud.onchange=()=>{if(cloud.checked&&!confirm('¿Autorizás enviar a Google Gemini el texto de la conversación general, incluido el que se reconozca durante todo el diálogo manos libres? No incluyas datos personales ni médicos. Podés desactivarlo cuando quieras.'))cloud.checked=false;preference('online',cloud.checked?'yes':'no');if(!cloud.checked){cloudHistory=[];if(busy){epoch++;pending?.abort();pending=null;busy=false;controls();pose('reposo','Conversación en línea desactivada.');}}};
if(voiceMode)voiceMode.onchange=()=>{preference('voice',voiceMode.value);};
motion.onchange=()=>{preference('reduced',motion.checked?'yes':'no');pose(state,status.textContent);};
window.matchMedia?.('(prefers-reduced-motion: reduce)')?.addEventListener?.('change',()=>pose(state,status.textContent));
$('c360Clear').onclick=()=>{interrupt(true);if(valid())greeting();};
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
try{const n=native();if(n?.addListener){Promise.resolve(n.addListener('companionMicActive',()=>{if(valid()&&listening)pose('escuchando',awaitingSOS?'Te escucho. ¿Aviso a Central?':undefined);})).catch(()=>{});Promise.resolve(n.addListener('companionPartial',e=>{if(valid()&&listening){$('c360Partial').textContent=String(e.text||'').slice(0,180);$('c360Partial').hidden=!e.text;}})).catch(()=>{});const currentEvent=e=>valid()&&reading&&(!e?.turn||e.turn===String(speechId));
 Promise.resolve(n.addListener('companionSpeechActive',e=>{
  if(currentEvent(e))startSpeech(speechId,e?.cues);
 })).catch(()=>{});
 Promise.resolve(n.addListener('companionSpeechPosition',e=>{
  if(currentEvent(e))face?.position(e.ms);
 })).catch(()=>{});
 Promise.resolve(n.addListener('companionSpeechRange',e=>{
  if(currentEvent(e))face?.range(e.start,e.end);
 })).catch(()=>{});
}}catch(_){}
S.subscribe?.(()=>sync());setInterval(sync,1000);window.addEventListener('resize',visibility);if(window.ResizeObserver){const nav=document.querySelector('#appNormal .bottom-nav');if(nav)new ResizeObserver(visibility).observe(nav);}
window.Compania360={bindSOS(fn){if(!sendConfirmed)sendConfirmed=fn;},pauseForAssistance,async beforeLogout(){const stopped=native()?.stopCompanionBackground?.().catch(()=>{});leave();owner=null;root.hidden=true;open.hidden=true;$('nav-compania360').hidden=true;if(vidaOpen)vidaOpen.hidden=true;await stopped;},refreshSession:sync};
sync();
})();
