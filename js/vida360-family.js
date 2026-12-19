/* Red Familiar Vida 360. No persistent cache: each display requires server authorization. */
(function(root){
'use strict';
const labels={muy_bien:'😊 Muy bien',bien:'🙂 Bien',regular:'😐 Regular',triste:'😔 Triste',mal:'😟 Mal'};
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
const art=name=>{const img=el('img',null,'vida-family-icon');img.src='assets/vida360/'+name+'.webp';img.alt='';img.width=42;img.height=42;return img;};
const present=x=>x!==null&&x!==undefined;
let serial=0,session=null,client=null,rows=[],selected='';
const $=id=>document.getElementById(id);
function clear(){serial++;session=null;client=null;rows=[];selected='';$('vidaFamilyResults')?.replaceChildren();$('vidaFamilyPerson')?.replaceChildren();if($('vidaFamilyFilters'))$('vidaFamilyFilters').hidden=true;if($('vidaFamilyStatus'))$('vidaFamilyStatus').textContent='';}
function metric(name,value,goal,partial=false){
 const div=el('div',null,'vida-family-metric');const header=el('div',null,'vida-family-metric-head');header.append(art(name==='Pasos'?'pasos':name.startsWith('Hidratación')?'hidratacion':name==='Juegos'?'memoria':'medicacion'),el('strong',name));div.append(header);
 if(!present(value)){div.append(el('p','Sin datos registrados'));return div;}
 div.append(el('p',(name==='Juegos'&&value>=8?'8 o más':String(value))+(present(goal)?' / '+goal:'')+(name==='Pasos'?' pasos':'')));
 if(present(goal)&&goal>0){const p=el('progress');p.max=goal;p.value=Math.min(value,goal);p.setAttribute('aria-label',name+': '+value+' de '+goal);div.append(p,el('small',value>=goal?'Objetivo alcanzado':partial?'Registro parcial; objetivo no confirmado':'Por debajo del objetivo registrado'));}
 else div.append(el('small','Sin objetivo configurado'));
 return div;
}
function render(){
 const host=$('vidaFamilyResults'),person=$('vidaFamilyPerson');if(!host||!person)return;
 host.replaceChildren();const groups=new Map();for(const r of rows){if(!groups.has(r.contact_id))groups.set(r.contact_id,[]);groups.get(r.contact_id).push(r);}
 person.replaceChildren();if(!groups.size){const empty=el('div',null,'vida-family-empty');empty.append(art('privacidad'),el('h3','Esperando autorización'),el('p','Vincular a un socio no habilita automáticamente el acceso a su bienestar.'),el('p','Pedile que abra Vida 360 → Mi familia → Compartir mi bienestar → Privacidad y horarios. Puede activar la sincronización y elegir a qué familiares autoriza.'));host.append(empty);$('vidaFamilyFilters').hidden=true;return;}
 $('vidaFamilyFilters').hidden=false;if(!groups.has(selected))selected=groups.keys().next().value;
 for(const [id,list] of groups){const o=el('option',list[0].nombre);o.value=id;person.append(o);}person.value=selected;
 const group=groups.get(selected).sort((a,b)=>String(b.day).localeCompare(String(a.day)));const today=group[0];
 const latest=el('section',null,'vida-family-day');latest.append(el('h3','Resumen · '+today.day),el('p',labels[today.mood]||'Estado de ánimo: sin respuesta','vida-family-mood'));
 latest.append(el('p',today.synced_at?'Última sincronización: '+new Date(today.synced_at).toLocaleString('es-AR',{timeZone:'America/Argentina/Buenos_Aires'}):'Todavía no hay registros de bienestar sincronizados para este día.'));
 const grid=el('div',null,'vida-family-grid');grid.append(metric('Pasos',today.steps,today.step_goal,true),metric('Hidratación: confirmaciones',today.water_done,today.water_goal),metric('Juegos',today.games_done,today.game_goal));if(present(today.med_goal))grid.append(metric('Medicación: confirmaciones',today.med_done,today.med_goal));latest.append(grid,el('p','Los pasos pueden estar incompletos. La falta de registro no indica incumplimiento ni emergencia. El resumen no es un diagnóstico.','muted'));host.append(latest);
 const history=el('section',null,'vida-family-day');history.append(el('h3','Historial de bienestar'));
 const count=group.filter(r=>present(r.steps)).length;
 const mean=count?Math.round(group.reduce((a,r)=>a+(r.steps??0),0)/count):null;
 history.append(el('p',count?'Promedio de pasos registrados: '+mean.toLocaleString('es-AR')+' (sobre '+count+' días con datos, posiblemente parciales).':'No hay suficientes registros de pasos.'));
 const list=el('div',null,'vida-family-history');for(const r of group){const day=el('article',null,'vida-family-history-row');day.append(el('strong',r.day),el('span',labels[r.mood]||'Sin respuesta'),el('span',present(r.steps)?r.steps.toLocaleString('es-AR')+' pasos':'Sin datos de pasos'),el('span',present(r.water_goal)?r.water_done+'/'+r.water_goal+' pausas confirmadas':'Sin meta de hidratación'),el('span',present(r.games_done)?(r.games_done>=8?'8 o más':r.games_done)+' juegos':'Sin registro de juegos'));list.append(day);}history.append(list);host.append(history);
}
async function refresh(sb,userId){
 if(!$('vidaFamilyResults'))return;
 if(session!==userId){clear();session=userId;client=sb;}
 if(!userId)return;client=sb;const ticket=++serial;$('vidaFamilyResults').replaceChildren();$('vidaFamilyFilters').hidden=true;$('vidaFamilyStatus').textContent='Actualizando permisos y registros…';
 try{
  const {data,error}=await sb.rpc('vida360_family_reports',{p_days:Number($('vidaFamilyDays').value)||7});if(error)throw error;
  const {data:{user}}=await sb.auth.getUser();
  if(ticket!==serial||!user||user.id!==userId||session!==userId)return;
  rows=Array.isArray(data)?data:[];render();$('vidaFamilyStatus').textContent='Consulta actualizada. Los registros dependen de la última sincronización del socio.';
 }catch(_){if(ticket===serial){rows=[];$('vidaFamilyResults').replaceChildren();$('vidaFamilyStatus').textContent='No se pudo confirmar el acceso o la conexión. No se muestran datos anteriores.';}}
}
$('vidaFamilyPerson')?.addEventListener('change',e=>{selected=e.target.value;render();});
$('vidaFamilyDays')?.addEventListener('change',()=>{if(client&&session)void refresh(client,session);});
$('vidaFamilyRefresh')?.addEventListener('click',()=>{if(client&&session)void refresh(client,session);});
root.addEventListener('offline',()=>{serial++;rows=[];$('vidaFamilyResults')?.replaceChildren();if($('vidaFamilyFilters'))$('vidaFamilyFilters').hidden=true;if($('vidaFamilyStatus'))$('vidaFamilyStatus').textContent='Sin conexión. No se pueden comprobar los permisos.';});
root.Vida360Family={refresh,clear};
})(window);
