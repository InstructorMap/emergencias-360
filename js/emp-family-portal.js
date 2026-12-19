(function(){'use strict';
const cfg=window.E360SupabaseConfig;
const client=window.supabase.createClient(cfg.URL,cfg.ANON_KEY,{auth:{persistSession:true,autoRefreshToken:true}});
const $=id=>document.getElementById(id),auth=$('authPanel'),app=$('appPanel');
function msg(id,text){$(id).textContent=text;}
function elem(tag,text){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;}
function button(text,fn){const b=elem('button',text);b.type='button';b.onclick=fn;return b;}
async function render(){
 const {data:{user},error}=await client.auth.getUser();
 auth.classList.toggle('hidden',!!user);app.classList.toggle('hidden',!user);
 placeThemeButton();
 if(!user){window.Vida360Family?.clear();currentEvents=[];for(const id of ['linked','invitations','recentEvents','sosEvents','medEvents','assistEvents'])$(id).replaceChildren();$('linkedCount').textContent=$('newCount').textContent='0';$('familySOSCount').hidden=true;$('familyUrgentBanner').hidden=true;resetServiceAccount();resetNotifications();if(error)msg('authMessage','Iniciá sesión para continuar.');return;}
 $('currentEmail').textContent=user.email||'Cuenta familiar';
 await refresh();
 if(native&&nativeUser!==user.id)await registerNative();
}
let currentEvents=[];
const native=!!window.Capacitor?.isNativePlatform?.();
let nativeBusy=false, nativeToken=null, nativeUser=null, nativeBound=false,vidaDeviceRefreshed=0;
async function registerNative(){
 if(!native||nativeBusy)return;
 nativeBusy=true;
 try{
 const fm=window.Capacitor.Plugins.FirebaseMessaging;
 const ln=window.Capacitor.Plugins.LocalNotifications;
 const {data:{user}}=await client.auth.getUser();if(!user)return;
 const perm=await fm.requestPermissions();if(perm.receive!=='granted')throw Error('Permití las notificaciones de EMP Red Familiar en Ajustes de Android.');
 await ln.createChannel({id:'emp_sos_channel',name:'Alertas familiares EMP',importance:5,visibility:0,vibration:true});
 await ln.createChannel({id:'emp_assistance_channel',name:'Seguimiento asistencial EMP',importance:4,visibility:0,vibration:true});
 await ln.createChannel({id:'emp_medication_channel',name:'Medicación sin confirmar EMP',importance:4,visibility:0,vibration:true});
 await ln.createChannel({id:'emp_vida360_family',name:'Vida 360 · Resumen diario',importance:3,visibility:-1,vibration:false});
 const save=async(token)=>{const {data:{user:u}}=await client.auth.getUser();if(!u||!token||u.id!==user.id)throw Error('Sesión modificada o token no disponible.');const {error}=await client.from('device_tokens').upsert({user_id:u.id,token,platform:'android-family',updated_at:new Date().toISOString()},{onConflict:'user_id,token'});if(error)throw error;nativeToken=token;nativeUser=u.id;try{await client.rpc('vida360_register_device',{p_token:token});}catch(_){};};
 await save((await fm.getToken()).token);
 if(!nativeBound){
 await fm.addListener('tokenReceived',()=>{if(!nativeBusy)registerNative();});
 await fm.addListener('notificationReceived',async e=>{const n=e.notification||{},d=n.data||e.data||{},kind=d.kind==='VIDA360'?'VIDA360':d.kind==='ASISTENCIA'?'ASISTENCIA':d.kind==='MEDICACION'?'MEDICACION':'SOS';const {data:{user:u}}=await client.auth.getUser();if(!u||u.id!==nativeUser)return;await ln.schedule({notifications:[{id:Math.floor(Math.random()*2000000000)+1,title:n.title||'EMP Red Familiar',body:n.body||'Tenés un nuevo aviso familiar.',channelId:kind==='VIDA360'?'emp_vida360_family':kind==='ASISTENCIA'?'emp_assistance_channel':kind==='MEDICACION'?'emp_medication_channel':'emp_sos_channel',extra:{kind}}]});await refresh();});
 function openNotice(d){document.querySelector(d?.kind==='VIDA360'?'[data-section=vida360]':d?.kind==='ASISTENCIA'?'[data-section=asistencia]':d?.kind==='MEDICACION'?'[data-section=medicacion]':'[data-section=alertas]').click();refresh();}
 await fm.addListener('notificationActionPerformed',e=>openNotice(e.notification?.data||e.data));
 await ln.addListener('localNotificationActionPerformed',e=>openNotice(e.notification?.extra));
 nativeBound=true;
 }
 notificationStatus('Teléfono registrado para avisos SOS, medicación, asistencia y Vida 360. La entrega push requiere conexión y permisos de Android.');
 }catch(e){notificationStatus('No se pudo activar: '+e.message);}finally{nativeBusy=false;}
}
if(native){for(const id of ['registerFamilyPush','testFamilyPush','diagnoseFamilyNotifications'])$(id).hidden=true;notificationStatus('Activá los avisos de emergencia en este teléfono.');}


async function diagnoseFamilyNotifications(){
 const result=['Diagnóstico EMP'];
 result.push('Permiso: '+(('Notification' in window)?Notification.permission:'API no disponible'));
 result.push('HTTPS: '+(window.isSecureContext?'sí':'no'));
 result.push('Service Worker: '+('serviceWorker' in navigator?'sí':'no'));
 result.push('Push API: '+('PushManager' in window?'sí':'no'));
 result.push('Pestaña integrada: '+(document.referrer&&/chatgpt|whatsapp|facebook|instagram/i.test(document.referrer)?'posible':'no detectada'));
 if(navigator.permissions&&navigator.permissions.query){
  try{const p=await navigator.permissions.query({name:'notifications'});result.push('Permisos del navegador: '+p.state);}catch(e){result.push('Consulta de permisos: no disponible');}
 }
 try{if('serviceWorker' in navigator){const reg=await navigator.serviceWorker.getRegistration('./');result.push('Worker instalado: '+(reg?'sí':'no'));}}catch(e){result.push('Worker: error de consulta');}
 result.push('Si el permiso sigue default, Chrome está descartando la solicitud. Abrí el menú junto a la dirección → Configuración del sitio → Restablecer permisos; después recargá EMP.');
 notificationStatus(result.join(' | '));
}
async function testFamilyPush(){
 const {data:{session}}=await client.auth.getSession();
 if(!session){notificationStatus('Ingresá con tu cuenta familiar para probar.');return;}
 if(!notificationSupported()||Notification.permission!=='granted'){notificationStatus(permissionHelp());return;}
 notificationStatus('Enviando notificación de prueba...');
 try{
  const res=await fetch(cfg.URL+'/functions/v1/emp-family-push-test',{method:'POST',headers:{Authorization:'Bearer '+session.access_token,'apikey':cfg.ANON_KEY,'Content-Type':'application/json'},body:'{}'});
  const body=await res.json();
  if(body.error==='push_not_configured')throw Error('Falta configurar las claves privadas del servidor.');
  if(!res.ok)throw Error(body.error||'Error del servidor');
  notificationStatus('Prueba enviada a '+body.sent+' dispositivo(s). Fallidos: '+body.failed+'.');
 }catch(e){notificationStatus('Prueba no disponible: '+(e instanceof TypeError?'No se pudo conectar con Supabase (red/CORS). No depende del permiso de notificaciones.':e.message));}
}

const VAPID_PUBLIC_KEY='BCqL7Ex19lSGWuigrV-l9Gts40KHu3o4LoG2bWyCRGYTRsWAnocPHco98zg-RvbUGB-Bv1z-gVHUf9WOmoyjqpY';
function urlBase64ToUint8Array(base64String){
 const padding='='.repeat((4-base64String.length%4)%4);
 const raw=atob((base64String+padding).replace(/-/g,'+').replace(/_/g,'/'));
 return Uint8Array.from([...raw].map(c=>c.charCodeAt(0)));
}
async function subscribeFamilyPush(){
 if(!('serviceWorker' in navigator)||!('PushManager' in window)||!notificationSupported()){notificationStatus('Push no disponible en este navegador. Probá Chrome o Firefox actualizado en Android.');return;}
 // IMPORTANTE: solicitar permiso antes de cualquier await: Chrome exige activación directa del toque.
 let permission;
 try{permission=Notification.permission==='granted'?'granted':await Notification.requestPermission();}
 catch(e){notificationStatus('Chrome no pudo abrir el permiso: '+e.message);return;}
 if(permission!=='granted'){notificationStatus(permissionHelp());return;}
 try{
  const {data:{user}}=await client.auth.getUser();if(!user){notificationStatus('Iniciá sesión para registrar el dispositivo.');return;}
  localStorage.setItem(notificationPreferenceKey(user.id),'yes');
  notificationState.enabled=true;
  const ready=await navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready);
  let subscription=await ready.pushManager.getSubscription();
  if(!subscription)subscription=await ready.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:urlBase64ToUint8Array(VAPID_PUBLIC_KEY)});
  const json=subscription.toJSON();
  const {error}=await client.from('emp_family_push_subscriptions').upsert({family_user_id:user.id,endpoint:subscription.endpoint,p256dh:json.keys.p256dh,auth_key:json.keys.auth},{onConflict:'endpoint'});
  if(error)throw error;
  notificationStatus('Teléfono registrado correctamente para push. Ya podés enviar una notificación de prueba.');
 }catch(e){notificationStatus('Permiso concedido, pero falló el registro push: '+e.message);}
}

