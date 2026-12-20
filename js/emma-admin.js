/* Rehearsal only. No production adapter, incident API, dialer, cloud or persistent trace. */
(()=>{
'use strict';
const $=id=>document.getElementById(id),lab=$('emmaLab'),store=window.E360Store,C=window.Compania360Core;
if(!lab||!store||!C)return;
const native=window.Capacitor?.isNativePlatform?.()?window.Capacitor.Plugins.SocioAccessibility:null;
const input=$('labInput'),state=$('labState'),log=$('labLog'),voice=$('labVoice'),next=$('labNext');
const stages=[
 ['RECIBIDA_SERVIDOR','Simular recepción en Central'],
 ['ACEPTADA_POR_CENTRAL','Asignar móvil de prueba'],
 ['MOVIL_ASIGNADO','Simular salida del móvil'],
 ['EN_CAMINO','Simular llegada'],
 ['EN_ESCENA','']
];
const question='¿Aviso ahora de tu emergencia a Central EMP?';
let turn=0,attempt=0,phase=-1,busy=false,owner=null;
const authorized=()=>!lab.hidden&&!$('adminApp').hidden&&!document.hidden&&store.isLoggedIn()&&store.isAdmin()
  &&!store.getActiveProfile()?.mustChangePassword&&store.getUser()?.id;
const valid=id=>id===turn&&owner&&owner===authorized();
function record(text){
 const line=document.createElement('li');line.textContent=text;log.append(line);
}
function show(){
 const done=phase>=0||attempt>2;
 input.disabled=$('labRun').disabled=busy||done;
 voice.hidden=!native?.listen||!!attempt||done;voice.disabled=busy;
 $('labPrompt').textContent=done?'Prueba terminada':attempt?'¿Qué responde el socio?':'¿Qué le diría el socio a Emma?';
 input.placeholder=done?'Reiniciá para probar otra frase':attempt?'Ej. Sí, por favor':'Ej. Me caí y no puedo levantarme';
 next.hidden=phase<0||!stages[phase][1];if(!next.hidden)next.textContent=stages[phase][1];
}
function reset(){
 turn++;
 if(busy){void native?.cancelListen?.().catch(()=>{});void native?.stopCompanion?.().catch(()=>{});}
 busy=false;owner=null;attempt=0;phase=-1;input.value='';log.replaceChildren();
 state.textContent='Esperando una frase de prueba.';show();
}
function advance(){
 if(!valid(turn)||phase>=stages.length-1)return;
 const [status]=stages[++phase];
 state.textContent='Práctica · '+C.incidentStatus([{id:'practice',status}],true);
 record('Simulación · '+state.textContent.replace('Práctica · Último estado disponible: ',''));
 show();
}
function interpret(text,final){
 record((attempt?'Respuesta':'Frase')+' · '+(text||'Sin voz reconocida')+
  (Number.isFinite(final?.confidence)?' · Confianza mínima '+final.confidence.toFixed(2):''));
 if(!attempt){
   const type=C.classify(text).kind;
   if(type!=='sos'){
     state.textContent='No se identificó un pedido de emergencia. No se activó el SOS de prueba.';
     record(state.textContent);attempt=3;return;
   }
   record('Posible emergencia. Falta la confirmación del socio.');attempt=1;
   state.textContent=question;return;
 }
 const result=final?final.decision==='yes'&&final.confirmed===true?'yes':final.decision==='no'?'no':'unclear':C.rehearsalVerdict(text);
 if(result==='yes'){
   record('Confirmación afirmativa. SOS de práctica activado.');attempt=3;advance();return;
 }
 if(result==='unclear'&&attempt===1){
   attempt=2;record('Respuesta dudosa. Una sola repregunta.');
   state.textContent='No te entendí bien. ¿Aviso a Central EMP?';return;
 }
 state.textContent=result==='no'?'Pedido cancelado.':'Sin confirmación. Se ofrecerían el SOS manual y las llamadas.';
 record(state.textContent);attempt=3;
}
$('labForm').onsubmit=e=>{
 e.preventDefault();
 if(!e.isTrusted||busy||phase>=0||attempt>2||!input.value.trim())return;
 if(!attempt)owner=authorized();
 if(!valid(turn)){reset();return;}
 interpret(input.value.trim());input.value='';show();if(attempt<=2)input.focus();
};
$('labReset').onclick=reset;
next.onclick=()=>{if(phase>=0)advance();};
voice.onclick=async e=>{
 if(!e.isTrusted||!native||busy||attempt||phase>=0||!authorized())return;
 owner=authorized();const id=++turn;busy=true;show();
 try{
   // El ensayo de voz no puede convivir con un servicio SOS activo.
   if((await native.companionBackgroundStatus()).running)throw Error('Desactivá la escucha en segundo plano antes de practicar.');
   if(!valid(id))return;
   if(!(await native.requestCompanionMic()).granted)throw Error('Permiso de micrófono denegado.');
   if(!valid(id))return;
   state.textContent='Prueba · Decí tu frase ahora.';
   const speech=await native.listen({mode:'conversation'});
   if(!valid(id))return;
   interpret(speech.text);
   while(valid(id)&&attempt>0&&attempt<=2){
     await native.speakCompanion({text:'Práctica. '+state.textContent.replace('EMP','emep')});
     if(!valid(id))return;
     state.textContent='Prueba · Escuchando la respuesta…';
     let result;
     try{result=await native.listen({mode:'confirmation',target:'sos'});}
     catch(err){if(!/No se detectó voz/i.test(err.message))throw err;result={text:'',decision:'unclear'};}
     if(!valid(id))return;
     interpret(result.text,result);
   }
 }catch(err){if(valid(id)){attempt=3;state.textContent=err.message||'No se pudo completar la práctica.';}}
 finally{if(turn===id){busy=false;show();}}
};
if(native)$('labContext').textContent='Usá frases ficticias. Desactivá la escucha en otros teléfonos cercanos. Las pruebas por voz muestran el texto que reconoce Android.';
const scrub=()=>{if(owner&&owner!==authorized())reset();};
for(const el of [lab,$('adminApp')])new MutationObserver(scrub).observe(el,{attributes:true,attributeFilter:['hidden']});
store.subscribe?.(scrub);document.addEventListener('visibilitychange',scrub);
window.addEventListener('pagehide',reset);reset();
})();
