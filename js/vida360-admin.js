(function(){
'use strict';
const box=document.getElementById('vidaAdmin');if(!box)return;
const status=box.querySelector('[role=status]'),refresh=box.querySelector('#vidaAdminRefresh'),toggle=box.querySelector('#vidaAdminToggle'),summary=box.querySelector('#vidaAdminSummary');let enabled=null,busy=false;
async function load(change=null){
 const store=window.E360Store;if(busy||!store?.isLoggedIn()||!store.isAdmin()){summary.textContent='';toggle.disabled=true;return;}
 busy=true;toggle.disabled=refresh.disabled=true;const who=store.getUser()?.id;
 try{const {data,error}=await store._getState().supabase.rpc('vida360_admin_status',{p_delivery:change});if(error)throw error;if(!store.isAdmin()||store.getUser()?.id!==who)return;
 enabled=data.delivery_enabled;summary.textContent='Socios con sincronización autorizada: '+data.opted_in+' · Registros de hoy: '+data.records_today+' · Resúmenes enviados o parciales: '+data.digest_sent_today+' · Pendientes: '+data.digest_pending_today+' · Fallos o sin dispositivo: '+data.digest_failed_today;
 toggle.textContent=enabled?'Pausar envío de resúmenes':'Reanudar envío de resúmenes';status.textContent=enabled?'Envío de Vida 360 habilitado.':'Envío de Vida 360 pausado.';toggle.disabled=false;
 }catch(_){summary.textContent='';status.textContent='No se pudo confirmar el estado del módulo.';}finally{busy=false;refresh.disabled=false;}
}
refresh.onclick=()=>load();toggle.onclick=()=>{if(enabled===null)return;if(confirm(enabled?'¿Pausar solo los resúmenes Vida 360? No altera SOS ni medicación.':'¿Reanudar los resúmenes diarios de Vida 360?'))void load(!enabled);};
})();
