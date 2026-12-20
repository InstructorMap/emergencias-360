/* Compañía 360: local, deterministic navigation and conservative safety boundaries. */
(function(root){
'use strict';
const normalize=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9\s]/g,' ').replace(/\s+/g,' ').trim();
const emergency=/\b(sos|emergencia|urgencia|ambulancia|auxilio|socorro|me ahogo|no puedo respirar|me falta el aire|dolor (en el |de )?pecho|me duele el pecho|me cai|me caido|no puedo levantarme|perdi el conocimiento|me desmayo|sangro|sangrado|me quiero morir|suicid\w*|matarme|no quiero vivir|hacerme dano|me estan atacando|ayuda urgente|no puedo moverme|me siento muy mal|necesito ayuda|incendio|fuego en|me estan robando|me quieren matar|no responde|no respira|inconsciente|me intoxique|me corte|me voy a hacer dano)\b/;
const sensitive=/\b(dolor|fiebre|mareo|me duele|vomit\w*|medicamento\w*|medicacion|pastilla\w*|dosis|diagnostic\w*|sintoma\w*|enfermedad\w*|tratamiento\w*|receta\w*|presion arterial|glucemia|depresion|ansiedad|panico|dni|documento|domicilio|direccion|telefono|correo|historia clinica)\b/;
const personal=/\d{4,}|[\w.+-]+@[\w.-]+\.[a-z]{2,}|https?:\/\//i;
const supportive=/\b(triste\w*|solo|sola|soledad|angustia\w*|preocup\w*|miedo|llorar|llorando|estoy mal|no estoy bien|me siento mal|ansiedad|panico|depresion)\b/;
const crisis=/\b(me quiero morir|suicid\w*|matarme|no quiero vivir|hacerme dano|me voy a hacer dano)\b/;
const happy=/\b(feliz|content\w*|alegr\w*|muy bien|genial|excelente)\b/;
const routes=new Map(Object.entries({'mi salud':'salud','notificaciones':'alertas','alertas':'alertas','pedir asistencia':'asistencia','mis solicitudes':'solicitudes','perfil':'ficha','inicio':'inicio','ir al inicio':'inicio','vida 360':'vida360','mi bienestar':'vida360','juegos':'games','mis juegos':'games','jugar':'games','medicacion':'med','mi medicacion':'med','mis medicamentos':'med','red familiar':'family','mi familia':'family','mi red familiar':'family','credencial':'credencial','mi credencial':'credencial','cuenta':'ficha','mi cuenta':'ficha','hidratacion':'water','mis pasos':'steps','como estoy':'mood'}));
const actions=new Map(Object.entries({
 'llamar emp':'call-emp','llamar a emp':'call-emp','llamar central':'call-emp','llamar a central':'call-emp','llamar a emergencias medicas privadas':'call-emp',
 'llamar al 107':'call-107','llamar 107':'call-107','llamar same':'call-107','llamar al same':'call-107','llamar al ciento siete':'call-107',
 'llamar al 911':'call-911','llamar 911':'call-911','llamar a la policia':'call-911','llamar policia':'call-911','llamar al nueve once':'call-911',
 'llamar al 100':'call-100','llamar 100':'call-100','llamar bomberos':'call-100','llamar a los bomberos':'call-100','llamar a bomberos':'call-100','llamar al cien':'call-100',
 'llamar a mi familia':'family-call','llamar a un familiar':'family-call','llamar a mi familiar':'family-call','llamar familiar':'family-call','avisar a mi familia':'family-call',
 'estado de mi sos':'status','estado de mi emergencia':'status','estado de emergencia':'status','estado del sos':'status','seguimiento del sos':'status'
}));
const serviceRoutes=new Map(Object.entries({
 'consulta medica':'service-consulta','solicitar consulta medica':'service-consulta','pedir consulta medica':'service-consulta','quiero una consulta medica':'service-consulta',
 'visita domiciliaria':'service-domicilio','solicitar visita domiciliaria':'service-domicilio','pedir visita domiciliaria':'service-domicilio','quiero una visita domiciliaria':'service-domicilio','medico a domicilio':'service-domicilio','pedir medico a domicilio':'service-domicilio','necesito un medico a domicilio':'service-domicilio',
 'traslado programado':'service-traslado','solicitar traslado programado':'service-traslado','pedir traslado programado':'service-traslado','quiero un traslado programado':'service-traslado'
}));
const operational=/\b(llam\w*|policia|bomberos|107|911|100|contact\w*|avis\w*|visita domiciliaria|medico a domicilio|traslado|consulta medica|central emp|despach\w*)\b/;
const phone=v=>{const x=String(v||'').trim();if(!/^[+\d ()-]+$/.test(x))return '';const n=x.replace(/[^\d+]/g,'');return /^\+?\d{6,15}$/.test(n)?n:'';};
const publicNumbers=Object.freeze({'call-107':'107','call-911':'911','call-100':'100'});
function dialTarget(action,empPhone){return Object.hasOwn(publicNumbers,action)?publicNumbers[action]:action==='call-emp'?phone(empPhone):'';}
const incidentLabels=Object.freeze({RECIBIDA_SERVIDOR:'Alerta registrada en servidor. Aguardando confirmación de Central.',ACEPTADA_POR_CENTRAL:'Central confirmó recepción; aún no confirma despacho.',CLASIFICADA:'Central clasificó el incidente.',MOVIL_ASIGNADO:'Central informó un móvil asignado.',EN_CAMINO:'Central informó un móvil en camino.',EN_ESCENA:'Central informó llegada al lugar.',EN_TRASLADO:'Central informó traslado en curso.',CERRADA:'Incidente cerrado.',CANCELADA:'Incidente cancelado.'});
function incidentStatus(incidents,online){const active=(Array.isArray(incidents)?incidents:[]).find(i=>i&&i.id&&Object.hasOwn(incidentLabels,i.status)&&!['CERRADA','CANCELADA'].includes(i.status));if(!active)return online?'No hay incidentes activos en los datos de la aplicación.':'Sin conexión: no se puede consultar el estado actual.';return (online?'Último estado disponible: ':'Sin conexión · último estado guardado: ')+incidentLabels[active.status];}
function supportReply(t){if(/\b(solo|sola|soledad)\b/.test(t))return 'Lamento que te sientas así. Si te gustaría hablar con alguien de confianza, podemos abrir tu red familiar. ¿Qué te ayudaría a sentirte acompañado hoy?';if(/\b(miedo|preocup\w*|angustia\w*|ansiedad|panico)\b/.test(t))return 'Lamento que estés pasando por esto. Podés contarme lo que quieras, sin presión. ¿Hay alguien de confianza con quien te gustaría hablar?';return 'Lamento que estés pasando por eso. ¿Qué necesitás ahora? Podemos buscar apoyo de una persona de confianza o ayudarte a contactar a EMP.';}

