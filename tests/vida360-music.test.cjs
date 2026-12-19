const {test}=require('node:test'),assert=require('node:assert/strict');
const M=require('../js/vida360-music.js');
function harness(){
 const calls=[],audio={currentTime:0,play(){calls.push('play');return Promise.resolve();},pause(){calls.push('pause');}};
 const m=M.create({makeAudio:()=>audio});return {m,audio,calls};
}
test('music only starts upon entry to games and pauses when leaving',async()=>{
 const {m,audio,calls}=harness();assert.equal(m.active,false);assert.equal(await m.resume(),false);
 await m.enter();assert.equal(m.status(),'playing');assert.equal(audio.loop,true);assert.equal(audio.volume,.18);
 await m.setQuiet(false);assert.equal(calls.filter(x=>x==='play').length,1);
 m.leave({reset:true});assert.equal(m.active,false);assert.equal(audio.currentTime,0);assert.equal(calls.at(-1),'pause');
});
test('disabled preference persists; interruption requires conscious resume',async()=>{
 const {m,calls}=harness();await m.enter(false);assert.equal(calls.length,0);assert.equal(m.status(),'off');
 await m.setEnabled(true);assert.equal(m.status(),'playing');m.interrupt();assert.equal(m.status(),'paused');
 await m.setQuiet(false);assert.equal(m.status(),'paused');await m.resume();assert.equal(m.status(),'playing');
 await m.setEnabled(false);assert.equal(m.status(),'off');assert.equal(calls.at(-1),'pause');
 m.leave();await m.enter(false);assert.equal(m.status(),'off');
});
test('quiet memory musical mode pauses, then resumes only when permitted',async()=>{
 const {m,calls}=harness();await m.enter();await m.setQuiet(true);assert.equal(m.status(),'quiet');assert.equal(calls.at(-1),'pause');
 await m.setQuiet(false);assert.equal(m.status(),'playing');m.interrupt();await m.setQuiet(true);await m.setQuiet(false);assert.equal(m.status(),'paused');
});
test('leaving before pending media starts cannot restart playback',async()=>{
 let finish,calls=[];const m=M.create({makeAudio:()=>({play(){return new Promise(r=>finish=r);},pause(){calls.push('pause');}})});
 const p=m.enter();assert.equal(m.status(),'loading');m.leave();finish();assert.equal(await p,false);assert.equal(m.active,false);assert.equal(calls.at(-1),'pause');
});
test('media playback failure is nonfatal',async()=>{
 const m=M.create({makeAudio:()=>({play(){return Promise.reject(Error('blocked'));},pause(){}})});
 assert.equal(await m.enter(),false);assert.equal(m.status(),'paused');
});
test('local instrumental asset is present and within resource budget',()=>{
 const fs=require('node:fs'),path=require('node:path');const b=fs.readFileSync(path.join(__dirname,'../',M.TRACK));assert.ok(b.length>20000&&b.length<400000);assert.equal(b.subarray(0,3).toString(),'ID3');
});
