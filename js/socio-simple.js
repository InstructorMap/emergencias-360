/* EMP Socio. Los avisos se reconstruyen con datos de la cuenta actual.
   Solo se persisten claves de lectura y preferencias, sin textos clínicos. */
(()=>{
'use strict';
const S=window.E360Store,M=window.SocioMedication,$=id=>document.getElementById(id);
const app=$('appNormal');
if(!app||!M||!S)return;
const titles={inicio:'EMP Socio',sos:'Emergencias',asistencia:'Pedir asistencia',salud:'Mi salud',med:'Mi medicación',
  family:'Mi familia',vida360:'Mi bienestar',compania360:'Compañía 360',solicitudes:'Mis solicitudes',plan:'Mi plan',
  beneficios:'Beneficios',credencial:'Mi credencial',alertas:'Notificaciones',ficha:'Mi perfil'};
const stateLabels={RECIBIDA:'Solicitud recibida',EN_EVALUACION:'En evaluación',CONFIRMADA:'Atención confirmada',
  UNIDAD_ASIGNADA:'Unidad asignada',EN_CURSO:'En curso',FINALIZADA:'Finalizada',CANCELADA:'Cancelada',RECHAZADA:'Rechazada'};
const kinds={consulta:'Consulta médica',domicilio:'Visita domiciliaria',traslado:'Traslado programado'};
const native=()=>window.Capacitor?.Plugins?.SocioReminders;
const owner=()=>{
  const p=S.getActiveProfile(),u=S.getUser()?.id;
  return S.isLoggedIn()&&u&&p?.role==='socio'&&!p.mustChangePassword&&(!p.userId||p.userId===u)?u:null;
};
const make=(tag,value)=>{const e=document.createElement(tag);if(value!=null)e.textContent=value;return e;};
const time=t=>new Date(t).toLocaleString('es-AR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
const go=target=>{if(Object.hasOwn(titles,target))$('nav-'+target)?.click();};
let uid=null,renderMeds=()=>{},requests=[],contacts=[],update=null,seen=new Set(),events=[],pushes=[],alarmIssue='',loadedDay='',sign='',syncTask=Promise.resolve();
let stack=[],back=false,loading=false;
const valid=()=>!!uid&&uid===owner()&&!app.hidden;
function read(key,def){try{return JSON.parse(localStorage.getItem('emp-socio:'+uid+':'+key))??def;}catch{return def;}}
function write(key,val){try{localStorage.setItem('emp-socio:'+uid+':'+key,JSON.stringify(val));}catch{}}
function select(page){
  const prev=app.dataset.page;
  if(!back&&prev!==page){
    if(['inicio','credencial','ficha','alertas'].includes(page))stack=[];
    else stack=[...stack.slice(-8),prev];
  }
  back=false;
  app.dataset.page=page;
  $('simpleTitle').textContent=titles[page];
  $('simpleBack').hidden=page==='inicio';
  $('headerBrand').hidden=page!=='inicio';
  $('simpleSOS').hidden=['inicio','sos'].includes(page);
  $('accessDock').hidden=!$('simpleSOS').hidden;
  const group=['inicio','alertas','ficha','credencial'].includes(page)?page:'inicio';
  app.querySelectorAll('.bottom-nav > button').forEach(b=>{
    b.classList.toggle('active',b.dataset.target===group);
    if(b.dataset.target===group)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
  });
  if(page==='asistencia')window.EMPAssistance?.reset();
  if(page==='family')$('empFamilyReload').click();
  if(page==='med')renderMeds();
  if(page==='solicitudes'||page==='alertas')void refreshRemote();
  if(valid())refresh();
  window.scrollTo(0,0);
}
$('simpleBack').onclick=()=>{
  if(app.dataset.page==='asistencia'&&window.EMPAssistance?.isOpen()){window.EMPAssistance.reset();window.scrollTo(0,0);return;}
  back=true;go(stack.pop()||'inicio');
};
app.addEventListener('click',ev=>{const btn=ev.target.closest('[data-go]');if(btn)go(btn.dataset.go);});
$('adminRehearsal').hidden=!window.Capacitor?.isNativePlatform?.();
$('profileAccess').onclick=$('accessDock').onclick=()=>$('empAccessibilityToggle')?.click();
$('setupEmma').onclick=()=>{$('compania360Open').click();$('c360Settings').click();};
$('voiceGuide').onclick=async()=>{
  const t='Hola, soy Emma, tu acompañante de emep. Para pedir ayuda urgente, mantené apretado el botón rojo durante un segundo y medio. Para conversar, tocá la cara de Emma en la barra inferior. Para escuchar esta pantalla, elegí accesibilidad y leer pantalla.';
  try{await window.Capacitor.Plugins.SocioAccessibility.speakCompanion({text:t});}catch{window.alert(t.replace('emep','EMP'));}
};
$('familyReport').onclick=()=>{$('vida360Open').click();window.Vida360?.openSection('family');};
function configureSize(size){
  if(!['large','xl'].includes(size))size='normal';
  document.documentElement.dataset.socioSize=size;$('socioSize').value=size;
  document.body.classList.toggle('modo-mayor',size!=='normal');
  $('btnModoMayor').setAttribute('aria-pressed',String(size!=='normal'));
}
$('socioSize').onchange=()=>{configureSize($('socioSize').value);write('size',$('socioSize').value);};
function acknowledge(keys){
  for(const key of keys)seen.add(key);
  seen=new Set([...seen].slice(-350));write('read',[...seen]);renderAlerts();
}
$('markAll').onclick=()=>acknowledge(events.map(e=>e.key));
function renderAlerts(){
  const unread=events.filter(x=>!seen.has(x.key)).length;
  $('unreadBadge').hidden=!unread;$('unreadBadge').textContent=unread>99?'99+':String(unread);
  $('unreadLabel').textContent=unread?unread+' sin leer':events.length?'Estás al día.':'Todavía no hay avisos.';
  $('nav-alertas').setAttribute('aria-label','Alertas, '+unread+' sin leer');
  $('markAll').disabled=!unread;$('markAll').hidden=!events.length;
  const list=$('alertList');list.replaceChildren();
  for(const x of events){
    const b=make('button'),box=make('span',x.title),icon=make('img');
    b.type='button';if(!seen.has(x.key))b.className='unread';
    icon.src='assets/'+x.icon;icon.alt='';box.append(make('small',x.detail));b.append(icon,box);
    b.onclick=()=>{
      if(!valid())return;
      acknowledge([x.key]);
      if(x.target==='update'){$('empUpdateCard').scrollIntoView({block:'center'});$('empDownloadUpdate').focus();}
      else go(x.target);
    };
    list.append(b);
  }
}
function refresh(){
  if(!valid())return;
  const p=S.getActiveProfile(),now=new Date(),hh=now.getHours(),name=(p.nombre||'').trim().split(/[ ,]+/)[0];
  const greet=hh<6||hh>=20?'Buenas noches':hh<13?'Buen día':'Buenas tardes';
  $('socioGreeting').textContent=greet+(name?', '+name:'');
  $('profileName').textContent=p.nombre||'Mi perfil';
  $('siteName').textContent='· '+($('baseSelector').selectedOptions[0]?.textContent||'EMP');
  const meds=S.getMedications(),logs=S.getDoseHistory(),rows=M.today(meds,logs,now);
  const yesterday=new Date(now);yesterday.setDate(now.getDate()-1);
  const tomorrow=new Date(now);tomorrow.setDate(now.getDate()+1);
  const due=[...M.today(meds,logs,yesterday).filter(d=>+now-Date.parse(d.scheduledAt)<5400000),...rows]
    .filter(d=>!d.confirmed&&Date.parse(d.scheduledAt)<=+now);
  const next=rows.find(d=>Date.parse(d.scheduledAt)>+now&&!d.confirmed);
  const future=M.doses(meds,tomorrow)[0];
  $('nextDose').textContent=due.length?'Tomas sin confirmar · '+due.length:next?'Próxima toma hoy a las '+next.hora:future?'Próxima toma mañana a las '+future.hora:'No tenés tomas programadas.';
  const out=[];
  for(const d of due){
    const late=+now-Date.parse(d.scheduledAt)>=900000;
    out.push({key:'med:'+d.medicationId+':'+Date.parse(d.scheduledAt)+':'+late,title:late?'Medicación sin confirmar':'Recordatorio de medicación',
      detail:'Revisá la toma del '+time(d.scheduledAt),target:'med',icon:'vida360/medicacion.webp'});
  }
  if(alarmIssue&&meds.length)out.push({key:'permission:'+alarmIssue,title:'Revisá tus alarmas',detail:alarmIssue,target:'med',icon:'familiar/05_notificaciones.webp'});
  if(update)out.push({key:'version:'+update,title:'Nueva actualización',detail:'Versión '+update+' · Ver actualización',target:'update',icon:'familiar/05_notificaciones.webp'});
  for(const r of requests.slice(0,12))out.push({key:'req:'+r.id+':'+r.estado,title:stateLabels[r.estado]||'Estado de solicitud',detail:(kinds[r.tipo]||'Asistencia')+' · '+time(r.updated_at||r.created_at),target:'solicitudes',icon:'familiar/14_seguimiento_asistencia.webp'});
  for(const r of contacts.filter(x=>x.estado_vinculacion!=='PENDIENTE'))out.push({key:'family:'+r.id+':'+r.estado_vinculacion+':'+r.updated_at,
    title:'Red Familiar',detail:!r.activo?'Acceso revocado':r.estado_vinculacion==='ACEPTADA'?'Vinculación aceptada · Revisá los permisos':'Cambio en una vinculación',target:'family',icon:'vida360/familia.webp'});
  for(const i of S.getMyIncidents().filter(x=>!['CANCELADA','CERRADA'].includes(x.status)).slice(0,3))
    out.unshift({key:'sos:'+i.id+':'+i.status,title:'Estado de emergencia',detail:window.Compania360Core.incidentStatus([i],navigator.onLine),target:'sos',icon:'socio/boton_sos.webp'});
  const hello=read('hello','');
  if(hello&&String(hh).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0')>=hello)
    out.push({key:'hello:'+M.key(now),title:'Emma · Compañía 360',detail:'¿Cómo estás hoy? Tocá para conversar.',target:'compania360',icon:'compania360/avatar/sonrisa.webp'});
  events=[...out,...pushes];renderAlerts();
  const hint=$('homeReminder');hint.hidden=!due.length&&!alarmIssue;
  hint.textContent=due.length?due.length+(due.length===1?' toma sin confirmar':' tomas sin confirmar')+' · Revisar ›':alarmIssue;
}
function showRequests(){
  const list=$('requestList');list.replaceChildren();
  $('requestStatus').textContent=requests.length?'':'Todavía no hay solicitudes.';
  for(const r of requests){
    const box=make('article');box.className='simple-status-card';
    box.append(make('strong',kinds[r.tipo]||'Solicitud de atención'),make('p','Registrada el '+time(r.created_at)),
      make('h2',stateLabels[r.estado]||'Estado por verificar'),make('p','Último cambio · '+time(r.updated_at||r.created_at)));
    if(['RECIBIDA','EN_EVALUACION'].includes(r.estado))box.append(make('p','Aguardá la confirmación de Central.'));
    if(r.fecha_traslado)box.append(make('p','Fecha solicitada · '+time(r.fecha_traslado)));
    list.append(box);
  }
}
async function refreshRemote(){
  if(loading||!valid()||document.hidden)return;
  loading=true;const who=uid;
  $('requestStatus').textContent='Consultando…';
  try{
    const [a,b]=await Promise.allSettled([S.myServiceRequests(),S.listFamilyContacts()]);
    if(!valid()||uid!==who)return;
    if(a.status==='fulfilled'){requests=a.value;showRequests();}
    else $('requestStatus').textContent='Sin actualización. Revisá tu conexión y volvé a intentar.';
    if(b.status==='fulfilled')contacts=b.value.filter(c=>c.owner_user_id===who);
    refresh();
  }finally{loading=false;}
}
$('reloadRequests').onclick=refreshRemote;
document.addEventListener('emp-request',ev=>{
  if(!valid())return;
  const r=ev.detail;requests=[r,...requests.filter(x=>x.id!==r.id)];showRequests();refresh();
});
function alarms(){
  const who=uid;
  syncTask=syncTask.catch(()=>{}).then(async()=>{
    if(!valid()||uid!==who)return;
    const meds=S.getMedications(), greeting=read('hello','');
    const slots=M.slots(meds,S.getDoseHistory(),greeting);
    let state='web';
    if(window.E360Capacitor?.isNative){
      try{
        if(S._getState().medicationsLoaded===false)throw Error();
        const answer=await native().sync({slots});
        state=M.verify(slots,answer);
        if(state!=='error')await window.E360Capacitor.clearLegacyMedicationReminders();
      }catch{state='error';}
    }
    if(!valid()||uid!==who)return;
    const text={empty:'',web:'Los avisos con la app cerrada requieren la aplicación Android.',
      error:'No se pudieron verificar todas las alarmas. Revisá los permisos de Android.',
      approx:'Alarmas registradas. Pueden demorarse porque falta el permiso de alarmas exactas.',
      exact:'Android registró los horarios. Si no confirmás, habrá otro aviso a los 15 minutos.'}[state];
    alarmIssue=meds.length&&['error','approx'].includes(state)?text:'';
    $('fixAlarm').hidden=!alarmIssue;$('alarmResult').hidden=!meds.length||state==='web';
    $('alarmResult').textContent=text;
    $('helloResult').textContent=greeting?(state==='exact'?'Saludo programado para las '+greeting+'.':text):'';
    refresh();return state;
  });
  return syncTask;
}
$('fixAlarm').onclick=async()=>{
  try{await native().settings();}catch{$('alarmResult').textContent='Abrí Ajustes de Android y revisá las notificaciones de EMP Socio.';}
};
$('saveHello').onclick=async()=>{
  if(!valid())return;
  const enabled=$('enableHello').checked,h=$('helloTime').value;
  if(enabled&&!h){$('helloResult').textContent='Elegí un horario.';return;}
  if(enabled&&!native()){$('helloResult').textContent='Disponible en la app para Android.';return;}
  write('hello',enabled?h:'');await alarms();
  if(!enabled)$('helloResult').textContent='Saludo desactivado.';
};
async function syncDay(){
  if(!valid())return;
  const who=uid;
  const day=M.key(new Date());
  const schedule=JSON.stringify(S.getMedications().map(m=>[m.id,m.horarios]));
  sign=schedule;loadedDay=day;
  // Registrar en Android no depende de una conexión de datos.
  const registered=alarms();
  const wasPending=JSON.stringify(M.slots(S.getMedications(),S.getDoseHistory(),null));
  try{
    if(S.getMedications().length)await S.syncDoseSchedule();
    if(valid()&&uid===who){
      renderMeds();refresh();
      if(wasPending!==JSON.stringify(M.slots(S.getMedications(),S.getDoseHistory(),null)))return alarms();
    }
  }catch{
    if(valid()&&uid===who){
      loadedDay='';
      $('nextDose').textContent='No pudimos actualizar tus tomas. Revisá la conexión.';
    }
  }
  return registered;
}
async function consume(){
  if(!valid()||!native())return;
  const who=uid;
  try{const {target}=await native().consume();if(who===uid&&valid()&&['med','compania360'].includes(target))go(target);}catch{}
}
function push(n,open){
  if(!valid())return;
  const k=String(n?.data?.kind||n?.data?.type||'').toLowerCase();
  const target=/sos|incident|ack/.test(k)?'sos':/medic/.test(k)?'med':/family/.test(k)?'family':/service|asist/.test(k)?'solicitudes':'alertas';
  const key='push:'+String(n?.id||n?.data?.event_id||Date.now()).slice(0,100);
  if(!pushes.some(p=>p.key===key))pushes=[{key,title:'Aviso de EMP',detail:String(n?.title||'Consultá tus notificaciones').slice(0,120),
    target,icon:'familiar/05_notificaciones.webp'},...pushes.slice(0,15)];
  refresh();if(open)go(target);
}
function start(renderFn){
  uid=owner();if(!valid())return;
  renderMeds=renderFn;seen=new Set(read('read',[]));configureSize(read('size',document.body.classList.contains('modo-mayor')?'large':'normal'));
  $('enableHello').checked=!!read('hello','');$('helloTime').value=read('hello','')||'09:00';
  refresh();void refreshRemote();void syncDay();void consume();window.EMPUpdates?.check();
}
async function logout(){
  uid=null;events=[];seen.clear();contacts=[];pushes=[];requests=[];
  await syncTask.catch(()=>{});
  try{await native()?.sync({slots:[]});await window.E360Capacitor?.clearLegacyMedicationReminders?.();}catch{}
}
window.SocioUI={unreadCount:()=>valid()?events.filter(x=>!seen.has(x.key)).length:null,start,select,go,logout,syncDay,alarms,refresh,update:tag=>{update=tag;refresh();}};
S.subscribe?.(event=>{
  if(!valid()||event?.type!=='STATE_CHANGED')return;
  if(sign!==JSON.stringify(S.getMedications().map(m=>[m.id,m.horarios])))void syncDay();
  else refresh();
});
setInterval(()=>{if(valid()&&!document.hidden){
  if(loadedDay!==M.key(new Date()))void syncDay();
  else{refresh();if(app.dataset.page==='med'&&!document.querySelector('#medicacionHoy button:focus'))renderMeds();}
}},30000);
setInterval(()=>{if(valid()&&!document.hidden)void refreshRemote();},90000);
let lastActive=0;
function resume(){
  if(!valid()||document.hidden||Date.now()-lastActive<800)return;
  lastActive=Date.now();void consume();void syncDay();void refreshRemote();window.EMPUpdates?.check();
}
document.addEventListener('visibilitychange',resume);
window.addEventListener('online',resume);
const plugins=window.Capacitor?.Plugins;
try{
  plugins?.App?.addListener('appStateChange',e=>{if(e.isActive)resume();});
  plugins?.FirebaseMessaging?.addListener('notificationReceived',e=>push(e.notification,false));
  plugins?.FirebaseMessaging?.addListener('notificationActionPerformed',e=>push(e.notification,true));
  plugins?.LocalNotifications?.addListener('localNotificationActionPerformed',e=>{
    if(valid())go(e.notification?.extra?.incidentId?'sos':e.notification?.extra?.medicationId?'med':'alertas');
  });
}catch{}
})();
