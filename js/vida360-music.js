/* Música recreativa local. Nunca tiene prioridad sobre avisos ni asistencia. */
(function(root){
'use strict';
const TRACK='assets/vida360/calma.mp3';
function create({makeAudio=()=>new Audio(TRACK),onChange=()=>{}}={}){
 let audio=null,eligible=false,enabled=true,quiet=false,interrupted=false,playing=false,pending=false,version=0;
 const status=()=>!enabled?'off':quiet?'quiet':playing?'playing':pending?'loading':eligible?'paused':'idle';
 const emit=()=>onChange(status());
 function pause({reset=false}={}){
  version++;pending=false;playing=false;
  if(audio){try{audio.pause();if(reset)audio.currentTime=0;}catch(_){}}
  emit();
 }
 function allowed(){return eligible&&enabled&&!quiet&&!interrupted;}
 function start(){
  if(!allowed()||playing||pending){emit();return Promise.resolve(false);}
  if(!audio){try{audio=makeAudio();audio.loop=true;audio.preload='none';audio.volume=.18;}catch(_){emit();return Promise.resolve(false);}}
  const token=++version;pending=true;emit();
  let attempt;try{attempt=audio.play();}catch(_){pending=false;emit();return Promise.resolve(false);}
  return Promise.resolve(attempt).then(()=>{
   if(token!==version){if(!allowed())try{audio?.pause();}catch(_){}return false;}
   pending=false;
   if(!allowed()){try{audio.pause();}catch(_){}emit();return false;}
   playing=true;emit();return true;
  },()=>{if(token===version){pending=false;playing=false;emit();}return false;});
 }
 return {
  status,
  enter(preference=true){
   if(eligible){enabled=preference!==false;if(!enabled)pause();return Promise.resolve(false);}
   eligible=true;enabled=preference!==false;quiet=false;interrupted=false;
   return start();
  },
  leave({reset=false}={}){eligible=false;quiet=false;interrupted=false;pause({reset});},
  setEnabled(value){enabled=!!value;if(!enabled){pause();return Promise.resolve(false);}interrupted=false;return start();},
  setQuiet(value){quiet=!!value;if(quiet){pause();return Promise.resolve(false);}return start();},
  interrupt(){interrupted=true;pause();},
  resume(){interrupted=false;return start();},
  get enabled(){return enabled;},
  get active(){return eligible;}
 };
}
const api={create,TRACK};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Vida360Music=api;
})(typeof window==='undefined'?globalThis:window);
