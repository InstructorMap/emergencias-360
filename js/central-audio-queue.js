(function(){
'use strict';
const Store=window.E360Store;
let owner=null;let alarmEnabled=false,lastAlarm=0;const awaiting=new Set();
let rows=[],busy=false,playing=null,generation=0,heard=new Set(),urgent=new Set();
function mount(){
 const host=document.getElementById('empAudioQueue');if(!host)return;
 const list=host.querySelector('.audio-rows'),status=host.querySelector('output'),player=host.querySelector('audio'),next=host.querySelector('.audio-next');
 function persist(){if(!owner)return;try{localStorage.setItem('emp-audio-heard:'+owner,JSON.stringify([...heard].slice(-2000)));}catch(e){status.textContent='No se pudo guardar el estado de escucha local';}}
 const dock=document.createElement('section');dock.id='empGlobalAudioPending';dock.setAttribute('aria-label','Comunicaciones pendientes de escucha');document.body.append(dock);
 const key=m=>String(m.id||m.storage_path);
 function drawDock(){const pending=sorted().filter(m=>!heard.has(key(m)));dock.hidden=!pending.length;dock.replaceChildren();if(!pending.length)return;const h=document.createElement('strong');h.textContent=pending.length+' comunicaciones pendientes';dock.append(h);const alarm=document.createElement('button');alarm.textContent=alarmEnabled?'Silenciar recordatorio':'Activar recordatorio sonoro';alarm.onclick=()=>{alarmEnabled=!alarmEnabled;if(alarmEnabled)beep();drawDock();};dock.append(alarm);for(const m of pending){const b=document.createElement('button');b.type='button';b.className='emp-pending-audio';b.dataset.priority=m.priority||'';b.textContent=(playing===key(m)?'Reproduciendo · ':'Escuchar · ')+(m.unit||'Móvil sin identificar')+' · '+new Date(m.created_at).toLocaleTimeString('es-AR');b.title='Incidente '+m.incident_id;const seconds=Math.max(0,Math.floor((Date.now()-Date.parse(m.created_at))/1000));b.textContent+=' · Espera '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');if(awaiting.has(key(m)))b.textContent+=' · Confirmación pendiente';b.onclick=()=>listen(m);dock.append(b);}const note=document.createElement('small');note.textContent=status.textContent;dock.append(note);}
 let ctx;function beep(){try{ctx=ctx||new AudioContext();ctx.resume().then(()=>{const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=660;g.gain.value=.045;o.connect(g);g.connect(ctx.destination);o.start();o.stop(ctx.currentTime+.18);}).catch(()=>{});}catch(_){} }
 const rank=m=>urgent.has(key(m))?0:m.priority==='ROJO'?1:2;
 const sorted=()=>rows.slice().sort((a,b)=>Number(heard.has(key(a)))-Number(heard.has(key(b)))||rank(a)-rank(b)||Date.parse(a.created_at)-Date.parse(b.created_at));
 function draw(){
 const ordered=sorted(),sig=JSON.stringify([ordered.map(m=>[key(m),rank(m),heard.has(key(m)),m.unit,m.uploaded_by]),playing]);
 drawDock();if(list.dataset.sig===sig)return;list.dataset.sig=sig;list.replaceChildren();
 host.querySelector('.audio-count').textContent=rows.filter(m=>!heard.has(key(m))).length+' pendientes de escucha';
 ordered.forEach(m=>{
 const row=document.createElement('div'),label=document.createElement('span'),play=document.createElement('button'),priority=document.createElement('button');
 label.textContent=(heard.has(key(m))?'Escuchado':'Pendiente')+' · '+m.incident_id+' · Móvil asignado: '+(m.unit||'Sin dato')+' · Autor registrado: '+(m.uploaded_by||'Sin dato')+' · '+new Date(m.created_at).toLocaleTimeString('es-AR');
 play.type=priority.type='button';play.textContent=playing===key(m)?'Reproduciendo':'Escuchar';play.onclick=()=>listen(m);
 priority.textContent=urgent.has(key(m))?'Quitar prioridad':'Priorizar';priority.onclick=()=>{urgent.has(key(m))?urgent.delete(key(m)):urgent.add(key(m));draw();};
 row.append(label,play,priority);list.append(row);
 });
 }
 async function listen(m){
 if(window.E360PTT?.isReady()||window.E360GroupRadioBusy||window.E360IndividualRadioConnecting){status.textContent='Desconectá PTT antes de reproducir grabaciones.';drawDock();return;}
 const token=++generation;player.pause();playing=null;
 try{const sb=Store._getState().supabase;const {data,error}=await sb.storage.from('incident-media').createSignedUrl(m.storage_path,300);if(error||!data?.signedUrl)throw Error('Audio no disponible');
 if(token!==generation)return;if(window.E360PTT?.isReady()||window.E360GroupRadioBusy||window.E360IndividualRadioConnecting)throw Error('PTT activo');
 player.src=data.signedUrl;playing=key(m);await player.play();status.textContent='Reproduciendo '+m.incident_id;draw();
 }catch(e){if(token===generation){playing=null;status.textContent=e.message;draw();}}
 }
 async function confirm(){const sb=Store._getState().supabase;const user=owner;if(!user)return;for(const id of [...awaiting]){const {error}=await sb.from('central_audio_receipts').upsert({media_id:id,operator_id:user},{onConflict:'media_id,operator_id',ignoreDuplicates:true});if(owner!==user)return;if(!error){heard.add(id);awaiting.delete(id);}else status.textContent='Confirmación de escucha pendiente de servidor';}draw();}
 player.addEventListener('ended',()=>{if(playing)awaiting.add(playing);playing=null;draw();confirm().catch(()=>{});});
 player.addEventListener('error',()=>{playing=null;status.textContent='Error de reproducción';draw();});
 next.onclick=()=>{const m=sorted().find(m=>!heard.has(key(m)));if(m)listen(m);};
 window.E360PauseAudioQueue=()=>{generation++;player.pause();player.removeAttribute('src');player.load();playing=null;draw();};
 async function refresh(){
 if(busy)return;const sb=Store._getState().supabase;if(!sb)return;
 const {data:auth}=await sb.auth.getSession();const id=auth?.session?.user?.id;if(!id)return;
 if(owner!==id){window.E360PauseAudioQueue();owner=id;heard=new Set();urgent=new Set();awaiting.clear();rows=[];draw(); }
 const incidents=Store.getIncidents('ALL');if(!incidents.length){rows=[];draw();return;}
 busy=true;try{const ids=incidents.map(i=>i.id),map=new Map(incidents.map(i=>[String(i.id),i]));const {data,error}=await sb.from('incident_media').select('*').eq('type','audio').in('incident_id',ids).order('created_at',{ascending:false}).limit(1000);if(error)throw error;
 const {data:receipts,error:re}=await sb.from('central_audio_receipts').select('media_id').eq('operator_id',id);if(re)throw re;if(owner!==id)return;heard=new Set((receipts||[]).map(x=>String(x.media_id)));
 rows=(data||[]).map(m=>({...m,unit:map.get(String(m.incident_id))?.assignedUnitId,priority:map.get(String(m.incident_id))?.priority}));draw();
 }catch(e){status.textContent='No se pudo actualizar la bandeja: '+e.message;}finally{busy=false;}
 }
 refresh();setInterval(()=>{refresh();if(awaiting.size)confirm().catch(()=>{});},5000);setInterval(()=>{drawDock();if(alarmEnabled&&rows.some(m=>!heard.has(key(m))&&!awaiting.has(key(m)))&&!playing&&!window.E360PTT?.isReady()&&!window.E360GroupRadioBusy&&Date.now()-lastAlarm>30000){lastAlarm=Date.now();beep();}},1000);
}
document.addEventListener('DOMContentLoaded',mount);
})();