// Avisos locales: solo mientras el portal está abierto. No son push en segundo plano.
const notificationState={enabled:false,seen:new Set(),ready:false,userId:null};
function notificationSupported(){return 'Notification' in window&&window.isSecureContext;}
function permissionHelp(){
 if(!notificationSupported())return 'Este navegador no admite notificaciones web. Abrí el enlace en Chrome para Android, no dentro de WhatsApp o Facebook.';
 if(Notification.permission==='denied')return 'Notificaciones bloqueadas para este sitio. En Chrome tocá el icono junto a la dirección → Permisos → Notificaciones → Permitir. Si no aparece, abrí Configuración de Android → Apps → Chrome → Notificaciones.';
 return 'Estado: '+Notification.permission+'. Chrome no concedió el permiso. Tocá «Diagnosticar permisos» para revisar la compatibilidad y el bloqueo del navegador.';
}
function notificationStatus(text){const el=$('notificationStatus');if(el)el.textContent=text;}
function notificationPreferenceKey(userId){return 'emp-family-notify-'+userId;}
function resetNotifications(){notificationState.enabled=false;notificationState.ready=false;notificationState.seen.clear();notificationState.userId=null;}
async function enableNotifications(){
 if(native)return registerNative();
 await subscribeFamilyPush();
}
function checkNotifications(events,userId){
 if(notificationState.userId!==userId){notificationState.userId=userId;notificationState.ready=false;notificationState.seen.clear();notificationState.enabled=notificationSupported()&&Notification.permission==='granted'&&localStorage.getItem(notificationPreferenceKey(userId))==='yes';}
 const eligible=events.filter(e=>!e.accion&&['SOS','ASISTENCIA','MEDICACION'].includes(e.tipo));
 const keys=eligible.map(e=>e.contact_id+'|'+e.event_key);
 if(!notificationState.ready){keys.forEach(k=>notificationState.seen.add(k));notificationState.ready=true;return;}
 if(!notificationState.enabled||document.hidden)return;
 for(const ev of eligible){
  const key=ev.contact_id+'|'+ev.event_key;
  if(notificationState.seen.has(key))continue;
  notificationState.seen.add(key);
  try{
   const title=ev.tipo==='SOS'?'EMP: aviso SOS':ev.tipo==='MEDICACION'?'EMP: toma sin confirmar':'EMP: solicitud de asistencia';
   const notice=new Notification(title,{body:'Tenés un aviso nuevo en tu Red Familiar. Ingresá para revisar los detalles.',tag:'emp-family-'+key,icon:'assets/familiar/03_red_familiar.webp'});
   notice.onclick=()=>{window.focus();notice.close();document.querySelector('[data-section=alertas]')?.click();};
  }catch(err){notificationStatus('No se pudo mostrar el aviso del navegador.');}
 }
}

