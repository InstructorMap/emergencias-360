/* Vida 360 — integración Socio. Datos locales por cuenta; la sincronización de agregados es voluntaria. */
(function(){
'use strict';
const C=window.Vida360Core,G=window.Vida360Games,Store=window.E360Store,root=document.getElementById('vida360');if(!C||!G||!Store||!root)return;
const launch=document.getElementById('vida360Open'),panel=root.querySelector('#vida360Panel'),status=root.querySelector('#vida360Status'),body=root.querySelector('#vida360Body');
let owner=null,state=null,cleanup=null,active=false,refreshing=false,notifyBusy=false,view='menu';
const music=window.Vida360Music?.create({onChange:()=>refreshMusicControls()});
function refreshMusicControls(){
 const status=music?.status()||'off';
 body.querySelectorAll('[data-vida-music]').forEach(b=>{
  b.textContent=status==='off'?'Música: apagada':status==='quiet'?'Música: en pausa para escuchar':(status==='paused'||status==='idle')?'Reanudar música':status==='loading'?'Música: iniciando…':'Música: activada';
  b.disabled=status==='quiet';
  b.setAttribute('aria-pressed',String(status==='playing'||status==='loading'));
 });
}
function musicButton(){
 const b=button('Música de fondo',()=>{
  if(!state||!music||owner!==current())return;
  const status=music.status();
  if(status==='idle'){void music.enter(state.gameMusic!==false);return;}
  if(status==='paused'){void music.resume();return;}
  state.gameMusic=state.gameMusic===false;
  void music.setEnabled(state.gameMusic);save();
 });
 b.dataset.vidaMusic='';return b;
}
function stopMusic(reset=false){music?.leave({reset});}
function interruptMusic(){if(music?.active)music.interrupt();}

const P=()=>window.Capacitor?.Plugins?.Vida360Steps;
const LN=()=>window.Capacitor?.Plugins?.LocalNotifications;
const current=()=>Store.isLoggedIn()&&!Store.getActiveProfile()?.mustChangePassword?Store.getUser()?.id:null;
const storeKey=id=>'emp-vida360-v1:'+id;
const say=t=>status.textContent=t;
function save(immediate=false){if(!owner||owner!==current())return false;try{localStorage.setItem(storeKey(owner),JSON.stringify(state));window.Vida360Cloud?.observe();if(immediate)void window.Vida360Cloud?.sync();return true;}catch(_){say('No se pudo guardar en este dispositivo.');return false;}}
function load(id){try{const raw=JSON.parse(localStorage.getItem(storeKey(id))||'null');if(raw?.preferences&&raw.days)return raw;}catch(_){}return C.blank();}
function el(tag,text,cls){const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;}
function button(text,fn,primary=false){const b=el('button',text,'v360-action'+(primary?' v360-primary':''));b.type='button';b.onclick=fn;return b;}
const assets='assets/vida360/';
const art=(name,cls='v360-art')=>{const img=el('img',null,cls);img.src=assets+name+'.webp';img.alt='';img.width=207;img.height=207;img.decoding='async';return img;};
function card(title,icon){const n=el('section',null,'v360-card');const head=el('div',null,'v360-card-head');if(icon)head.append(art(icon,'v360-card-icon'));head.append(el('h3',title));n.append(head);return n;}
const menuItems=[['water','Hidratación','hidratacion'],['steps','Mis pasos','pasos'],['mood','¿Cómo estoy?','animo'],['games','Mis juegos','memoria'],['med','Medicación','medicacion'],['family','Mi familia','familia'],['settings','Objetivos y horarios','mi-dia']];
function menu(){const d=C.day(state),summary=card('Mi día','mi-dia'),list=el('div',null,'v360-today');const m={muy_bien:'Muy bien',bien:'Bien',regular:'Regular',triste:'Triste',mal:'Mal'};for(const [label,value] of [['Ánimo',m[d.mood]||'Sin respuesta'],['Pasos',d.steps?d.steps.count.toLocaleString('es-AR')+(d.stepGoal?' / '+d.stepGoal.toLocaleString('es-AR'):''):'Sin registro'],['Hidratación',d.waterTimes.length?d.water.length+' / '+d.waterTimes.length:'Sin horarios'],['Juegos',d.games.length+(d.gameGoal?' / '+d.gameGoal:'')]]){const item=el('div');item.append(el('strong',label),el('span',String(value)));list.append(item);}summary.append(list);body.append(summary);const grid=el('div',null,'v360-menu');for(const [id,title,icon] of menuItems){if(window.SocioUI&&['med','family'].includes(id))continue;const b=el('button',null,'v360-menu-item');b.type='button';b.append(art(icon),el('strong',title));b.onclick=()=>navigate(id);grid.append(b);}body.append(grid);if(window.SocioUI)body.append(button('Informe diario para mi familia',()=>navigate('family')));}
function navigate(next){
 const previous=view;view=next;
 if(next==='games'&&active&&state){if(previous!=='games'){void music?.enter(state.gameMusic!==false);}else{void music?.setQuiet(false);}}
 else stopMusic();
 resetGame();dashboard();refreshMusicControls();body.querySelector('button')?.focus({preventScroll:true});root.scrollIntoView({block:'start'});
}

function label(text,input){const n=el('label',text);n.append(input);return n;}
function input(type,value){const n=el('input');n.type=type;n.value=value??'';return n;}
function progress(n,max){const p=el('progress');p.max=max;p.value=Math.min(n,max);p.setAttribute('aria-label',n+' de '+max);return p;}
function gotoAccount(id){if(window.SocioUI&&['account-med','account-family'].includes(id)){window.SocioUI.go(id==='account-med'?'med':'family');return;}document.getElementById('nav-ficha')?.click();const group=document.getElementById(id);if(group){group.open=true;group.scrollIntoView({block:'start'});}}
function resetGame(){if(cleanup){cleanup();cleanup=null;}}
function syncSession(){const id=current();if(id===owner)return;if(owner){stopMusic(true);void cancelNotices().catch(()=>{});void P()?.stop().catch(()=>{});resetGame();panel.hidden=true;active=false;view='menu';body.replaceChildren();document.body.classList.remove('vida360-screen-active');}owner=id;state=id?load(id):null;root.hidden=!id;launch.hidden=!id;if(id){window.Vida360Cloud?.bind(id,state);void stepsSnapshot();}else window.Vida360Cloud?.clear();}
const ids=Array.from({length:9},(_,i)=>-360100-i);
async function cancelNotices(){const ln=LN();if(!ln)return;await ln.cancel({notifications:ids.map(id=>({id}))});}
async function applyNotices(request=false){
  const ln=LN();if(!ln)return 'Avisos en segundo plano disponibles en la APK Android.';
  if(notifyBusy)return 'Hay una actualización de avisos en curso.';
  notifyBusy=true;const who=owner;try{
    await cancelNotices();if(!who||who!==current()||!state?.preferences.notifications)return 'Recordatorios desactivados.';
    let perm=await ln.checkPermissions();if(perm.display!=='granted'&&request)perm=await ln.requestPermissions();
    if(perm.display!=='granted')return 'Permiso de notificaciones no concedido.';
    if(who!==current()||who!==owner)return 'Sesión finalizada.';
    await ln.createChannel({id:'vida360_bienestar',name:'Vida 360 · Bienestar',importance:3,vibration:false,visibility:-1});
    const p=state.preferences,list=p.waterTimes.map((time,i)=>({time,id:ids[i],body:'Si corresponde a tu rutina, hacé una pausa para hidratarte.'}));
    if(p.moodTime)list.push({time:p.moodTime,id:ids[8],body:'¿Cómo te sentís hoy? Podés contárnoslo cuando quieras.'});
    if(!list.length)return 'No hay horarios configurados.';
    if(who!==current()||who!==owner)return 'Sesión finalizada.';
    await ln.schedule({notifications:list.map(x=>{const [hour,minute]=x.time.split(':').map(Number);return {id:x.id,title:'EMP · Vida 360',body:x.body,channelId:'vida360_bienestar',schedule:{on:{hour,minute},repeats:true},autoCancel:true};})});
    if(who!==current()||who!==owner){await cancelNotices();return 'Sesión finalizada.';}
    const pending=await ln.getPending();const verified=list.every(x=>pending.notifications?.some(n=>n.id===x.id));
    return verified?'Recordatorios programados. Android puede retrasarlos según su configuración.':'No se confirmó la programación completa.';
  }catch(_){return 'No se pudieron programar los avisos. Revisá los permisos de Android.';}finally{notifyBusy=false;}
}
async function stopForLogout(){stopMusic(true);await Promise.allSettled([cancelNotices(),P()?.stop()]);}
async function stepsSnapshot(){
  if(refreshing||!owner||!P())return;refreshing=true;const who=owner;
  try{const data=await P().snapshot({owner:who});if(who!==owner||who!==current()||!state)return;
    const d=C.day(state),today=C.key(new Date());let changed=false;
    const readings=Array.isArray(data.history)?[...data.history]:[];
    if(data.hasData&&data.date===today)readings.push({date:data.date,steps:data.steps,observedAt:data.observedAt});
    for(const r of readings){if(!/^\d{4}-\d{2}-\d{2}$/.test(r.date)||r.date>today||!Number.isInteger(r.steps)||r.steps<0||!Number.isFinite(r.observedAt))continue;
      const daily=state.days[r.date]??(state.days[r.date]={mood:null,water:[],games:[],steps:null,stepGoal:null,gameGoal:null,waterTimes:[]});
      if(!daily.steps||daily.steps.observedAt<r.observedAt){daily.steps={count:r.steps,observedAt:r.observedAt,partial:true};changed=true;}
    }if(changed)save();
    const counter=body.querySelector('#vidaStepCount'),desc=body.querySelector('#vidaStepDesc'),meter=body.querySelector('#vidaStepMeter');
    if(counter&&desc){counter.textContent=d.steps?d.steps.count.toLocaleString('es-AR')+' pasos':'Sin datos de pasos';desc.textContent=data.running?'Registro activo desde que se habilitó; los datos del día pueden ser parciales.':'Registro detenido o sensor no disponible; los datos del día pueden ser parciales.';if(meter){meter.replaceChildren();if(d.stepGoal&&d.steps)meter.append(progress(d.steps.count,d.stepGoal));}}
  }catch(_){}finally{refreshing=false;}
}
function dashboard(){
  if(!owner||owner!==current()||!state)return;resetGame();body.replaceChildren();const d=C.day(state),p=state.preferences;save();if(view==='menu'){menu();return;}body.append(button('← Volver a Vida 360',()=>navigate('menu')));
  const mood=card('¿Cómo te sentís hoy?','animo'),moods=[['muy_bien','😊','Muy bien'],['bien','🙂','Bien'],['regular','😐','Regular'],['triste','😔','Triste'],['mal','😟','Mal']],mg=el('div',null,'v360-grid');
  moods.forEach(([id,emoji,name])=>{const b=el('button',null,'v360-tile v360-mood-tile');b.append(art(({muy_bien:'animo-muy-bien',bien:'corazon-positivo',regular:'animo-regular',triste:'animo-triste',mal:'animo-triste'})[id]),el('strong',name));b.type='button';b.setAttribute('aria-pressed',String(d.mood===id));b.onclick=()=>{const now=C.day(state);now.mood=id;if(save(true)){say('Gracias por contarnos cómo te sentís.');mg.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));}};mg.append(b);});mood.append(mg,el('p','Opcional. Se guarda en este dispositivo y solo se sincroniza si lo autorizás. Si necesitás asistencia usá las opciones de atención de EMP.','v360-small'));
  const steps=card('Mis pasos','pasos'),stat=el('p',d.steps?d.steps.count.toLocaleString('es-AR')+' pasos':'Sin datos de pasos','v360-stat');stat.id='vidaStepCount';const desc=el('p',P()?'Activá el registro si querés contar tus pasos.':'El sensor de pasos requiere la APK Android actualizada.','v360-small');desc.id='vidaStepDesc';const meter=el('div');meter.id='vidaStepMeter';if(d.stepGoal&&d.steps)meter.append(progress(d.steps.count,d.stepGoal));steps.append(stat,el('p',d.stepGoal?'Objetivo personal: '+d.stepGoal.toLocaleString('es-AR')+' pasos':'Sin objetivo configurado'),meter,desc);
  if(P()){steps.append(button('Activar contador',async()=>{try{await P().start({owner});say('Contador solicitado. Esperá la primera lectura del sensor.');await stepsSnapshot();}catch(e){say(e.message||'No se pudo activar el contador.');}},true),button('Detener contador',async()=>{try{await P().stop();say('Contador detenido.');await stepsSnapshot();}catch(_){say('No se pudo detener.');}}));}
  const water=card('Mis pausas de hidratación','hidratacion');water.append(el('p',d.waterTimes.length?d.water.length+' de '+d.waterTimes.length+' recordatorios confirmados':'Sin horarios configurados.'));if(d.waterTimes.length){water.append(progress(d.water.length,d.waterTimes.length));d.waterTimes.forEach(time=>{const b=button(time+(d.water.includes(time)?' · Confirmado':' · Confirmar'),()=>{const today=C.day(state);if(C.recordWater(today,time)&&save(true)){dashboard();say('Pausa registrada.');}});b.disabled=d.water.includes(time);water.append(b);});}water.append(el('p','Seguí tus indicaciones personales de hidratación. Las pausas no equivalen a un volumen de líquido.','v360-small'));
  const med=card('Mi medicación','medicacion');let doses=[];try{doses=Store.getDosesForDay(new Date().toISOString())||[];}catch(_){}med.append(el('p',doses.length?doses.filter(x=>x.status==='tomada').length+' de '+doses.length+' dosis confirmadas hoy':'No hay dosis registradas para hoy.'),button('Abrir mi medicación',()=>gotoAccount('account-med')));
  const games=card('Mis juegos','memoria');if(view==='games'&&music)games.append(musicButton());games.append(el('p',d.games.length+' actividades diferentes completadas hoy'+(d.gameGoal?' · Objetivo: '+d.gameGoal:'')));if(d.gameGoal)games.append(progress(d.games.length,d.gameGoal));if(d.games.length)games.append(el('p','🏅 Mente activa · ¡Gracias por dedicarte un momento!'));
  const grid=el('div',null,'v360-grid');for(const [id,name,cover] of [...G.titles].sort((a,b)=>Number(!['sudoku','words','blocks','solitaire','domino','memory','puzzle','mahjong'].includes(a[0]))-Number(!['sudoku','words','blocks','solitaire','domino','memory','puzzle','mahjong'].includes(b[0])))){const b=el('button',null,'v360-tile v360-game-tile');b.type='button';b.append(art(cover),el('strong',name));const previous=state.gameSessions?.[id];if(previous?.v===2&&!previous.finished)b.append(el('small','Continuar partida','v360-resume'));b.onclick=()=>openGame(id);grid.append(b);}games.append(grid);
  const family=card('Mi familia','familia');family.append(el('p','Si querés compañía, llamá a una persona de confianza. No se envía una alerta automática.'),button('Llamar a un familiar',async()=>{const who=owner;try{const contacts=await Store.listFamilyContacts();if(who!==owner||who!==current())return;const list=contacts.filter(x=>x.activo&&x.consentimiento_titular&&x.estado_vinculacion==='ACEPTADA');const choices=family.querySelector('.v360-contacts')||el('div',null,'v360-contacts');choices.replaceChildren();if(!list.length)choices.append(el('p','Todavía no hay contactos vinculados.'));for(const row of list){const phone=String(row.telefono||'').replace(/[^\d+]/g,'');if(!/^\+?\d{6,15}$/.test(phone))continue;const a=el('a','Llamar a '+row.nombre,'v360-action');a.href='tel:'+phone;choices.append(a);}family.append(choices);}catch(_){say('No se pudieron consultar los contactos. Revisá la conexión.');}}),button('Administrar mi red familiar',()=>gotoAccount('account-family')));
  const settings=card('Mis preferencias','mi-dia');const details=el('details');details.append(el('summary','Configurar objetivos y horarios'));
  const form=el('form'),step=input('number',p.stepGoal),game=input('number',p.gameGoal),times=input('text',p.waterTimes.join(', ')),moodTime=input('time',p.moodTime),notifications=input('checkbox','');notifications.checked=p.notifications;step.min=1;step.max=100000;game.min=1;game.max=8;times.placeholder='Ej. 10:00, 16:00';times.maxLength=70;times.setAttribute('autocomplete','off');
  form.append(label('Objetivo personal de pasos (opcional)',step),label('Juegos distintos por día (opcional, 1–8)',game),label('Horarios de hidratación (HH:MM separados por comas, hasta 8)',times),label('Hora del aviso de bienestar (opcional)',moodTime),label('Activar avisos suaves en estos horarios',notifications),el('p','Elegí solo los horarios y metas que te resulten adecuados; dejá en blanco para no fijar objetivos.','v360-small'));
  const submit=el('button','Guardar preferencias','v360-action v360-primary');submit.type='submit';form.append(submit);form.onsubmit=async e=>{e.preventDefault();const entered=times.value.trim().split(/[\s,;]+/).filter(Boolean),valid=C.times(times.value);if(entered.some(x=>!/^([01]\d|2[0-3]):[0-5]\d$/.test(x))||new Set(entered).size>8){say('Revisá los horarios. Usá HH:MM, hasta ocho distintos.');return;}const who=owner;C.updateGoals(state,{stepGoal:C.goal(step.value,100000),gameGoal:C.goal(game.value,8),waterTimes:valid,moodTime:moodTime.value,notifications:notifications.checked});if(!save())return;submit.disabled=true;const message=await applyNotices(true);if(who!==owner||who!==current())return;dashboard();say(message);};
  details.append(form);settings.append(details,button('Borrar mis datos de bienestar de este dispositivo',async()=>{if(!confirm('¿Borrar los registros y preferencias de Vida 360? No modifica la medicación ni el historial de emergencias.'))return;try{await P()?.stop();await P()?.clear({owner});await cancelNotices();localStorage.removeItem(storeKey(owner));state=C.blank();window.Vida360Cloud?.bind(owner,state);dashboard();say('Datos locales de Vida 360 eliminados.');}catch(_){say('No se pudo completar el borrado.');}}));
  const cloud=card('Compartir mi bienestar','privacidad');const credits=el('details');credits.append(el('summary','Créditos de los juegos'),el('p','Motores y componentes de Sudoku.js, Wordfind, Mimstris, Headbreaker, Konva, webguy83/solitaire, ppyne/dominoes, Mah y Vanilla JS Memory Game. Sus licencias se incluyen en la aplicación. Diseño y sonidos propios de EMP Vida 360.','v360-small'));games.append(credits);
  const sections={mood,steps,water,med,games,settings};if(view==='family'){body.append(family,cloud);void window.Vida360Cloud?.render(cloud);}else if(sections[view])body.append(sections[view]);if(view==='steps')void stepsSnapshot();refreshMusicControls();
}
function openGame(id){
  if(!owner||!state||owner!==current())return;resetGame();body.replaceChildren();view='games';if(!music?.active)void music?.enter(state.gameMusic!==false);void music?.setQuiet(id==='sequence');const who=owner;const exit=button('Volver a mis juegos',()=>navigate('games'));body.append(exit);
  const section=card('Entretenimiento'),level=el('select');const principal=['sudoku','words','blocks','solitaire','domino','memory','puzzle','mahjong'].includes(id);for(const [value,txt] of (principal?[[1,'Tranquilo'],[2,'Intermedio'],[3,'Desafío']]:[[1,'Tranquilo'],[2,'Un poco más de desafío']])){const o=el('option',txt);o.value=value;level.append(o);}const previous=state.gameSessions?.[id];level.value=String(previous?.level||1);
  const gameHost=el('div',null,'v360-game-host');section.classList.add('v360-playing');const audioBtn=button(state.gameSound===false?'Sonido: apagado':'Sonido: activado',()=>{state.gameSound=state.gameSound===false;audioBtn.textContent=state.gameSound?'Sonido: activado':'Sonido: apagado';audioBtn.setAttribute('aria-pressed',String(state.gameSound));if(!state.gameSound)gameHost.dispatchEvent(new Event('vida360-mute'));save();});audioBtn.setAttribute('aria-pressed',String(state.gameSound!==false));const controls=el('div',null,'v360-play-settings');controls.append(label('Dificultad',level),audioBtn);if(music)controls.append(musicButton());section.append(controls,gameHost);
  const start=(fresh=false)=>{resetGame();try{
    state.gameSessions??={};if(fresh)delete state.gameSessions[id];const chosen=Number(level.value);const prev=state.gameSessions[id];if(prev&&!G.validate(id,prev.state)){state.legacyGameSessions??={};state.legacyGameSessions[id]=prev;delete state.gameSessions[id];say('Este juego se renovó; se inicia una partida con el nuevo tablero.');}
    cleanup=G.mount(gameHost,id,gameId=>{if(who===owner&&who===current()&&state){C.recordGame(C.day(state),gameId);save(true);}},chosen,{session:state.gameSessions[id],soundEnabled:()=>state?.gameSound!==false,onSave:session=>{if(who!==owner||who!==current()||!state)return;state.gameSessions??={};state.gameSessions[id]=session;save();}});
  }catch(_){gameHost.replaceChildren(el('p','No se pudo abrir la partida. Probá Nueva partida.'));}};
  level.onchange=()=>{if(state.gameSessions?.[id]&&!state.gameSessions[id].finished&&!confirm('¿Cambiar la dificultad? Se iniciará una nueva partida.')){level.value=String(state.gameSessions?.[id]?.level||1);return;}start(true);};
  section.append(button('Nueva partida',()=>{if(confirm('¿Empezar una partida nueva de este juego?'))start(true);}));body.append(section);start();refreshMusicControls();exit.focus();
}
function openScreen(){syncSession();if(!owner||active)return;active=true;view='menu';panel.hidden=false;document.body.classList.add('vida360-screen-active');dashboard();root.scrollIntoView({block:'start'});}
function leaveScreen(){stopMusic();if(!active)return;resetGame();active=false;view='menu';panel.hidden=true;body.replaceChildren();document.body.classList.remove('vida360-screen-active');}
launch.onclick=()=>{syncSession();if(owner)document.getElementById('nav-vida360')?.click();};
root.querySelector('#vida360Access').onclick=()=>{interruptMusic();document.getElementById('empAccessibilityToggle')?.click();};

