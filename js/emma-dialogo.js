/* Conversación local de Emma. La memoria sólo contiene categorías y turnos,
   nunca transcripciones, datos de salud ni una autorización para actuar. */
(function(root){
'use strict';
const lines={
 saludo:'Hola. Soy Emma, tu acompañante de EMP. ¿Cómo estás hoy?',
 saludoJuegos:'Hola. Soy Emma, de EMP. ¿Charlamos un rato o preferís jugar?',
 saludoPasos:'Hola. Soy Emma, de EMP. ¿Cómo va tu día? También podemos ver tus pasos.',
 identidad:'Soy Emma, la asistente digital de EMP. Puedo charlar con vos y ayudarte a usar la aplicación.',
 saludoCorto:'Acá estoy. ¿Cómo venís hoy?',
 propio:'Gracias por preguntar. Estoy lista para escucharte. ¿En qué andás?',
 alegre:'¡Qué bueno! ¿Pasó algo lindo hoy?',
 alegre2:'Me alegra que me lo cuentes. ¿Y qué planes tenés para después?',
 bien:'Me alegro. ¿Tenés ganas de charlar de algo en particular?',
 regular:'Hay días así. Si querés, contame qué te anda pasando.',
 soledad:'A veces se extraña tener con quién hablar. Me puedo quedar charlando con vos. ¿Te gustaría?',
 tristeza:'Lamento que estés pasando por eso. Te escucho, sin apuro.',
 angustia:'Estoy acá con vos. ¿Querés contarme qué te preocupa?',
 escucha:'Sí, te escucho. Tomate tu tiempo.',
 apoyo:'Gracias por contármelo. ¿Hay alguien de confianza con quien te gustaría hablar?',
 familia:'Podés decirme «llamar a mi familia» y elegís a quién llamar.',
 charla:'Dale, charlemos. ¿Cómo estuvo tu día?',
 charla2:'Te escucho. ¿Qué tenés en mente?',
 tema:'Podemos hablar de música o de algún recuerdo lindo. ¿Qué preferís?',
 tema2:'A veces una canción te lleva de vuelta a un lugar. ¿Te pasa?',
 tema3:'¿Hay algo que te guste hacer en tu tiempo libre?',
 recuerdo:'¿Qué es lo primero que se te viene a la cabeza cuando pensás en ese momento?',
 musica:'¿Qué música te gusta escuchar?',
 musica2:'¿Hay alguna canción que te traiga un buen recuerdo?',
 tango:'¡Tango! ¿Sos más de escucharlo o también te gusta bailar?',
 baile:'¿Te acordás de la primera vez que saliste a bailar?',
 tango2:'Me dijiste que te gusta el tango. ¿Tenés algún cantor favorito?',
 leer:'¿Hay algún libro que te haya quedado en la memoria?',
 leer2:'Me hablaste de la lectura. ¿Qué estás leyendo ahora?',
 cocina:'¿Cuál es esa comida que te sale tan rica que siempre te vuelven a pedir?',
 cocina2:'¿Quién te enseñó a prepararla?',
 jardin:'¿Qué te gusta más cuidar, las flores o la huerta?',
 jardin2:'¿Qué te gustaría plantar la próxima vez?',
 gente:'¿Qué es lo que más disfrutan cuando están juntos?',
 gente2:'¿Hay alguna anécdota de ustedes que siempre te haga reír?',
 juego:'¿Te gustaría que abra los juegos?',
 jugar:'Dale. Te abro los juegos.',
 no:'Está bien. Podemos cambiar de tema cuando quieras.',
 afirmacion:'Dale, contame. Te escucho.',
 mas:'¿Y después qué pasó?',
 mas2:'¿Y cómo te sentiste en ese momento?',
 general:'Te escucho. Contame un poquito más.',
 alternativa:'Podemos seguir charlando o hacer algo juntos. ¿Querés que abra los juegos?',
 verificar:'No llegué a entenderte. ¿Me lo decís de otra manera?',
 olvido:'Todavía no me contaste de qué te gustaría hablar.',
 memoriaMusica:'Estábamos hablando de música.',
 memoriaTango:'Estábamos hablando de tango.',
 memoriaBaile:'Me estabas contando sobre el baile.',
 memoriaLeer:'Estábamos hablando de libros.',
 memoriaCocina:'Estábamos hablando de cocina.',
 memoriaJardin:'Estábamos hablando de plantas.',
 memoriaGente:'Estábamos hablando de tu familia.',
 memoriaRecuerdo:'Estábamos compartiendo recuerdos.',
 capacidades:'Puedo abrir tus juegos, tu credencial o tus avisos. También podés preguntarme por tus horarios de medicación.',
 medVacio:'No veo más horarios pendientes para hoy en la aplicación.',
 medError:'No pude consultar tus horarios. Revisá Mi medicación.',
 sinAvisos:'No veo avisos sin leer.',
 unAviso:'Tenés un aviso sin leer. ¿Querés que abra las notificaciones?',
 avisos:'Tenés avisos sin leer. ¿Querés que abra las notificaciones?',
 verAvisos:'Te abro las notificaciones.',
 espera:'Si querés, podemos seguir charlando mientras esperás.',
};
const topics=[
 ['Tango',/\b(tangos?|gardel|troilo|pugliese)\b/,['tango','tango2']],
 ['Baile',/\b(bail\w*|milonga)\b/,['baile','musica2']],
 ['Musica',/\b(musica|canci\w+|cantar|cantante|folclore|folklore|rock|cumbia|chamame|bolero\w*)\b/,['musica','musica2']],
 ['Leer',/\b(leer|lectura|libros?|novelas?|leyendo)\b/,['leer','leer2']],
 ['Cocina',/\b(cocinar|cocina|comida|empanadas|pastas|asado)\b/,['cocina','cocina2']],
 ['Jardin',/\b(jardin|plantas|flores|huerta)\b/,['jardin','jardin2']],
 ['Gente',/\b(niet[oa]s?|hij[oa]s?|familia|herman[oa]s?)\b/,['gente','gente2']],
 ['Recuerdo',/\b(recuerdos?|infancia|de chico|de chica)\b/,['recuerdo','mas']]
];
const recall=/^(?:y )?(?:te acordas(?: de que (?:hablabamos|estabamos hablando|me gusta))?|que te (?:dije|conte)|de que (?:hablabamos|estabamos hablando)|que me gusta)$/;
function create(normalize){
 let topic='',offer='',last='',counts=new Map();
 function reset(){topic=offer=last='';counts.clear();}
 function respond(text,base,{unread=null,nextDose=null}={}){
  const t=normalize(text).replace(/^(?:emma|ema) /,'').replace(/ (?:emma|ema)$/,'');
  const prior=offer;offer='';
  const say=(key,mood='calma',next='')=>{
   last=key;offer=next;return {kind:'local',mood,reply:lines[key]};
  };
  const vary=(keys,mood,next)=>{
   let i=counts.get(keys[0])||0;
   if(keys[i%keys.length]===last)i++;
   counts.set(keys[0],i+1);return say(keys[i%keys.length],mood,next);
  };
  // La clasificación de seguridad siempre va primero. Sólo se permiten dos
  // propuestas de navegación inocuas, nunca una llamada, una toma o un SOS.
  if(base.kind==='lookup'){
   if(base.target==='alerts')return unread===null?{kind:'route',target:'alertas',reply:lines.verAvisos}:unread>0?say(unread===1?'unAviso':'avisos','saludo','alertas'):say('sinAvisos');
   if(base.target==='nextDose')return {kind:'local',mood:'calma',reply:nextDose||lines.medError};
  }
  if(!['chat','local'].includes(base.kind)||base.mood==='preocupacion')return base;
  if(base.mood==='empatia'){
   if(/\b(solo|sola|soledad)\b/.test(t))return vary(['soledad','tristeza'],'empatia','charla');
   if(/\b(angustia\w*|preocup\w*|miedo|ansiedad|panico)\b/.test(t))return vary(['angustia','escucha'],'empatia','charla');
   return vary(['tristeza','apoyo'],'empatia','apoyo');
  }
  if(/^(?:si|dale|ok|okey|okay|bueno|claro|por favor|me gustaria|de acuerdo)(?: por favor| gracias)?$/.test(t)){
   if(prior==='games'||prior==='alertas')return {kind:'route',target:prior,reply:lines[prior==='games'?'jugar':'verAvisos']};
   if(prior==='apoyo'&&last==='apoyo')return say('familia','empatia');
   return vary(['afirmacion','escucha'],'empatia');
  }
  if(/^(?:no|mejor no|no gracias|prefiero que no|ahora no)$/.test(t))return say('no');
  if(recall.test(t))return say(topic?'memoria'+topic:'olvido');
  if(/^(?:quien sos|quien sos vos|vos quien sos|que sos|como te llamas(?: vos)?|sos una persona|sos real|sos un robot)$/.test(t))return say('identidad','saludo');
  if(/^(?:que (?:podes|sabes) hacer|como (?:funcionas|me podes ayudar))$/.test(t))return say('capacidades','saludo');
  if(/^(?:y vos|y vos como (?:estas|andas)|como (?:estas|andas)(?: vos)?)$/.test(t))return say('propio','saludo');
  if(/^(?:hola|buen dia|buenas|buenas tardes|buenas noches|buenos dias|hola como estas|ema|emma)$/.test(t))return vary(['saludoCorto','charla2'],'saludo');
  if(/^(?:mas o menos|regular|ahi ando|no tan bien|un poco triste)$/.test(t))return say('regular','empatia');
  if(/^(?:bien|todo bien|estoy bien|me siento bien)(?: gracias)?$/.test(t))return say('bien','alegria');
  if(/^(?:me aburro|estoy aburrid[oa]|no se que hacer|a que (?:podemos )?jugar|podemos jugar)$/.test(t))return say('juego','alegria','games');
  if(/^(?:quiero |podemos |vamos a |me gustaria )?(?:charlar|hablar|conversar|charlemos|hablemos|acompaname)(?: con vos| un rato| de algo)?$/.test(t))return vary(['charla','charla2'],'saludo');
  if(/^(?:cambiar de tema|cambiemos de tema|otra cosa|no se|de que hablamos|de que podemos hablar|contame algo)$/.test(t)){topic='';return vary(['tema','tema2','tema3']);}
  if(base.kind!=='chat')return base;
  if(!/\b(no|nunca|odio|detesto|fallecio|murio|perdi|extrano)\b/.test(t)){
   const hit=topics.find(([,pattern])=>pattern.test(t));
   if(hit){topic=hit[0];if(topic==='Musica'&&!/^(?:la )?musica$/.test(t)&&/\b(rock|cumbia|bolero|folklore)\b/.test(t))return say('musica2');
    return vary(hit[2],'saludo');}
  }else if(/\b(fallecio|murio|perdi|extrano)\b/.test(t))return say('tristeza','empatia');
  if(base.mood==='alegria')return vary(['alegre','alegre2'],'alegria');
  if(topic&&last!=='mas'&&last!=='mas2'){
   const item=topics.find(x=>x[0]===topic);
   if(last===item[2][0])return say(item[2][1]);
  }
  return vary(topic?['mas','mas2','general','tema3']:['general','tema3','tema','verificar','charla2']);
 }
 function rememberTopic(text){
  const t=normalize(text);
  if(/\b(no|nunca|odio|detesto|fallecio|murio|perdi|extrano)\b/.test(t))return;
  const match=topics.find(([,pattern])=>pattern.test(t));
  if(match)topic=match[0];
 }
 return {reset,respond,rememberTopic,discardOffer(){offer='';}};
}
const api={create,lines};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.EmmaDialogo=api;
})(typeof window==='undefined'?globalThis:window);