function clear(id){$(id).replaceChildren();}
function empty(id,text){$(id).appendChild(Object.assign(elem('p',text),{className:'empty'}));}
const familyAsset='assets/familiar/';
const kindAssets={SOS:'06_sos.webp',MEDICACION:'10_control_medicacion.webp',ASISTENCIA:'14_seguimiento_asistencia.webp',consulta:'07_consulta_medica.webp',domicilio:'08_visita_domiciliaria.webp',traslado:'09_traslado_programado.webp'};
const statusAssets={RECIBIDA:'21_pendiente.webp',EN_EVALUACION:'22_en_evaluacion.webp',CONFIRMADA:'23_confirmada.webp',UNIDAD_ASIGNADA:'24_unidad_asignada.webp',EN_CURSO:'25_en_curso.webp',FINALIZADA:'26_finalizada.webp'};
function familyIcon(file){const img=elem('img');img.src=familyAsset+file;img.alt='';img.loading='lazy';return img;}
function cardHeading(icon,title,sub){const row=elem('div');row.className='family-card-head';const text=elem('div');text.append(elem('strong',title));if(sub)text.append(elem('small',sub));row.append(familyIcon(icon),text);return row;}
function statusPill(status){const pill=elem('span');pill.className='family-status-pill';pill.dataset.status=String(status||'');const icon=statusAssets[status];if(icon)pill.append(familyIcon(icon));pill.append(document.createTextNode(serviceStates[status]||String(status||'Sin estado').replaceAll('_',' ')));return pill;}
function eventCard(ev){
 const card=elem('article');card.className='event-card'+(ev.tipo==='SOS'?' family-sos-event':'');
 const type=elem('span',ev.tipo);type.className='event-type';card.appendChild(type);
 card.appendChild(cardHeading(kindAssets[ev.tipo]||'18_historial_eventos.webp',ev.titulo,ev.socio));
 card.appendChild(statusPill(ev.estado));
 const d=elem('div',new Date(ev.fecha).toLocaleString('es-AR'));d.className='event-date';card.appendChild(d);
 if(ev.accion){card.appendChild(elem('p',ev.accion==='CONTACTARE'?'✓ Voy a contactar al socio':'✓ Estoy al tanto'));return card;}
 const actions=elem('div');actions.className='actions';
 for(const [action,label] of [['VISTO','Estoy al tanto'],['CONTACTARE','Voy a contactarlo']]){
  actions.appendChild(button(label,async function(){
   this.disabled=true;
   const {error}=await client.from('emp_family_acknowledgements').insert({family_user_id:(await client.auth.getUser()).data.user.id,contact_id:ev.contact_id,event_key:ev.event_key,action});
   if(error){msg('appMessage','No se pudo registrar: '+error.message);this.disabled=false;return;}
   await refresh();
  }));
 }
 card.appendChild(actions);return card;
}
function renderEvents(id,events,emptyText){
 clear(id);if(!events.length){empty(id,emptyText);return;}
 for(const ev of events)$(id).appendChild(eventCard(ev));
}