root.querySelector('#vida360Read').onclick=async()=>{interruptMusic();const native=window.Capacitor?.Plugins?.SocioAccessibility;try{if(!native)throw Error();const d=C.day(state);await native.speak({text:'Vida tres sesenta. '+(d.steps?d.steps.count+' pasos registrados. ':'Sin datos de pasos. ')+d.water.length+' pausas de hidratación confirmadas. '+d.games.length+' juegos completados hoy. Podés elegir cómo te sentís, jugar o configurar tus objetivos.'});}catch(_){say('Lectura disponible si el motor de voz de Android está instalado.');}};
window.Vida360={openSection(next){if(active&&owner===current()&&menuItems.some(x=>x[0]===next))navigate(next);},refreshSession:syncSession,stopForLogout,beforeLogout:async()=>{stopMusic(true);if(state&&owner===current()){state.preferences.notifications=false;save();}await stopForLogout();resetGame();active=false;panel.hidden=true;body.replaceChildren();window.Vida360Cloud?.clear();owner=null;state=null;root.hidden=true;launch.hidden=true;document.body.classList.remove('vida360-screen-active');}};
document.addEventListener('visibilitychange',()=>{if(document.hidden){interruptMusic();return;}syncSession();if(active&&!cleanup)dashboard();refreshMusicControls();});
window.addEventListener('blur',interruptMusic);
window.addEventListener('pagehide',()=>stopMusic());
// A programmatic tab change, alert, or assistance action must override entertainment.
const vidaTab=document.getElementById('tab-vida360');
if(vidaTab&&typeof MutationObserver!=='undefined')new MutationObserver(()=>{if(vidaTab.hidden)leaveScreen();}).observe(vidaTab,{attributes:true,attributeFilter:['hidden']});
document.addEventListener('pointerdown',e=>{if(e.target.closest?.('#btnSOS,#btnSOSInicio,#nav-sos,#empAccessibilityToggle'))interruptMusic();},true);
const listenNative=(plugin,event,fn)=>{try{const cap=window.Capacitor;if(!cap?.isPluginAvailable?.(plugin))return;const promise=cap.Plugins[plugin]?.addListener(event,fn);Promise.resolve(promise).catch(()=>{});}catch(_){}};
listenNative('LocalNotifications','localNotificationReceived',interruptMusic);
listenNative('PushNotifications','pushNotificationReceived',interruptMusic);
listenNative('App','appStateChange',event=>{if(event?.isActive===false)interruptMusic();});

document.addEventListener('click',e=>{const target=e.target.closest('#appNormal .bottom-nav .nav-btn')?.dataset.target;if(target==='vida360')openScreen();else if(target)leaveScreen();});
setInterval(()=>{syncSession();if(owner&&!document.hidden)void stepsSnapshot();},15000);
syncSession();
})();

