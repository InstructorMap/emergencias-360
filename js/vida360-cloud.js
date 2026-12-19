/* Vida 360: opt-in aggregate synchronization, account scoped. */
(function(root){
'use strict';
const labels={muy_bien:'Muy bien',bien:'Bien',regular:'Regular',triste:'Triste',mal:'Mal'};
function aggregate(day,date,updated){
 if(!day)return null;
 const n=(x,max)=>Number.isInteger(x)&&x>=0&&x<=max?x:null;
 const positive=(x,max)=>n(x,max)>0?x:null;
 const water=Array.isArray(day.waterTimes)?[...new Set(day.waterTimes)].slice(0,8):[];
 const done=Array.isArray(day.water)?[...new Set(day.water)].filter(x=>water.includes(x)).length:0;
 const gameGoal=positive(day.gameGoal,8),games=Array.isArray(day.games)?Math.min(8,new Set(day.games).size):0;
 const r={p_day:date,p_mood:Object.hasOwn(labels,day.mood)?day.mood:null,p_steps:n(day.steps?.count,1000000),p_step_goal:positive(day.stepGoal,100000),p_water_done:water.length?done:null,p_water_goal:water.length||null,p_games_done:games||gameGoal?games:null,p_game_goal:gameGoal,p_client_updated:updated};
 if(Object.entries(r).filter(([k])=>!['p_day','p_client_updated'].includes(k)).every(([,v])=>v===null))return null;
 return r;
}
function goalStatus(actual,target,partial=false){if(actual==null)return 'Sin datos';if(target==null)return 'Sin objetivo';if(actual>=target)return 'Objetivo alcanzado';return partial?'Registro parcial · objetivo no confirmado':'Objetivo aún no confirmado';}
if(typeof module!=='undefined'&&module.exports){module.exports={aggregate,goalStatus};return;}
const Store=root.E360Store;let owner=null,state=null,config=null,busy=false,timer=null,lastSync=0,view=null,epoch=0;
const client=()=>Store?._getState()?.supabase;
const valid=()=>owner&&Store?.getUser()?.id===owner&&Store?.isLoggedIn()&&Store?.getActiveProfile()?.role==='socio';
const rpc=async(name,args={})=>{if(!valid()||!client())throw Error('Sesión de socio requerida');const who=owner;const {data,error}=await client().rpc(name,args);if(error)throw error;if(!valid()||who!==owner)throw Error('Sesión modificada');return data;};
const status=txt=>{if(view?.isConnected)view.querySelector('[data-cloud-status]').textContent=txt;};
const persist=()=>{if(valid()){try{localStorage.setItem('emp-vida360-v1:'+owner,JSON.stringify(state));}catch(_){}}};
function bind(id,data){epoch++;clearTimeout(timer);owner=id;state=data;config=null;view=null;lastSync=0;busy=false;if(valid())void refresh().then(()=>observe()).catch(()=>{});}
async function refresh(){if(!valid())return;const mark=epoch;const next=await rpc('vida360_config');if(mark!==epoch)return;config=next;return config;}
function observe(){
 if(!valid()||!state||!config?.enabled)return;
 state.cloudMeta??={};const since=config.since_day;const cutoff=new Date(Date.now()-30*86400000).toISOString().slice(0,10);let dirty=false;
 for(const [date,day] of Object.entries(state.days||{})){
  if(date<since||date<cutoff)continue;const a=aggregate(day,date,null);if(!a)continue;
  const signature=JSON.stringify(a),old=state.cloudMeta[date];
  if(old?.signature!==signature){state.cloudMeta[date]={signature,at:new Date().toISOString(),sent:false};dirty=true;}else if(!old.sent)dirty=true;
 }
 if(!dirty)return;persist();clearTimeout(timer);timer=setTimeout(()=>void sync(),Math.max(1500,30000-(Date.now()-lastSync)));
}
async function sync(){
 if(busy||!valid()||!config?.enabled||!navigator.onLine)return;
 const mark=epoch,who=owner;busy=true;lastSync=Date.now();
 try{
  await refresh();if(mark!==epoch||!config?.enabled)return;
  for(const date of Object.keys(state.cloudMeta||{}).sort().slice(-31)){
   if(mark!==epoch||who!==owner||!valid())return;
   const m=state.cloudMeta[date];if(m.sent||date<config.since_day||date<new Date(Date.now()-30*86400000).toISOString().slice(0,10))continue;
   const payload=aggregate(state.days[date],date,m.at);if(!payload)continue;
   const ok=await rpc('vida360_sync_day',payload);
   if(ok!==true)throw Error('Sin confirmación');
   if(mark!==epoch||who!==owner)return;
   if(state.cloudMeta[date]===m)m.sent=true;persist();
  }
  status('Sincronización confirmada. El informe refleja únicamente los datos registrados.');
 }catch(_){if(mark===epoch)status('Sin confirmación del servidor. Los datos siguen en este dispositivo y se reintentarán al conectar.');}
 finally{if(mark===epoch)busy=false;}
}
const el=(tag,txt)=>{const n=document.createElement(tag);if(txt!=null)n.textContent=txt;return n;};
function button(txt,fn){const b=el('button',txt);b.type='button';b.className='v360-action';b.onclick=fn;return b;}
async function render(host){
 if(!valid())return;view=host;host.replaceChildren(el('h3','Compartir mi bienestar'));const msg=el('p','Consultando preferencias…');msg.dataset.cloudStatus='';msg.setAttribute('role','status');host.append(msg);
 const mark=epoch;try{await refresh();if(mark!==epoch||!host.isConnected)return;
 const enabled=!!config?.enabled;msg.textContent=enabled?'Sincronización habilitada. Solo los familiares que autorices pueden ver el resumen.':'Privado en este dispositivo. La sincronización es voluntaria.';
 const detail=el('details');detail.append(el('summary','Privacidad y horarios'));const explain=el('p','Al activar, autorizás guardar en EMP desde hoy tu estado de ánimo, pasos registrados y objetivos, confirmaciones de hidratación y cantidad de juegos. No se envían datos clínicos por notificación. Podés retirar el permiso.');
 const time=el('input');time.type='time';time.min='07:00';time.max='22:00';time.value=config?.report_time||'20:00';const l=el('label','Hora del resumen familiar (Argentina, 07:00 a 22:00)');l.append(time);detail.append(explain,l);
 const toggle=button(enabled?'Guardar horario':'Activar sincronización',async()=>{if(!time.value||time.value<'07:00'||time.value>'22:00'){status('Elegí una hora entre las 07:00 y las 22:00.');return;}if(!enabled&&!confirm('¿Autorizar sincronizar tus registros de bienestar desde hoy? No autoriza a ningún familiar automáticamente.'))return;toggle.disabled=true;try{config=await rpc('vida360_configure',{p_enabled:true,p_report_time:time.value});observe();await sync();await render(host);status('Preferencias guardadas.');}catch(_){status('No se pudo confirmar el cambio.');toggle.disabled=false;}});detail.append(toggle);
 if(enabled)detail.append(button('Desactivar y retirar todos los permisos',async()=>{if(!confirm('¿Desactivar la sincronización y retirar el acceso a todos los familiares?'))return;try{config=await rpc('vida360_configure',{p_enabled:false,p_report_time:time.value||'20:00'});clearTimeout(timer);await render(host);status('Sincronización desactivada y accesos revocados.');}catch(_){status('No se confirmó la revocación. Reintentá con conexión.');}}));
 detail.append(button('Borrar registros de bienestar del servidor',async()=>{if(!confirm('¿Borrar los registros sincronizados y retirar todos los permisos? Los registros locales permanecen en tu dispositivo.'))return;try{if(await rpc('vida360_erase')!==true)throw Error();config=null;clearTimeout(timer);state.cloudMeta={};persist();await render(host);status('Registros del servidor borrados.');}catch(_){status('No se confirmó el borrado. Reintentá.');}}));host.append(detail);
 if(!enabled)return;
 const contacts=await Store.listFamilyContacts();if(mark!==epoch||!host.isConnected)return;const accepted=contacts.filter(x=>x.activo&&x.consentimiento_titular&&x.estado_vinculacion==='ACEPTADA'&&x.family_user_id);
 host.append(el('h3','Familiares autorizados'),el('p','Cada permiso incluye el resumen diario y el historial desde el día de autorización. La medicación solo se muestra en forma agregada si ya autorizaste ese aviso.'));
 if(!accepted.length)host.append(el('p','Todavía no hay familiares vinculados y aceptados.'));
 for(const c of accepted){const row=el('label');const check=el('input');check.type='checkbox';check.checked=config.contacts.some(g=>g.id===c.id);row.append(check,document.createTextNode(' '+c.nombre));check.onchange=async()=>{const want=check.checked;check.disabled=true;try{config=await rpc('vida360_set_contact',{p_contact:c.id,p_enabled:want});check.checked=config.contacts.some(g=>g.id===c.id);status(want?'Permiso confirmado.':'Acceso revocado.');}catch(_){check.checked=!want;status('No se confirmó el cambio.');}finally{check.disabled=false;}};host.append(row);}
 host.append(button('Sincronizar ahora',async()=>{observe();await sync();}));
 }catch(_){if(mark===epoch&&host.isConnected)msg.textContent='No se pudieron consultar las preferencias. No se comparte nada sin autorización confirmada.';}
}
root.Vida360Cloud={bind,observe,render,clear(){epoch++;clearTimeout(timer);owner=null;state=null;config=null;view=null;busy=false;},sync};
root.addEventListener('online',()=>{if(valid())void refresh().then(()=>{observe();return sync();}).catch(()=>{});});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&valid())void refresh().then(()=>{observe();return sync();}).catch(()=>{});});
})(typeof window==='undefined'?globalThis:window);