// Delegated assistance uses the current family account and server-verified links.
const serviceForm=$('familyServiceForm'),servicePerson=$('familyRequestPerson'),serviceButtons=[...document.querySelectorAll('[data-service]')],serviceNames={consulta:'Consulta médica',domicilio:'Visita domiciliaria',traslado:'Traslado programado'};
let serviceLinks=[],serviceKind='',serviceBusy=false,serviceUser=null,serviceAttempt=null,serviceRefreshBusy=false,quickKind='';
function resetService(clearMessage=true){serviceKind='';serviceAttempt=null;serviceForm.reset();serviceForm.hidden=true;serviceButtons.forEach(b=>b.setAttribute('aria-pressed','false'));if(clearMessage)msg('familyRequestMessage','');}
function resetServiceAccount(){quickKind='';serviceUser=null;serviceLinks=[];resetService();servicePerson.replaceChildren(new Option('Seleccioná un socio',''));servicePerson.disabled=true;serviceButtons.forEach(b=>b.disabled=true);$('familyOwnRequests').replaceChildren();$('familyServiceTimeline').replaceChildren();msg('familyRequestPermission','');}
function updateServiceAccess(){const l=serviceLinks.find(x=>x.id===servicePerson.value);const allowed=!!l?.puede_solicitar;serviceButtons.forEach(b=>b.disabled=!allowed||serviceBusy);msg('familyRequestPermission',l?(allowed?'Permiso de asistencia activo.':'Este socio todavía no autorizó solicitudes en su nombre.'):'Seleccioná una persona vinculada.');if(!allowed&&serviceKind)resetService(false);if(allowed&&quickKind&&!serviceBusy){const kind=quickKind;quickKind='';serviceButtons.find(b=>b.dataset.service===kind)?.click();}}
const serviceStates={RECIBIDA:'Recibida por Central',EN_EVALUACION:'En evaluación',CONFIRMADA:'Confirmada',UNIDAD_ASIGNADA:'Unidad asignada',EN_CURSO:'En curso',FINALIZADA:'Finalizada',CANCELADA:'Cancelada',RECHAZADA:'Rechazada'};
function renderServiceTimeline(rows){const target=$('familyServiceTimeline');target.replaceChildren();if(!Array.isArray(rows)){target.append(elem('p','No se pudo consultar el historial de cambios.'));return;}if(!rows.length){target.append(elem('p','Sin cambios de estado registrados todavía.'));return;}for(const r of rows){const c=elem('article');c.className='event-card family-timeline-item';c.append(cardHeading(kindAssets[r.tipo]||'14_seguimiento_asistencia.webp',serviceNames[r.tipo]||r.tipo,r.socio),statusPill(r.estado),elem('small',new Date(r.fecha).toLocaleString('es-AR',{timeZone:'America/Argentina/Buenos_Aires'})),elem('small','Solicitud: '+r.request_id));target.append(c);}}
async function refreshServices(){if(serviceRefreshBusy)return;serviceRefreshBusy=true;try{
 const {data:{user}}=await client.auth.getUser();if(!user){resetServiceAccount();return;}
 if(serviceUser!==user.id){resetServiceAccount();serviceUser=user.id;}
 const [a,b,t]=await Promise.all([client.rpc('emp_family_request_links'),client.rpc('emp_family_my_service_requests'),client.rpc('emp_family_service_timeline')]);
 const {data:{user:current}}=await client.auth.getUser();if(!current||current.id!==user.id||serviceUser!==user.id)return;
 if(a.error)throw a.error;if(b.error)throw b.error;renderServiceTimeline(t.error?null:t.data);
 serviceLinks=Array.isArray(a.data)?a.data:[];const selected=servicePerson.value;
 servicePerson.replaceChildren(new Option('Seleccioná un socio',''),...serviceLinks.map(l=>new Option(l.nombre+(l.puede_solicitar?'':' · sin permiso'),l.id)));servicePerson.value=serviceLinks.some(l=>l.id===selected)?selected:'';
 if(!servicePerson.value&&serviceLinks.length===1)servicePerson.value=serviceLinks[0].id;
 servicePerson.disabled=!serviceLinks.length||serviceBusy;updateServiceAccess();
 if(!serviceLinks.length)msg('familyRequestPermission','Todavía no tenés socios vinculados.');
 const own=$('familyOwnRequests');own.replaceChildren();if(!b.data?.length)own.append(elem('p','No hay solicitudes propias disponibles.'));
 for(const req of b.data||[]){const card=elem('article');card.className='person-card';card.append(cardHeading(kindAssets[req.tipo]||'14_seguimiento_asistencia.webp',serviceNames[req.tipo]||req.tipo,req.socio),statusPill(req.estado),elem('p',new Date(req.created_at).toLocaleString('es-AR',{timeZone:'America/Argentina/Buenos_Aires'})),elem('small','Solicitud: '+req.id));if(req.fecha_traslado)card.append(elem('p','Fecha solicitada: '+new Date(req.fecha_traslado).toLocaleString('es-AR',{timeZone:'America/Argentina/Buenos_Aires'})));own.append(card);}
 }catch(e){serviceLinks=[];servicePerson.disabled=true;updateServiceAccess();msg('familyRequestPermission','No se pudo verificar el permiso. Actualizá para continuar.');$('familyOwnRequests').replaceChildren(elem('p','No se pudo consultar el historial.'));renderServiceTimeline(null);}finally{serviceRefreshBusy=false;}}
