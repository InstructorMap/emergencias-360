const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const M=require('../js/socio-medication'),C=require('../js/compania360-core');
const now=new Date(2026,11,20,13,30),m={id:'a',profileId:'demo',horarios:['9:00','09:00','12:40','12:41','16:20','24:00','basura'],activo:true};
test('cada horario conserva su instante y las repeticiones exactas se agrupan',()=>{
  assert.deepEqual(M.doses([m],now).map(x=>x.hora),['09:00','12:40','12:41','16:20']);
  assert.deepEqual(M.doses([{...m,createdAt:now.toISOString()}],now).map(x=>x.hora),['16:20']);
  assert.equal(M.doses([{...m,activo:false}],now).length,0);
});
test('una toma nunca confirma otra, ni siquiera con un minuto de diferencia',()=>{
  const d=M.doses([m],now)[1],log={...d,status:'tomada',id:'b'};
  const list=M.today([m],[log],now);
  assert.deepEqual(list.map(x=>x.confirmed),[false,true,false,false]);
  const schedule=M.slots([m],[log],null,now);
  assert.equal(schedule[1].done,M.key(now));
  assert.equal(schedule[2].done,undefined);
  const together=M.slots([m,{...m,id:'other'}],[log],'09:10',now);
  assert.equal(together[1].done,undefined);
  assert.equal(together.length,5);
  assert.equal(together[4].greeting,true);
});
test('los avisos no contienen el nombre del medicamento y el cambio de día respeta la confirmación previa',()=>{
  const med={...m,nombre:'Privado',horarios:['23:55']};
  const row=M.doses([med],now)[0];
  const next=new Date(2026,11,21,0,1);
  const slots=M.slots([med],[{...row,status:'tomada'}],null,next);
  assert.equal(slots[0].done,'2026-12-20');
  assert.equal(JSON.stringify(slots).includes('Privado'),false);
  assert.equal(M.today([med],[{...row,status:'tomada'}],next)[0].confirmed,false);
});
test('un rechazo, una alarma faltante, un canal bloqueado o una repetición faltante no son éxito',()=>{
  const slots=M.slots([m],[],null,now);
  const ok={enabled:true,expected:8,scheduled:4,followups:4,greetings:0,exact:true};
  for(const partial of [null,{}, {...ok,scheduled:0},{...ok,followups:2},{...ok,enabled:false},{...ok,expected:7}])
    assert.equal(M.verify(slots,partial),'error');
  assert.equal(M.verify(slots,ok),'exact');assert.equal(M.verify(slots,{...ok,exact:false}),'approx');
});
test('el diálogo de medicación y las confirmaciones se quedan en el dispositivo',()=>{
  assert.equal(C.classify('Clara, ya la tomé').kind,'dose');
  for(const text of ['Ya la tomé','sí','sí enviar alerta','sí ya la tomé','cancelar','no','mis solicitudes'])assert.equal(C.safeCloudText(text),false);
  assert.equal(C.classify('Ya la tomé pero no puedo respirar').kind,'sos');
});
test('el almacén usa la restricción por instante y exige confirmación de la escritura',async()=>{
 const w=vm.createContext({console,navigator:{onLine:true},SocioMedication:M,localStorage:{setItem(){}},setTimeout,clearTimeout});
 w.window=w;
 for(const name of ['config','state-machine','store'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/'+name+'.js'),'utf8'),w);
 const s=w.E360Store,st=s._getState(),rows=[],date=new Date(2025,11,20,13,30);
 let bad=false;
 const q={
   upsert(input,options){
     assert.equal(options.onConflict,'medication_id,scheduled_at');assert.equal(options.ignoreDuplicates,true);
     for(const r of input)rows.push({...r,id:'id'+rows.length});return Promise.resolve({error:null});
   },
   select(){return this;},gte(){return this;},lt(){return this;},eq(){return this;},order(){return {data:rows};},
   update(data){this.values=data;return this;},single(){return bad?{data:null,error:null}:{data:{...rows[0],...this.values}};}
 };
 Object.assign(st,{profile:{id:'demo'},session:{},medications:[m],supabase:{from:()=>q}});
 await s.syncDoseSchedule(date);await s.syncDoseSchedule(date);
 assert.equal(rows.length,8);assert.equal(s.getDosesForDay(date).length,4);
 bad=true;await assert.rejects(s.logDose('id0','tomada'));assert.equal(st.doseLogs[0].status,'pendiente');
 bad=false;await s.logDose('id0','tomada');assert.equal(st.doseLogs[0].status,'tomada');
 await assert.rejects(s.logDose('id0','tomada'));
});
