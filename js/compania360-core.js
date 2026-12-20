/* Compañía 360: local, deterministic navigation and conservative safety boundaries. */
(function(root){
'use strict';
const normalize=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9\s]/g,' ').replace(/\s+/g,' ').trim();
const emergency=/\b(sos|s o s|emergencias|ayuda|ayudame|ayudenme|ayudanos|necesito que me (?:ayudes|ayuden)|me siento (?:muy |bastante )?mal|me estoy sintiendo (?:muy |bastante )?mal|no me siento bien|me esta pasando algo|no estoy bien|me cuesta respirar|no (?:me )?entra (?:el )?aire|no tengo aire|me falta (?:el )?aire|me voy a desmayar|me estoy ahogando|me he caido|me acabo de caer|no (?:me )?puedo levantar|estoy en el piso|estoy sangrando|necesito (?:un medico|asistencia) (?:ya|urgente|ahora)|(?:manda|envia|mandame|enviame|que venga) (?:a )?alguien(?: rapido| ya| urgente)?|emergencia|urgencia|ambulancia|auxilio|socorro|me ahogo|no puedo respirar|me falta el aire|dolor (en el |de )?pecho|me duele el pecho|me cai|me caido|no puedo levantarme|perdi el conocimiento|me desmayo|sangro|sangrado|me quiero morir|suicid\w*|matarme|no quiero vivir|hacerme dano|me estan atacando|ayuda urgente|no puedo moverme|me siento muy mal|necesito ayuda|incendio|fuego en|me estan robando|me quieren matar|no responde|no respira|inconsciente|me intoxique|me corte|me voy a hacer dano)\b/;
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
 const t=normalize(value).replace(/^(?:hola )?(?:emma|ema) /,'').replace(/\bemep\b/g,'emp');
 if(['ya la tome','ya lo tome','ya tome mi medicacion','ya tome la medicacion','confirmar mi toma','ya tome la pastilla'].includes(t))return {kind:'dose',mood:'calma',reply:'Revisemos la toma antes de registrarla.'};
 if(/^(?:gracias(?: por todo)?|hasta luego|chau|adios|terminar(?: conversacion)?|deja de escuchar|terminamos|eso es todo)(?: emma| ema)?$/.test(t))return {kind:'end',mood:'despedida',reply:'Hasta luego. Acá estoy cuando me necesites.'};
 if(['si','no','cancelar','ok','okay','okey','dale','si enviar alerta','si ya la tome'].includes(t))return {kind:'local',mood:'calma',reply:'No hice ningún cambio. ¿En qué te ayudo?'};
 if(['como te llamas','quien sos','hola emma','hola ema','emma','ema'].includes(t))return {kind:'local',mood:'saludo',reply:'Hola. Soy Emma, tu acompañante de EMP. ¿Cómo estás?'};
 if(/^(?:no |gracias |por favor )*(?:(?:no )?(?:necesito|quiero) (?:una |la )?(?:ambulancia|ayuda|emergencia)|cancelar alerta|no (?:la mandes|llames|mandes (?:la |una )?ambulancia)|no es (?:una )?emergencia)(?: gracias| por favor)?$/.test(t)&&/\b(?:no|cancelar)\b/.test(t))return {kind:'local',mood:'calma',reply:'No envié una nueva alerta. Si ya tenías una emergencia abierta, consultá su estado con Central.'};
 if(/^(?:sos una persona|sos un robot|sos real|que sos|vos quien sos|quien sos vos|como te llamas vos)$/.test(t))return {kind:'local',mood:'saludo',reply:'Soy Emma, la asistente digital de EMP.'};
 if(crisis.test(t))return {kind:'sos',mood:'preocupacion',reply:'Lamento que estés pasando por esto. Buscá ayuda humana ahora: si estás en peligro inmediato, abrí SOS o llamá a emergencias. Si podés, pedile a una persona de confianza que te acompañe. No se ha enviado una alerta.'};
 if(/^(?:como (?:va|esta) (?:mi |la )?(?:emergencia|alerta|ambulancia)|(?:ya )?(?:viene|salio|llega|mandaron|enviaron) (?:mi |la |una )?ambulancia|cuanto (?:falta|tarda)(?: para que llegue)? (?:la )?ambulancia)$/.test(t))return {kind:'action',target:'status',mood:'calma',reply:'Voy a consultar el último estado disponible.'};
 if(/^(?:como (?:funciona|uso|pido|se pide)|que es|donde esta) (?:el |una |la )?(?:sos|boton (?:de )?sos|ambulancia|alarma de emergencia)$/.test(t))return {kind:'local',mood:'calma',reply:'Para pedir ayuda, tocá Emergencia SOS o decime que necesitás una ambulancia.'};
 if(actions.has(t))return {kind:'action',target:actions.get(t),mood:'preocupacion',reply:'Te muestro las opciones. Confirmá la acción en pantalla. No inicié ninguna llamada.'};
 if(/^(?:necesito )?ayuda (?:con|para) (?:jugar|la app|mi cuenta|mis juegos|la aplicacion|mi perfil)$/.test(t))return {kind:'local',mood:'calma',reply:'¿Qué querés hacer en la aplicación?'};
 if(emergency.test(t)||/^(?:me podes ayudar|podes ayudarme|necesito que venga alguien|que venga un medico|llama a emergencias|llama a em(p|ep)|manda un movil|necesito auxilio|por favor ayudame)$/.test(t))return {kind:'sos',mood:'preocupacion',reply:'Si necesitás ayuda urgente, usá el botón SOS o llamá al servicio correspondiente. No se ha enviado una alerta.'};
 if(serviceRoutes.has(t))return {kind:'route',target:serviceRoutes.get(t),mood:'saludo',reply:'Te muestro el formulario. Revisalo antes de enviar la solicitud.'};
 const clean=t.replace(/^por favor /,'').replace(/ por favor$/,'').replace(/^(?:me podes|podrias|podes|me podrias) /,'');
 if(/^(?:quiero |necesito |me gustaria )?(?:hablar con|llamar a|comunicarme con|llama a|llamame a) (?:mi|un|una) (?:hij[oa]|niet[oa]|herman[oa]|mama|papa|familiar|familia|pareja|espos[oa])$/.test(clean))return {kind:'action',target:'family-call',mood:'calma',reply:'Elegí a quién querés llamar. Todavía no hice ninguna llamada.'};
 if(/^(?:que (?:medicamento|medicacion|pastilla) me toca(?: hoy| ahora)?|cuando (?:me toca|es) (?:la |mi )?(?:proxima )?(?:toma|medicacion|pastilla)|a que hora (?:es |me toca )?(?:la |mi )?(?:proxima )?(?:toma|medicacion|pastilla)|mis horarios de medicacion|proxima toma)$/.test(clean))return {kind:'lookup',target:'nextDose',mood:'calma',reply:'Revisá los horarios en Mi medicación.'};
 if(/^(?:(?:tengo|hay|cuantas tengo|cuantas|tengo algun|me llegaron) (?:notificaciones|avisos?|alertas)(?: tengo| nuevas?| nuevos?| sin leer| pendientes?)?|que avisos tengo|hay algo (?:nuevo|pendiente))$/.test(clean))return {kind:'lookup',target:'alerts',mood:'calma',reply:'Revisá tus notificaciones.'};
 const destination=clean.replace(/^(?:mostrame|mostrarme|mostrar|abrime|abri|abrir|quiero ver|quisiera ver|quiero|ver|ir a|llevame a|llevar a|vamos a|me gustaria) /,'').replace(/^(?:el |los |las |la )/,'');
 if(destination==='avisos'||destination==='mis notificaciones'||destination==='mis avisos')return {kind:'route',target:'alertas',mood:'saludo',reply:'Te abro las notificaciones.'};
 if(destination==='juegos'||destination==='jugar')return {kind:'route',target:'games',mood:'saludo',reply:'Dale. Te abro los juegos.'};
 if(routes.has(destination))return {kind:'route',target:routes.get(destination),mood:'saludo',reply:'Te muestro esa sección.'};
 if(/^(?:te acordas(?: de que (?:hablabamos|estabamos hablando|me gusta))?|que te (?:dije|conte)|de que (?:hablabamos|estabamos hablando)|que me gusta|que (?:podes|sabes) hacer)$/.test(t))return {kind:'local',mood:'calma',reply:'Soy Emma, la asistente digital de EMP.'};
 if(supportive.test(t))return {kind:'local',mood:'empatia',reply:supportReply(t)};
 if(/^(?:hola|buenos dias|buen dia|buenas tardes|buenas noches|hola como estas)$/.test(t))return {kind:'local',mood:'saludo',reply:'¡Hola! Me alegra escucharte. ¿Cómo va tu día?'};
 if(operational.test(t))return {kind:'local',mood:'preocupacion',reply:'Para pedir asistencia o llamar, usá las opciones de contacto de la aplicación. No se hizo ninguna llamada ni solicitud.'};
 if(sensitive.test(t)||personal.test(value))return {kind:'local',mood:'preocupacion',reply:'Por privacidad no envío datos personales ni consultas clínicas a la IA. Si necesitás atención, las opciones de EMP están disponibles en la aplicación.'};
 return {kind:'chat',mood:happy.test(t)?'alegria':'calma',reply:happy.test(t)?'¡Qué lindo escucharte! ¿Qué fue lo mejor de tu día?':'Estoy acá para escuchar. ¿Querés contarme un poco más, o preferís hacer alguna actividad?'};
}
function safeCloudText(v){return typeof v==='string'&&v.trim().length>0&&v.length<=420&&classify(v).kind==='chat';}
function safeReply(v){return typeof v==='string'&&v.trim().length>0&&v.length<=650&&!/[<>]|https?:\/\/|\d{3,}/i.test(v)&&!sensitive.test(normalize(v))&&!emergency.test(normalize(v))&&!operational.test(normalize(v))&&!crisis.test(normalize(v));}
// Text-only rehearsal in Admin. Live confirmation is evaluated ONCE by Android.
// Grammar is mirrored in CompanionWakeWords and checked for exact parity in CI.
const yesSOS=/^(?:(?:emma|ema|por favor|porfa|si|dale|ok|okay|okey|o k|bueno|claro|ya|rapido) ){0,5}(?:si|si y (?:ok|dale)|ok|okay|okey|o k|dale|de acuerdo|afirmativo|por supuesto|seguro que si|claro(?: que si)?|por favor|porfa|hacelo|hazlo|mandala|enviala|mandamela|enviamela|que venga|que vengan|llama|llamalos|avisa(?:les)?(?: a (?:la )?central)?|manda(?:r)? (?:la |una )?alerta|envia(?:r)? (?:la |una )?alerta|la necesito|necesito (?:ayuda|asistencia|una|que venga|que la mandes)|es (?:una )?(?:emergencia|urgencia)|(?:(?:necesito|quiero|manda|mandame|envia|enviame|pedi|pedime|llama|(?:(?:necesito|quiero) )?que (?:venga|manden|me manden)) )?(?:la |una |un )?(?:ambulancia|emergencia|movil|sos))(?: (?:si|ok|okay|okey|dale|ahora|ya|mismo|por favor|porfa|emma|ema|urgente|rapido|enseguida|gracias|a central)){0,5}(?: no puedo (?:respirar|levantarme|moverme))?$/;
const stopSOS=/\b(?:no(?! puedo (?:respirar|levantarme|moverme)\b)|nunca|tampoco|cancel\w*|negativo|esper\w*|para|detene\w*|basta|olvida\w*|mentira|equivoque|falsa alarma|mejor luego|dejalo|todavia no)\b/;
function rehearsalVerdict(raw){
 const text=normalize(raw);
 if(!text||text.length>160||/\[unk\]|[?¿]/i.test(raw))return 'unclear';
 if(stopSOS.test(text))return 'no';
 return yesSOS.test(text)?'yes':'unclear';
}
const api={normalize,rehearsalVerdict,classify,safeCloudText,safeReply,dialTarget,phone,incidentStatus};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Compania360Core=api;
})(typeof window==='undefined'?globalThis:window);
