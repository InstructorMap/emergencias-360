/* El instante completo identifica una toma. La alarma agrupa avisos simultáneos,
   pero cada medicamento mantiene su propia confirmación en dose_logs. */
(function(root){
  'use strict';
  const pad=n=>String(n).padStart(2,'0');
  const key=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
  function times(m){
    return [...new Set((Array.isArray(m.horarios)?m.horarios:[])
      .filter(t=>/^(?:[01]?\d|2[0-3]):[0-5]\d$/.test(t))
      .map(t=>t.padStart(5,'0')))].sort();
  }
  function doses(meds,day=new Date()){
    const rows=[];
    for(const m of meds.filter(m=>m.activo!==false)){
      for(const h of times(m)){
        const at=new Date(day);
        at.setHours(+h.slice(0,2),+h.slice(3),0,0);
        if(+at<(Date.parse(m.createdAt)||0))continue;
        rows.push({medicationId:m.id,scheduledAt:at.toISOString(),hora:h,med:m});
      }
    }
    return rows.sort((a,b)=>a.scheduledAt.localeCompare(b.scheduledAt));
  }
  function match(d,row){
    return d.medicationId===row.medicationId&&Date.parse(d.scheduledAt)===Date.parse(row.scheduledAt);
  }
  function today(meds,logs,day){
    return doses(meds,day).map(row=>{
      const d=logs.find(x=>match(x,row));
      return {...row,...d,confirmed:!!d?.takenAt||['tomada','taken','confirmada','completada'].includes(d?.status)};
    }).filter(d=>d.status!=='cancelada');
  }
  function slots(meds,logs,greeting,now=new Date()){
    const plan=new Map();
    for(const m of meds)for(const h of times(m)){
      const start=Date.parse(m.createdAt)||0;
      const minute=Number(h.slice(0,2))*60+Number(h.slice(3));
      plan.set(h,{minute,start:Math.min(start,plan.get(h)?.start??Infinity)});
    }
    const yesterday=new Date(now);yesterday.setDate(now.getDate()-1);
    for(const day of [yesterday,now]){
      const list=today(meds,logs,day);
      for(const [h,row] of plan){
        const group=list.filter(d=>d.hora===h);
        if(group.length&&group.every(d=>d.confirmed))row.done=key(day);
      }
    }
    if(greeting)for(const h of times({horarios:[greeting]}))
      plan.set('hello',{minute:Number(h.slice(0,2))*60+Number(h.slice(3)),greeting:true});
    return [...plan.values()];
  }
  function verify(plan,result){
    const n=plan.filter(x=>!x.greeting).length;
    if(!result||result.expected!==n+plan.length||result.scheduled!==n||result.followups!==n||
       (n&&!result.enabled)||result.greetings!==plan.length-n)return 'error';
    return !plan.length?'empty':result.exact?'exact':'approx';
  }
  const api={key,times,doses,today,slots,verify,match};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.SocioMedication=api;
})(typeof window==='undefined'?globalThis:window);
