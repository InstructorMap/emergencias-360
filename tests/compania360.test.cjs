const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const C=require('../js/compania360-core.js');
test('local safety route overrides conversation and no action is claimed',()=>{for(const msg of ['¡SOS!','Necesito una ambulancia','No puedo respirar','Me caí','Me quiero morir','Dolor en el pecho']){const x=C.classify(msg);assert.equal(x.kind,'sos',msg);assert.match(x.reply,/No se ha enviado una alerta/);assert.equal(C.safeCloudText(msg),false);}});
test('private and supportive messages stay local and known routes are constrained',()=>{for(const msg of ['Estoy triste','Tengo miedo','¿Qué dosis tomo?','Mi DNI 12345678','mi correo es test@example.invalid'])assert.equal(C.safeCloudText(msg),false,msg);assert.equal(C.classify('Mi medicación').target,'med');assert.equal(C.classify('Mis juegos').target,'games');assert.equal(C.safeCloudText('Me gusta escuchar música'),true);assert.equal(C.safeReply('<script>'),false);assert.equal(C.safeReply('tomá una dosis'),false);});
test('all eight animated resources and static alternatives exist; hidden tab keeps original SOS',()=>{const root=path.resolve(__dirname,'..');for(const name of ['reposo','saludo','escuchando','hablando','empatia','alegria','preocupacion','despedida','neutral','escucha-atenta','sonrisa','calma'])assert.ok(fs.statSync(path.join(root,'assets','compania360','avatar',name+'.webp')).size>0);const html=fs.readFileSync(path.join(root,'socio.html'),'utf8');assert.match(html,/id="nav-sos"/);assert.match(html,/id="nav-compania360"[^>]*hidden/);assert.match(html,/id="compania360Open"/);});
test('explicit call and assistance routes never initiate a cloud request',()=>{
 for(const [phrase,target] of [['Llamar a EMP','call-emp'],['Llamar al 107','call-107'],['Llamar a la policía','call-911'],['Llamar a Bomberos','call-100'],['Llamar a un familiar','family-call'],['Estado de mi SOS','status']]){
  const x=C.classify(phrase);assert.equal(x.kind,'action');assert.equal(x.target,target);assert.equal(C.safeCloudText(phrase),false);
 }
 for(const [phrase,target] of [['Consulta médica','service-consulta'],['Solicitar visita domiciliaria','service-domicilio'],['Traslado programado','service-traslado']])assert.equal(C.classify(phrase).target,target);
 assert.equal(C.classify('Necesito ayuda ahora').kind,'sos');assert.equal(C.classify('Me duele el pecho').kind,'sos');assert.equal(C.classify('No quiero vivir').kind,'sos');
 assert.equal(C.safeCloudText('Llamame a la policía por favor'),false);assert.equal(C.safeReply('Voy a llamar a la policía'),false);
});
test('dial and incident state are constrained and do not invent acknowledgement',()=>{
 assert.equal(C.dialTarget('call-107','2245-444600'),'107');assert.equal(C.dialTarget('call-911',''),'911');assert.equal(C.dialTarget('call-100',''),'100');
 assert.equal(C.dialTarget('call-emp','2246-529000'),'2246529000');assert.equal(C.dialTarget('call-emp','javascript:alert(123456)'),'');assert.equal(C.dialTarget('call-other','107'),'');
 assert.equal(C.phone('+54 (9) 2245-123456'),'+5492245123456');assert.equal(C.phone('1234'), '');
 assert.match(C.incidentStatus([{id:'x',status:'RECIBIDA_SERVIDOR'}],true),/Aguardando confirmación/);
 assert.match(C.incidentStatus([{id:'x',status:'ACEPTADA_POR_CENTRAL'}],true),/aún no confirma despacho/);
 assert.match(C.incidentStatus([{id:'x',status:'EN_CAMINO'}],false),/Sin conexión/);
 assert.match(C.incidentStatus([],false),/no se puede consultar/);
});
