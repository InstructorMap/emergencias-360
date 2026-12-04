(function(){
'use strict';
let ctx=null,volume=.45,last=new Map();
const patterns={recognized:[[1040,100],[1320,150]],ready:[[660,90],[880,110]],incoming:[[740,80],[740,80]],end:[[660,80],[440,100]],error:[[260,110],[260,110],[220,150]],lost:[[330,160],[220,220]],restored:[[440,80],[660,80],[880,110]],saved:[[880,65],[1040,80]]};
async function unlock(){try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return false;ctx=ctx||new C();if(ctx.state!=='running')await ctx.resume();return ctx.state==='running';}catch{return false;}}
function play(name){if(!ctx||ctx.state!=='running'||!patterns[name])return false;const now=performance.now();if(now-(last.get(name)||-10000)<350)return false;last.set(name,now);let t=ctx.currentTime+.015;for(const [hz,ms] of patterns[name]){const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=hz;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(volume*.16,t+.008);g.gain.linearRampToValueAtTime(0,t+ms/1000);o.connect(g);g.connect(ctx.destination);o.start(t);o.stop(t+ms/1000+.01);t+=ms/1000+.065;}return true;}
window.E360RadioSound={unlock,play,setVolume:v=>{volume=Math.max(0,Math.min(1,Number(v)||0));}};
document.addEventListener('pointerdown',()=>{void unlock();},{capture:true,passive:true});
window.addEventListener('e360-radio-error',()=>play('error'));
window.addEventListener('offline',()=>play('lost'));
window.addEventListener('e360-guardia-radio-interrupted',()=>play('lost'));
})();