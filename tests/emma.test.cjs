const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const C=require('../js/compania360-core.js');
const source=file=>fs.readFileSync(path.resolve(__dirname,'..',file),'utf8');
test('Emma detects distress in spontaneous speech before any cloud request',()=>{
 for(const t of ['Por favor Emma, ayudame','Me siento mal','Mandame la ambulancia urgente','Me estoy sintiendo muy mal',
  'Me cuesta respirar','Que venga alguien rápido','Emma me caí y no me puedo levantar','Necesito que me ayuden',
  'me está pasando algo','Ema, me falta aire','Me acabo de caer','No me siento bien','mandá a alguien ya']){
  assert.equal(C.classify(t).kind,'sos',t);
  assert.equal(C.safeCloudText(t),false,t);
 }
});
test('questions, denials, status and isolated confirmations are not requests to send SOS',()=>{
 for(const t of ['¡Sí!','OK','por favor','No quiero una ambulancia','No necesito ayuda','No es una emergencia',
   '¿Quién sos?','¿Cómo funciona el SOS?','Ayuda para jugar','¿Ya viene la ambulancia?','estado de mi emergencia']){
   assert.notEqual(C.classify(t).kind,'sos',t);
 }
 assert.equal(C.classify('¿Ya viene la ambulancia?').target,'status');
 assert.equal(C.classify('Emma, mostrame mi credencial').target,'credencial');
 assert.equal(C.classify('Gracias Emma').kind,'end');
});
test('natural consent only for a pending emergency, negative or ambiguous responses fail closed',()=>{
 for(const t of ['Sí','Sí sí','ok','OK dale','claro que sí','dale','sí y ok','necesito la ambulancia',
   'mandala por favor','Sí, rápido','quiero que venga una ambulancia','sí, no puedo respirar','por favor','que venga','hacelo']){
   assert.equal(C.rehearsalVerdict(t),'yes',t);
 }
 for(const t of ['no','no no','no sí','cancelá','ok pero no','esperá','sí, mejor no','sí pero todavía no']){
   assert.equal(C.rehearsalVerdict(t),'no',t);
 }
 for(const t of ['si me caigo','si quiero llamo','¿sí?','mandala mañana','la ambulancia ya vino','no puedo respirar',
  'ok estoy bien','si ya la tomé','[unk]','',null]){
   assert.equal(C.rehearsalVerdict(t),'unclear',t);
 }
});
test('Admin rehearsal wording matches the native policy and has no incident or contact adapter',()=>{
 const java=source('integrations/socio-android/CompanionWakeWords.java'),js=source('js/compania360-core.js');
 for(const [j,s] of [['YES','yesSOS'],['STOP','stopSOS']]){
   const compiled=JSON.parse(java.split('Pattern '+j+'=Pattern.compile(')[1].split(');')[0]);
   assert.equal(js.split('const '+s+'=/')[1].split('/;')[0],compiled);
 }
 assert.doesNotMatch(source('js/emma-admin.js'),/createSOSIncident|fetch\(|\.rpc\(|openDialer|bindSOS|supabase|localStorage|sessionStorage|VoiceSos/);
});
