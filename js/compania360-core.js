/* Compañía 360: local, deterministic navigation and conservative safety boundaries. */
(function(root){
'use strict';
const normalize=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9\s]/g,' ').replace(/\s+/g,' ').trim();
const emergency=/\b(sos|emergencia|urgencia|ambulancia|auxilio|socorro|me ahogo|no puedo respirar|me falta el aire|dolor (en el )?pecho|me cai|me caido|me desmayo|sangro|sangrado|me quiero morir|suicid\w*|matarme|no quiero vivir|hacerme dano|me estan atacando|ayuda urgente|no puedo moverme|me siento muy mal)\b/;
const sensitive=/\b(dolor|fiebre|mareo|medicamento\w*|medicacion|pastilla\w*|dosis|diagnostic\w*|sintoma\w*|enfermedad\w*|tratamiento\w*|receta\w*|presion arterial|glucemia|depresion|ansiedad|panico|dni|documento|domicilio|direccion|telefono|correo|historia clinica)\b/;
const personal=/\d{4,}|[\w.+-]+@[\w.-]+\.[a-z]{2,}|https?:\/\//i;
const supportive=/\b(triste\w*|solo|sola|soledad|angustia\w*|preocup\w*|miedo|llorar|llorando|estoy mal|no estoy bien|me siento mal|ansiedad|panico|depresion)\b/;
const happy=/\b(feliz|content\w*|alegr\w*|muy bien|genial|excelente)\b/;
const routes=new Map(Object.entries({'inicio':'inicio','ir al inicio':'inicio','vida 360':'vida360','mi bienestar':'vida360','juegos':'games','mis juegos':'games','jugar':'games','medicacion':'med','mi medicacion':'med','mis medicamentos':'med','red familiar':'family','mi familia':'family','mi red familiar':'family','credencial':'credencial','mi credencial':'credencial','cuenta':'ficha','mi cuenta':'ficha','hidratacion':'water','mis pasos':'steps','como estoy':'mood'}));
function classify(value){
 const t=normalize(value);
 if(emergency.test(t))return {kind:'sos',mood:'preocupacion',reply:'Si necesitás ayuda urgente, usá el botón SOS o llamá al servicio correspondiente. No se ha enviado una alerta.'};
 if(routes.has(t))return {kind:'route',target:routes.get(t),mood:'saludo',reply:'Te muestro esa sección.'};
 if(supportive.test(t))return {kind:'local',mood:'empatia',reply:'Lamento que estés pasando por eso. Si querés, podemos conversar un momento. También podés hablar con alguien de confianza o solicitar ayuda a EMP desde la aplicación.'};
 if(sensitive.test(t)||personal.test(value))return {kind:'local',mood:'preocupacion',reply:'Por privacidad no envío datos personales ni consultas clínicas a la IA. Si necesitás atención, las opciones de EMP están disponibles en la aplicación.'};
 return {kind:'chat',mood:happy.test(t)?'alegria':'calma',reply:happy.test(t)?'¡Qué lindo escucharte! ¿Qué fue lo mejor de tu día?':'Estoy acá para escuchar. ¿Querés contarme un poco más, o preferís hacer alguna actividad?'};
}
function safeCloudText(v){return typeof v==='string'&&v.trim().length>0&&v.length<=420&&classify(v).kind==='chat';}
function safeReply(v){return typeof v==='string'&&v.trim().length>0&&v.length<=650&&!/[<>]|https?:\/\/|\d{3,}/i.test(v)&&!sensitive.test(normalize(v))&&!emergency.test(normalize(v));}
const api={normalize,classify,safeCloudText,safeReply};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Compania360Core=api;
})(typeof window==='undefined'?globalThis:window);
