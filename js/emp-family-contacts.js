/* EMP Cuidado Familiar 360 — Bloque 1: contactos del titular, sin envío de alertas */
(function(){
'use strict';
const root=document.getElementById('empFamilyContacts');if(!root)return;
const store=()=>window.E360Store;
function el(tag,text){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;}
function make(tag,props){const e=el(tag);Object.assign(e,props);return e;}
root.innerHTML='<div class="emp-family-title"><img src="assets/vida360/familia.webp" alt="" loading="lazy"><div><h2>Mi familia</h2><p>Elegí quiénes podrán recibir avisos de EMP. Los avisos se habilitan cuando el familiar acepta la vinculación.</p></div></div><details id="familyNew"><summary>Agregar familiar</summary><form id="empFamilyForm"><label>Nombre del familiar<input name="nombre" required minlength="2" maxlength="120" autocomplete="name"></label><label>Vínculo<select name="relacion"><option>Familiar</option><option>Hijo/a</option><option>Pareja</option><option>Hermano/a</option><option>Cuidador/a</option><option>Persona de confianza</option></select></label><label>Teléfono<input name="telefono" type="tel" required minlength="6" maxlength="35" autocomplete="tel"></label><label>Correo electrónico (opcional)<input name="email" type="email" maxlength="180" autocomplete="email"></label><label>Tipo de contacto<select name="nivel"><option value="emergencia">Contacto de emergencia</option><option value="cuidador">Cuidador autorizado</option><option value="seguimiento">Familiar de seguimiento</option></select></label><fieldset><legend>Qué avisos autorizás</legend><label><input type="checkbox" name="aviso_sos" checked> Emergencias SOS</label><label><input type="checkbox" name="aviso_asistencia"> Consultas, visitas y traslados</label><label><input type="checkbox" name="aviso_medicacion"> Tomas de medicación sin confirmar</label><label><input type="checkbox" name="aviso_tecnico_wifi"> Desconexión y restablecimiento del pulsador WiFi</label></fieldset><label><input type="checkbox" name="puede_solicitar_asistencia"> Autorizo a este familiar a solicitar consultas, visitas domiciliarias y traslados en mi nombre.</label><label class="emp-family-consent"><input type="checkbox" name="consentimiento_titular" required> Autorizo a EMP a registrar este contacto y compartir únicamente los avisos y habilitar los permisos seleccionados cuando el familiar acepte su vinculación. Puedo revocar el permiso.</label><button type="submit">Guardar contacto</button></form></details><p id="empFamilyMessage" role="status" aria-live="polite"></p><h3>Contactos registrados</h3><div id="empFamilyList"></div><button id="empFamilyReload" type="button">Actualizar contactos</button>';
const form=document.getElementById('empFamilyForm'),list=document.getElementById('empFamilyList'),msg=document.getElementById('empFamilyMessage');
async function refresh(){
 try{
  const owner=store()?.getUser()?.id;if(!owner)return;
  const rows=(await store().listFamilyContacts()).filter(x=>x.owner_user_id===owner);
  if(store().getUser()?.id!==owner)return;
  list.replaceChildren();
  if(!rows.length){list.appendChild(el('p','Todavía no agregaste contactos.'));return;}
  for(const r of rows){
   const card=make('article',{className:'emp-family-contact'});
   card.appendChild(el('strong',r.nombre));
   card.appendChild(el('p',r.relacion+' · '+r.telefono+(r.email?' · '+r.email:'')));
   card.appendChild(el('p',r.activo?(r.estado_vinculacion==='ACEPTADA'?'Vinculación aceptada':'Pendiente de aceptación del familiar'):'Acceso revocado'));
   const number=String(r.telefono||'').replace(/[^0-9+]/g,'');
   if(r.activo&&r.consentimiento_titular&&r.estado_vinculacion==='ACEPTADA'&&/^\+?\d{6,15}$/.test(number))
     card.append(make('a',{href:'tel:'+number,textContent:'Llamar a '+r.nombre,className:'simple-secondary'}));
   const scopes=[r.aviso_sos?'SOS':null,r.aviso_asistencia?'Asistencia':null,r.aviso_medicacion?'Medicación':null,r.aviso_tecnico_wifi?'Conectividad WiFi':null].filter(Boolean);
   card.appendChild(el('small','Permisos solicitados: '+(scopes.join(', ')||'Ninguno')));
   if(r.activo){const label=el('label');const check=make('input',{type:'checkbox',checked:!!r.puede_solicitar_asistencia});label.append(check,document.createTextNode(' Permitir solicitudes de asistencia en mi nombre'));check.onchange=async()=>{const enabled=check.checked;check.disabled=true;try{await store().setFamilyRequestPermission(r.id,enabled);msg.textContent='Permiso de asistencia actualizado.';await refresh();}catch(e){check.checked=!enabled;msg.textContent='No se pudo actualizar el permiso.';check.disabled=false;}};card.append(label);}if(r.activo){const label=el('label');const check=make('input',{type:'checkbox',checked:!!r.aviso_tecnico_wifi});label.append(check,document.createTextNode(' Avisos técnicos del pulsador WiFi'));check.onchange=async()=>{check.disabled=true;try{await store().setFamilyWifiPreference(r.id,check.checked);msg.textContent='Preferencia actualizada.';await refresh();}catch(e){check.checked=!check.checked;msg.textContent='No se pudo guardar la preferencia.';check.disabled=false;}};card.append(label);}if(r.activo){const b=el('button','Revocar autorización');b.type='button';b.onclick=async()=>{if(!confirm('¿Revocar este contacto?'))return;b.disabled=true;try{await store().revokeFamilyContact(r.id);msg.textContent='Autorización revocada.';await refresh();}catch(e){msg.textContent='Error: '+e.message;b.disabled=false;}};card.appendChild(b);}
   list.appendChild(card);
  }
 }catch(e){list.replaceChildren(el('p','Para administrar tu red familiar, iniciá sesión como socio. '+(e.message||'')));}
}
form.addEventListener('submit',async e=>{
 e.preventDefault();const b=form.querySelector('[type=submit]');b.disabled=true;msg.textContent='Guardando…';
 try{
  const d=new FormData(form);
  const fields={nombre:String(d.get('nombre')).trim(),relacion:String(d.get('relacion')),telefono:String(d.get('telefono')).trim(),email:String(d.get('email')||'').trim()||null,nivel:String(d.get('nivel')),aviso_sos:d.has('aviso_sos'),aviso_asistencia:d.has('aviso_asistencia'),aviso_medicacion:d.has('aviso_medicacion'),aviso_tecnico_wifi:d.has('aviso_tecnico_wifi'),puede_solicitar_asistencia:d.has('puede_solicitar_asistencia'),consentimiento_titular:d.has('consentimiento_titular')};
  if(!fields.consentimiento_titular)throw Error('Es necesaria tu autorización.');
  await store().addFamilyContact(fields);
  msg.textContent='Contacto registrado. La vinculación sigue pendiente: no se enviarán alertas hasta que el familiar acepte.';
  form.reset();document.getElementById('familyNew').open=false;await refresh();
 }catch(err){msg.textContent='No se pudo guardar: '+(err.message||err);}
 finally{b.disabled=false;}
});
document.getElementById('empFamilyReload').onclick=refresh;
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
setTimeout(refresh,900);
})();