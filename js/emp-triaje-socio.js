/* EMP Triaje socio v1 — módulo aislado; no altera SOS, Guardia ni Central. */
(function(){
'use strict';
const $=s=>document.querySelector(s);
const base='assets/socio/triage/';
const images={consulta:'01_consulta_medica.webp',domicilio:'02_visita_domiciliaria.webp',programado:'03_atencion_programada.webp',evaluacion:'05_evaluacion_sintomas.webp',rojo:'06_prioridad_roja.webp',amarillo:'07_prioridad_amarilla.webp',verde:'08_prioridad_verde.webp'};
function img(name){return '<img src="'+base+images[name]+'" alt="" loading="lazy">';}
const questions=[
 {id:'motivo',label:'¿Cuál es el motivo principal de la consulta?',type:'select',opts:['','Fiebre','Dolor','Malestar general','Síntomas respiratorios','Control de salud','Seguimiento de tratamiento','Otro']},
 {id:'detalle',label:'Contanos brevemente qué sucede',type:'textarea'},
 {id:'inicio',label:'¿Cuándo comenzaron los síntomas?',type:'select',opts:['','Hoy','Hace 1 a 3 días','Hace más de 3 días','No tengo síntomas, solicito un control']},
 {id:'empeora',label:'¿El problema está empeorando?',type:'select',opts:['','Sí','No','No estoy seguro/a']},
 {id:'alarma',label:'¿Hay dificultad importante para respirar, dolor fuerte de pecho, pérdida de conciencia, convulsiones, sangrado abundante o signos de ACV?',type:'select',opts:['','Sí','No','No estoy seguro/a']}
];
function field(q){const id='tr-'+q.id;return '<label for="'+id+'">'+q.label+(q.id==='detalle'?' (opcional)':'')+'</label>'+(q.type==='textarea'?'<textarea id="'+id+'" rows="3" maxlength="450"></textarea>':'<select id="'+id+'" required>'+q.opts.map((v,i)=>'<option value="'+v+'">'+(i===0?'Seleccioná una opción':v)+'</option>').join('')+'</select>');}
function trasladoForm(){return '<form id="tr-traslado" hidden><h3>Traslado sanitario programado</h3><p>Solicitalo con al menos 24 horas de anticipación. Sujeto a evaluación y confirmación de Central EMP.</p><label for="tt-paciente">Paciente</label><input id="tt-paciente" required maxlength="100" placeholder="Nombre del paciente"><label for="tt-origen">Dirección de origen</label><input id="tt-origen" required maxlength="200"><label for="tt-destino">Destino</label><input id="tt-destino" required maxlength="200"><label for="tt-fecha">Fecha y hora solicitadas</label><input id="tt-fecha" type="datetime-local" required><label for="tt-motivo">Motivo del traslado</label><select id="tt-motivo" required><option value="">Seleccioná una opción</option><option>Consulta</option><option>Estudio médico</option><option>Alta médica</option><option>Derivación</option><option>Otro</option></select><label for="tt-movilidad">Movilidad del paciente</label><select id="tt-movilidad" required><option value="">Seleccioná una opción</option><option>Deambula</option><option>Silla de ruedas</option><option>Camilla</option></select><label for="tt-requerimientos">Requerimientos y observaciones</label><textarea id="tt-requerimientos" maxlength="500" rows="3" placeholder="Oxígeno, acompañante, asistencia u otros"></textarea><label for="tt-contacto">Teléfono de contacto</label><input id="tt-contacto" type="tel" maxlength="30" required><button type="submit">Revisar traslado</button></form>';}
function minTransferTime(){return new Date(Date.now()+24*60*60*1000);}
function localDatetime(d){const z=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate())+'T'+z(d.getHours())+':'+z(d.getMinutes());}
function boot(){
 const host=$('#empTriaje');if(!host)return;
 host.innerHTML='<div class="tr-head"><h2>¿Qué necesitás?</h2><p>Elegí el tipo de atención.</p></div><div class="tr-types"><button type="button" data-kind="consulta">'+img('consulta')+'<span>Consulta médica<small>Hablar con un profesional.</small></span></button><button type="button" data-kind="domicilio">'+img('domicilio')+'<span>Visita domiciliaria<small>Solicitar atención en tu domicilio.</small></span></button><button type="button" data-kind="traslado">'+img('programado')+'<span>Traslado programado<small>Organizar un traslado no urgente.</small></span></button><button type="button" data-go="solicitudes"><img src="assets/familiar/14_seguimiento_asistencia.webp" alt=""><span>Mis solicitudes<small>Ver el estado de cada pedido.</small></span></button></div>'+trasladoForm()+'<form id="tr-form" hidden>'+img('evaluacion')+'<h3>Evaluación inicial</h3>'+questions.map(field).join('')+'<div id="tr-address" hidden><label for="tr-domicilio">Domicilio de atención</label><input id="tr-domicilio" maxlength="200"></div><label for="tr-telefono">Teléfono de contacto</label><input id="tr-telefono" type="tel" maxlength="30" required><button type="submit">Revisar solicitud</button></form><div id="tr-result" role="status" aria-live="polite"></div>';
 let kind='';
 const menu=host.querySelector('.tr-types'),head=host.querySelector('.tr-head');
 function reset(){
   kind='';menu.hidden=head.hidden=false;
   $('#tr-form').hidden=$('#tr-traslado').hidden=true;$('#tr-result').replaceChildren();
 }
 window.EMPAssistance={reset,isOpen:()=>menu.hidden};
 function registered(request,form){
   document.dispatchEvent(new CustomEvent('emp-request',{detail:request}));
   form.hidden=true;form.reset();
   const link=document.createElement('button');link.type='button';link.dataset.go='solicitudes';
   link.textContent='Ver mis solicitudes';$('#tr-result').append(link);
 }
 host.querySelectorAll('[data-kind]').forEach(b=>b.addEventListener('click',()=>{
   kind=b.dataset.kind;
   const profile=window.E360Store.getActiveProfile()||{};
   const visit=kind==='domicilio',transfer=kind==='traslado';
   menu.hidden=head.hidden=true;
   $('#tr-form').hidden=transfer;$('#tr-traslado').hidden=!transfer;
   $('#tr-form h3').textContent=visit?'Visita domiciliaria':'Consulta médica';
   $('#tr-address').hidden=!visit;$('#tr-domicilio').required=visit;
   $('#tr-domicilio').value=profile.homeAddress||'';$('#tr-telefono').value=profile.telefono||'';
   $('#tt-contacto').value=profile.telefono||'';$('#tt-paciente').value=profile.nombre||'';
   $('#tt-origen').value=profile.homeAddress||'';$('#tr-result').replaceChildren();
   window.scrollTo(0,0);
 }));
 const dateInput=$('#tt-fecha');
 dateInput.addEventListener('focus',()=>{dateInput.min=localDatetime(minTransferTime());});
 $('#tr-traslado').addEventListener('submit',async e=>{
  e.preventDefault();
  const selected=new Date(dateInput.value);
  const result=$('#tr-result');result.replaceChildren();
  if(!Number.isFinite(selected.getTime())||selected.getTime()<minTransferTime().getTime()){
   result.textContent='El traslado debe solicitarse con al menos 24 horas de anticipación. Seleccioná una fecha y hora posteriores.';dateInput.min=localDatetime(minTransferTime());return;
  }
  const store=window.E360Store;
  if(!store||!store.getActiveProfile()){result.textContent='Iniciá sesión para solicitar el traslado.';return;}
  const btn=e.currentTarget.querySelector('[type=submit]');btn.disabled=true;
  try{
   const fields=['paciente','origen','destino','motivo','movilidad','requerimientos','contacto'];
   const datos=Object.fromEntries(fields.map(k=>[k,$('#tt-'+k).value.trim()]));
   if(!confirm(['¿Enviar la solicitud de traslado?',datos.paciente,datos.origen+' → '+datos.destino,selected.toLocaleString('es-AR'),datos.motivo,datos.movilidad,datos.requerimientos,datos.contacto].filter(Boolean).join('\n')))return;
   const request=await store.createServiceRequest({tipo:'traslado',datos,fechaTraslado:selected.toISOString()});
   const p=document.createElement('p');p.textContent='Solicitud registrada. El traslado queda pendiente de confirmación por Central.';result.appendChild(p);registered(request,$('#tr-traslado'));
  }catch(err){result.textContent='No se pudo registrar el traslado: '+(err.message||err);}
  finally{btn.disabled=false;}
  result.scrollIntoView({behavior:'smooth',block:'nearest'});
 });
 $('#tr-form').addEventListener('submit',async e=>{
  e.preventDefault();
  const val=id=>$('#tr-'+id).value.trim();
  const p=window.E360Store&&window.E360Store.getActiveProfile?window.E360Store.getActiveProfile():null;
  if(!p){$('#tr-result').textContent='Iniciá sesión como socio para continuar.';return;}
  const alarm=val('alarma');
  const red=alarm!=='No';
  const yellow=!red&&(val('empeora')!=='No'||val('inicio')==='Hoy');
  const priority=red?'rojo':yellow?'amarillo':'verde';
  const result=$('#tr-result');result.replaceChildren();
  const picture=document.createElement('img');picture.src=base+images[priority];picture.alt='';result.appendChild(picture);
  const h=document.createElement('h3');h.textContent=red?'Posible emergencia: pedí ayuda ahora':yellow?'Consulta que requiere valoración prioritaria':'Consulta para evaluación y programación';result.appendChild(h);
  const msg=document.createElement('p');msg.textContent=red?'Los síntomas referidos pueden requerir atención inmediata. No esperes ni completes otros formularios.': 'Clasificación orientativa: debe ser confirmada por personal sanitario de EMP. La solicitud todavía no fue enviada.';result.appendChild(msg);
  if(red){const sos=document.createElement('button');sos.type='button';sos.textContent='Ir al SOS';sos.onclick=()=>{const tab=document.querySelector('#nav-sos');if(tab)tab.click();};result.appendChild(sos);}
  const phone=document.createElement('a');phone.href=$('#btnCallBase').href;phone.textContent=$('#btnCallBase').textContent;result.appendChild(phone);
  if(!red){
   const btn=e.currentTarget.querySelector('[type=submit]');btn.disabled=true;
   try{
    const keys=['motivo','detalle','inicio','empeora','alarma','telefono'];
    const datos=Object.fromEntries(keys.map(k=>[k,val(k)]));
    if(kind==='domicilio')datos.domicilio=val('domicilio');
    if(!confirm(['¿Enviar a Central?',kind==='domicilio'?'Visita domiciliaria':'Consulta médica',datos.domicilio,datos.motivo,datos.detalle,datos.inicio,'¿Empeora? '+datos.empeora,datos.telefono].filter(Boolean).join('\n'))){msg.textContent='No se envió la solicitud. Podés corregirla.';return;}
    const request=await window.E360Store.createServiceRequest({tipo:kind,datos,prioridad:yellow?'AMARILLO':'VERDE'});
    msg.textContent='Solicitud registrada. Aguardá la evaluación de Central.';registered(request,$('#tr-form'));
   }catch(err){msg.textContent='No se pudo enviar la solicitud: '+(err.message||err)+'. Contactá a EMP por teléfono.';}
   finally{btn.disabled=false;}
  }
  
  result.scrollIntoView({behavior:'smooth',block:'nearest'});
 });
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();