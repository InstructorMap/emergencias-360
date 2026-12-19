/* Vida 360 — utilidades y estado local, sin red ni datos de ejemplo. */
(function(root){
  'use strict';
  const key = date => [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-');
  const times = value => [...new Set(String(value||'').split(/[\s,;]+/).filter(x=>/^([01]\d|2[0-3]):[0-5]\d$/.test(x)))].sort().slice(0,8);
  const goal = (value,max) => Number.isInteger(Number(value)) && Number(value)>0 && Number(value)<=max ? Number(value) : null;
  const shuffle = source => {const list=[...source]; for(let i=list.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1)); [list[i],list[j]]=[list[j],list[i]];}return list;};
  const blank = () => ({preferences:{stepGoal:null,gameGoal:null,waterTimes:[],moodTime:'',notifications:false},days:{}});
  const day = (state,date=new Date()) => {
    const k=key(date);
    if(!state.days[k])state.days[k]={mood:null,water:[],games:[],steps:null,stepGoal:state.preferences.stepGoal,gameGoal:state.preferences.gameGoal,waterTimes:[...state.preferences.waterTimes]};
    return state.days[k];
  };
  const recordGame=(d,id)=>{if(!d.games.includes(id))d.games.push(id);};
  const recordWater=(d,time)=>{if(!d.waterTimes.includes(time))return false;if(!d.water.includes(time))d.water.push(time);return true;};
  const updateGoals=(state,p,date=new Date())=>{state.preferences={...state.preferences,...p};const d=day(state,date);d.stepGoal=p.stepGoal;d.gameGoal=p.gameGoal;d.waterTimes=[...p.waterTimes];d.water=d.water.filter(x=>d.waterTimes.includes(x));};
  const api={key,times,goal,shuffle,blank,day,recordGame,recordWater,updateGoals};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Vida360Core=api;
})(typeof window==='undefined'?globalThis:window);