servicePerson.onchange=()=>{resetService();updateServiceAccess();};
function argMinTransfer(){return new Date(Date.now()+86400000-10800000+60000).toISOString().slice(0,16);}
for(const b of serviceButtons)b.onclick=()=>{if(serviceBusy||!serviceLinks.find(l=>l.id===servicePerson.value&&l.puede_solicitar))return;resetService();serviceKind=b.dataset.service;serviceButtons.forEach(x=>x.setAttribute('aria-pressed',String(x===b)));$('familyServiceTitle').textContent=serviceNames[serviceKind];$('familyRequestContext').textContent='Atención para: '+(serviceLinks.find(l=>l.id===servicePerson.value)?.nombre||'');const transfer=serviceKind==='traslado';$('familyClinicalFields').disabled=transfer;$('familyClinicalFields').hidden=transfer;$('familyTransferFields').disabled=!transfer;$('familyTransferFields').hidden=!transfer;$('familyVisitAddress').hidden=serviceKind!=='domicilio';const address=serviceForm.querySelector('[name=direccion]');address.disabled=serviceKind!=='domicilio';address.required=serviceKind==='domicilio';serviceForm.querySelector('[name=fecha]').min=argMinTransfer();serviceForm.hidden=false;serviceForm.scrollIntoView({behavior:'smooth',block:'nearest'});};
$('familyCancelRequest').onclick=()=>{if(!serviceBusy)resetService();};
serviceForm.onsubmit=async e=>{e.preventDefault();if(serviceBusy||!serviceKind||!serviceLinks.some(l=>l.id===servicePerson.value&&l.puede_solicitar))return;
 const fields=Object.fromEntries(new FormData(serviceForm));delete fields.confirmacion;let fecha=null;
 if(serviceKind==='traslado'){const raw=fields.fecha;delete fields.fecha;const parsed=new Date(raw+':00-03:00');if(!Number.isFinite(parsed.getTime())||parsed.getTime()<Date.now()+86400000){msg('familyRequestMessage','Elegí una fecha con al menos 24 horas de anticipación.');return;}fecha=parsed.toISOString();}
 else if(fields.alarma!=='No'){msg('familyRequestMessage','Posible emergencia. No esperes una solicitud programada: llamá a EMP o al 107.');return;}
 const contact=servicePerson.value,kind=serviceKind,account=serviceUser;const fingerprint=JSON.stringify([account,contact,kind,fields,fecha]);if(!serviceAttempt||serviceAttempt.fingerprint!==fingerprint){if(!globalThis.crypto?.randomUUID){msg('familyRequestMessage','No se puede generar un identificador seguro. Actualizá la aplicación.');return;}serviceAttempt={fingerprint,id:crypto.randomUUID()};}
 serviceBusy=true;servicePerson.disabled=true;serviceButtons.forEach(b=>b.disabled=true);$('familySendRequest').disabled=true;$('familyCancelRequest').disabled=true;msg('familyRequestMessage','Enviando solicitud a Central…');
 try{const {data,error}=await client.rpc('emp_family_create_service_request',{p_contact:contact,p_request_id:serviceAttempt.id,p_tipo:kind,p_datos:fields,p_fecha:fecha});if(error||!data)throw error||Error('Sin confirmación del servidor');if(serviceUser!==account)return;resetService(false);msg('familyRequestMessage','Solicitud recibida por Central EMP. Número: '+data+'. Pendiente de evaluación; no constituye confirmación de atención ni reserva.');}
 catch(e){if(serviceUser===account)msg('familyRequestMessage','No se confirmó el envío: '+(e.message||'Reintentá sin cambiar los datos.'));}finally{serviceBusy=false;$('familySendRequest').disabled=false;$('familyCancelRequest').disabled=false;servicePerson.disabled=!serviceLinks.length;updateServiceAccess();refreshServices();}
};