function classify(value){
 const t=normalize(value).replace(/^(hola )?clara /,'').replace(/\bemep\b/g,'emp');
 if(['ya la tome','ya lo tome','ya tome mi medicacion','ya tome la medicacion','confirmar mi toma','ya tome la pastilla'].includes(t))return {kind:'dose',mood:'calma',reply:'Revisemos la toma antes de registrarla.'};
 if(['si','no','cancelar','si enviar alerta','si ya la tome'].includes(t))return {kind:'local',mood:'calma',reply:'No hice ningún cambio. ¿En qué te ayudo?'};
 if(['como te llamas','quien sos','hola clara'].includes(t))return {kind:'local',mood:'saludo',reply:'Hola. Soy Clara, tu acompañante de EMP. ¿Cómo estás?'};
 if(['no necesito ayuda','no quiero una ambulancia','no necesito una ambulancia','cancelar alerta'].includes(t))return {kind:'local',mood:'calma',reply:'No envié una nueva alerta. Si ya tenías una emergencia abierta, consultá su estado con Central.'};
 if(crisis.test(t))return {kind:'sos',mood:'preocupacion',reply:'Lamento que estés pasando por esto. Buscá ayuda humana ahora: si estás en peligro inmediato, abrí SOS o llamá a emergencias. Si podés, pedile a una persona de confianza que te acompañe. No se ha enviado una alerta.'};
 if(actions.has(t))return {kind:'action',target:actions.get(t),mood:'preocupacion',reply:'Te muestro las opciones. Confirmá la acción en pantalla; no inicié ninguna llamada.'};
 if(emergency.test(t))return {kind:'sos',mood:'preocupacion',reply:'Si necesitás ayuda urgente, usá el botón SOS o llamá al servicio correspondiente. No se ha enviado una alerta.'};
 if(serviceRoutes.has(t))return {kind:'route',target:serviceRoutes.get(t),mood:'saludo',reply:'Te muestro el formulario. Revisalo antes de enviar la solicitud.'};
 if(routes.has(t))return {kind:'route',target:routes.get(t),mood:'saludo',reply:'Te muestro esa sección.'};
 if(supportive.test(t))return {kind:'local',mood:'empatia',reply:supportReply(t)};
 if(operational.test(t))return {kind:'local',mood:'preocupacion',reply:'Para pedir asistencia o llamar, usá las opciones de contacto de la aplicación. No se hizo ninguna llamada ni solicitud.'};
 if(sensitive.test(t)||personal.test(value))return {kind:'local',mood:'preocupacion',reply:'Por privacidad no envío datos personales ni consultas clínicas a la IA. Si necesitás atención, las opciones de EMP están disponibles en la aplicación.'};
 return {kind:'chat',mood:happy.test(t)?'alegria':'calma',reply:happy.test(t)?'¡Qué lindo escucharte! ¿Qué fue lo mejor de tu día?':'Estoy acá para escuchar. ¿Querés contarme un poco más, o preferís hacer alguna actividad?'};
}
function safeCloudText(v){return typeof v==='string'&&v.trim().length>0&&v.length<=420&&classify(v).kind==='chat';}
function safeReply(v){return typeof v==='string'&&v.trim().length>0&&v.length<=650&&!/[<>]|https?:\/\/|\d{3,}/i.test(v)&&!sensitive.test(normalize(v))&&!emergency.test(normalize(v))&&!operational.test(normalize(v))&&!crisis.test(normalize(v));}
const api={normalize,classify,safeCloudText,safeReply,dialTarget,phone,incidentStatus};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Compania360Core=api;
})(typeof window==='undefined'?globalThis:window);
