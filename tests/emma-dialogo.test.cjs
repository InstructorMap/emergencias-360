const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const C=require('../js/compania360-core.js');
const D=require('../js/emma-dialogo.js');
const F=require('../js/emma-presencia.js');
const make=()=>{
 const d=D.create(C.normalize);
 return {ask:(text,info)=>d.respond(text,C.classify(text),info),reset:d.reset};
};
test('Emma retoma temas, cambia de respuesta y borra la memoria de sesión',()=>{
 const {ask,reset}=make();
 assert.match(ask('Me encanta el tango').reply,/bailar/);
 assert.match(ask('¿De qué hablábamos?').reply,/tango/);
 assert.match(ask('Me gusta leer').reply,/libro/);
 assert.match(ask('¿Te acordás?').reply,/libros/);
 assert.notEqual(ask('estoy triste').reply,ask('estoy triste').reply);
 reset();
 assert.equal(ask('¿Qué te dije?').reply,D.lines.olvido);
 assert.equal(ask('¿Sos una persona?').reply,D.lines.identidad);
 assert.notEqual(ask('hoy fui a la plaza').reply,ask('estaba llena').reply);
});
test('Una propuesta vale un turno y sólo abre pantallas permitidas',()=>{
 const {ask}=make();
 assert.equal(ask('Estoy aburrida').reply,D.lines.juego);
 assert.equal(ask('OK').target,'games');
 assert.equal(ask('Sí').kind,'local');
 ask('estoy aburrido');
 assert.equal(ask('no').kind,'local');
 assert.equal(ask('dale').kind,'local');
 assert.equal(ask('¿Tengo avisos?',{unread:1}).reply,D.lines.unAviso);
 assert.equal(ask('sí por favor').target,'alertas');
 assert.equal(ask('¿hay notificaciones?',{unread:0}).reply,D.lines.sinAvisos);
 assert.equal(ask('quiero hablar con mi hija').target,'family-call');
 assert.equal(ask('¿Me podés abrir la credencial por favor?').target,'credencial');
 assert.equal(ask('¿A qué hora me toca la medicación?',{nextDose:'Hoy a las 14:00.'}).reply,'Hoy a las 14:00.');
 for(const msg of ['Quiero hablar con mi hija','qué pastilla me toca','tengo avisos','te acordás'])assert.equal(C.safeCloudText(msg),false);
});
test('La prioridad de emergencias y las negativas se mantienen con contexto',()=>{
 const {ask}=make();
 for(const text of ['Necesito una ambulancia','Estoy triste y no puedo respirar','quiero hablar con mi hija, me caí','sí, me duele el pecho','SOS','OK necesito ayuda']){
  ask('estoy aburrido');
  assert.equal(ask(text).kind,'sos',text);
  assert.equal(ask('ok').kind,'local');
 }
 assert.equal(ask('no quiero una ambulancia').kind,'local');
 assert.equal(ask('ya la tomé').kind,'dose');
 assert.equal(ask('¿Ya viene la ambulancia?').target,'status');
 assert.equal(ask('hasta luego').kind,'end');
});
test('Cada frase coincide con su grabación, su duración en Opus y sus movimientos',()=>{
 const dir=path.join(__dirname,'../assets/compania360/voz');
 const index=require('../assets/compania360/voz/indice.json');
 const data={...D.lines,...require('../tools/emma/operativas.json')};
 assert.equal(Object.keys(index).length,Object.keys(data).length);
 const java=fs.readFileSync(path.join(__dirname,'../integrations/socio-android/CompanionWakeWords.java'),'utf8');
 for(const name of ['QUESTION','RETRY'])assert.ok(index[java.split(name+'="')[1].split('"')[0]]);
 for(const [id,line] of Object.entries(data)){
  const clip=index[line.replace(/\bEMP\b/g,'emep')];
  assert.equal(clip?.id,id);
  const buf=fs.readFileSync(path.join(dir,id+'.ogg'));
  assert.equal(buf.toString('ascii',0,4),'OggS');
  const start=buf.indexOf('OpusHead'),end=buf.lastIndexOf('OggS');
  assert.ok(start>0&&end>start);
  const duration=(Number(buf.readBigUInt64LE(end+6))-buf.readUInt16LE(start+10))/48;
  assert.ok(Math.abs(clip.ms-duration)<2,id);
  assert.ok(clip.cues.length>=3&&clip.cues.at(-1)[1]==='m',id);
  let previous=-1;
  for(const [ms,pose] of clip.cues){
   assert.ok(ms>previous&&ms<=clip.ms&&/^[aeom]$/.test(pose),id+' '+ms);
   previous=ms;
  }
 }
 assert.deepEqual(new Set(F.approximate('Emma, hola').map(x=>x[1])),new Set(['m','a','e','o']));
});