let familyRefreshBusy=false;
async function refresh(){
 if(familyRefreshBusy)return;familyRefreshBusy=true;refreshServices();
 msg('appMessage','Actualizando información...');
 try{
  const {data:{user:refreshUser}}=await client.auth.getUser();if(!refreshUser)return;
  if(!document.querySelector('[data-view=vida360]')?.classList.contains('hidden'))void window.Vida360Family?.refresh(client,refreshUser.id);
  const [{data:inv,error:ie},{data:feed,error:fe},{data:due,error:de}]=await Promise.all([
   client.rpc('emp_family_my_invitations'),client.rpc('emp_family_feed'),client.rpc('emp_family_medication_due')
  ]);
  const {data:{user:activeUser}}=await client.auth.getUser();if(!activeUser||activeUser.id!==refreshUser.id)return;
  if(ie)throw ie;if(fe)throw fe;if(de)throw de;
  const links=feed?.links||[];
  const recorded=feed?.events||[];
  const generated=Array.isArray(due)?due:[];
  const generatedKeys=new Set(generated.map(e=>e.contact_id+'|'+e.fecha));
  currentEvents=[...recorded.filter(e=>e.tipo!=='MEDICACION'||!generatedKeys.has(e.contact_id+'|'+e.fecha)),...generated].sort((a,b)=>new Date(b.fecha)-new Date(a.fecha));
  $('linkedCount').textContent=String(links.length);
  $('newCount').textContent=String(currentEvents.filter(e=>!e.accion).length);
  const sosPending=currentEvents.filter(e=>e.tipo==='SOS'&&!e.accion);const count=$('familySOSCount');count.hidden=!sosPending.length;count.textContent=String(sosPending.length);
  const sosBanner=$('familyUrgentBanner');
  if(sosBanner){sosBanner.hidden=!sosPending.length; if(sosPending.length){sosBanner.querySelector('strong').textContent='🚨 '+sosPending.length+' alerta(s) SOS para revisar';sosBanner.querySelector('p').textContent='Avisos recibidos de personas vinculadas. Confirmá que estás al tanto desde Alertas.';}}
  clear('linked');
  if(!links.length)empty('linked','Todavía no hay socios vinculados.');
  for(const l of links){
   const c=elem('article');c.className='person-card';c.appendChild(cardHeading('02_socio_adulto_mayor.webp',l.nombre,'Socio vinculado'));
   c.appendChild(elem('span','Avisos: '+[l.sos?'SOS':null,l.asistencia?'Asistencia':null,l.medicacion?'Medicación':null].filter(Boolean).join(' · ')));
   $('linked').appendChild(c);
  }
  clear('invitations');
  if(!inv?.length)empty('invitations','No hay invitaciones pendientes.');
  for(const item of inv||[]){
   const c=elem('article');c.className='invite';c.appendChild(elem('strong',item.owner_display));
   c.appendChild(elem('p','Vínculo: '+item.relacion));
   c.appendChild(button('Aceptar vinculación',async function(){
    if(!confirm('¿Aceptás esta vinculación?'))return;this.disabled=true;
    const {data,error}=await client.rpc('emp_family_accept_invitation',{p_id:item.id});
    if(error||!data){msg('appMessage',error?.message||'Invitación no disponible');this.disabled=false;return;}await refresh();
   }));$('invitations').appendChild(c);
  }
  renderEvents('recentEvents',currentEvents.slice(0,4),'Sin novedades recientes.');
  renderEvents('sosEvents',currentEvents.filter(e=>e.tipo==='SOS'),'No hay alertas SOS recientes.');
  renderEvents('medEvents',currentEvents.filter(e=>e.tipo==='MEDICACION'),'No hay tomas sin confirmar registradas.');
  renderEvents('assistEvents',currentEvents.filter(e=>e.tipo==='ASISTENCIA'),'No hay solicitudes de asistencia recientes.');
  const {data:{user:notificationUser}}=await client.auth.getUser();
  if(notificationUser&&!native)checkNotifications(currentEvents,notificationUser.id);
  if(native&&nativeToken&&notificationUser?.id===nativeUser&&Date.now()-vidaDeviceRefreshed>86400000){vidaDeviceRefreshed=Date.now();void client.rpc('vida360_register_device',{p_token:nativeToken});}
  msg('appMessage','');const health=$('familyConnectionState');health.dataset.state='ok';health.textContent='Información actualizada · '+new Date().toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit'});
 }catch(e){msg('appMessage','No se pudieron actualizar los datos: '+e.message);const health=$('familyConnectionState');health.dataset.state='error';health.textContent='Sin actualización confirmada. Los datos visibles pueden estar desactualizados.';}finally{familyRefreshBusy=false;}
}
document.querySelectorAll('[data-section]').forEach(b=>b.onclick=()=>{
 const target=b.dataset.section;
 $('appPanel').dataset.currentView=target;
 document.querySelectorAll('[data-section]').forEach(x=>{x.classList.toggle('active',x===b);if(x===b)x.setAttribute('aria-current','page');else x.removeAttribute('aria-current');});
 document.querySelectorAll('[data-view]').forEach(x=>x.classList.toggle('hidden',x.dataset.view!==target));
 if(target==='vida360')void client.auth.getUser().then(({data:{user}})=>{if(user)window.Vida360Family?.refresh(client,user.id);});else window.Vida360Family?.clear();
 window.scrollTo({top:0,behavior:'smooth'});
});
document.querySelectorAll('[data-quick-service]').forEach(b=>b.onclick=()=>{quickKind=b.dataset.quickService;document.querySelector('[data-section=asistencia]').click();updateServiceAccess();if(quickKind)servicePerson.focus();refreshServices();});
window.addEventListener('offline',()=>{const h=$('familyConnectionState');h.dataset.state='error';h.textContent='Sin conexión. No se pueden confirmar nuevos avisos ni solicitudes.';});
window.addEventListener('online',refresh);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!app.classList.contains('hidden'))refresh();});
function placeThemeButton(){const b=$('empGlobalTheme');if(!b)return;const target=app.classList.contains('hidden')?auth.querySelector('.actions'):app.querySelector('.family-account');if(target&&b.parentElement!==target)target.append(b);}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',placeThemeButton);else placeThemeButton();

$('loginForm').onsubmit=async e=>{
 e.preventDefault();const email=$('email').value.trim(),password=$('password').value;
 msg('authMessage','Ingresando...');
 const {error}=await client.auth.signInWithPassword({email,password});
 if(error){msg('authMessage',error.message==='Email not confirmed'?'La cuenta todavía no está habilitada. Contactá a EMP para activarla.':error.message);return;}
 msg('authMessage','');await render();
};
$('registerBtn').onclick=async()=>{
 const email=$('email').value.trim(),password=$('password').value;
 if(!email||password.length<6){msg('authMessage','Ingresá un correo válido y una contraseña de al menos 6 caracteres.');return;}
 msg('authMessage','Registrando cuenta...');
 const {data,error}=await client.auth.signUp({email,password,emailRedirectTo:new URL('familiar.html',location.href).href});
 msg('authMessage',error?'No se pudo registrar: '+error.message:(data.session?'Cuenta creada. Revisá las invitaciones.':'Revisá tu correo para confirmar la cuenta antes de ingresar.'));
 if(data.session)await render();
};
$('logoutBtn').onclick=async()=>{if(native&&nativeToken){const {error}=await client.from('device_tokens').delete().eq('user_id',nativeUser).eq('token',nativeToken);if(error){msg('appMessage','No se pudo desvincular este teléfono. Reintentá.');return;}await window.Capacitor.Plugins.FirebaseMessaging.deleteToken();nativeToken=null;nativeUser=null;}await client.auth.signOut();await render();};
$('refreshBtn').onclick=refresh;
$('enableFamilyNotifications').onclick=enableNotifications;
$('registerFamilyPush').onclick=subscribeFamilyPush;
$('testFamilyPush').onclick=testFamilyPush;
$('diagnoseFamilyNotifications').onclick=diagnoseFamilyNotifications;
client.auth.onAuthStateChange(()=>{setTimeout(render,0);});
setInterval(()=>{if(!document.hidden&&!app.classList.contains('hidden'))refresh();},30000);
if(!native&&'serviceWorker' in navigator&&window.isSecureContext){navigator.serviceWorker.register('./sw.js').catch(()=>{});}
render();
})();
