/* Los tiempos de la voz incluida vienen de las duraciones de la misma
   inferencia que generó el audio. La voz del sistema usa marcas por palabra. */
(function(root){
'use strict';
const base='assets/compania360/avatar/';
const poses={reposo:'neutral',saludo:'sonrisa-suave',escuchando:'escucha-amable',
 alegria:'sonrisa',empatia:'calma',preocupacion:'escucha-atenta',calma:'neutral',despedida:'sonrisa-suave'};
function approximate(word){
 const cues=[[0,'m']];
 let at=0;
 for(const ch of word.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')){
  const shape=/[aeiou]/.test(ch)?(ch==='a'?'a':/[ou]/.test(ch)?'o':'e'):/[bmpv\s,.!?]/.test(ch)?'m':'';
  if(shape&&shape!==cues[cues.length-1][1])cues.push([at,shape]);
  at+=/[.,?!]/.test(ch)?145:/[aeiou]/.test(ch)?78:49;
 }
 cues.push([at,'m']);
 return cues;
}
function mount(box){
 let blinking=0,opening=0,frame=0,mode='reposo',reduced=false,active=false;
 let cues=[],anchor=0,cursor=0,source=null,phrase='',recorded=false;
 const photo=box.querySelector('img'),layers={};
 function layer(name,cls){
  const el=new Image();el.alt='';el.className=cls;el.src=base+name+'.webp';el.draggable=false;
  box.appendChild(el);return el;
 }
 let eyes;
 function prepare(){
  if(eyes)return;
  eyes=layer('parpadeo','emma-eyes');
  for(const shape of ['a','e','o','m'])layers[shape]=layer('boca-'+shape,'emma-mouth');
 }
 function schedule(){
  clearTimeout(blinking);
  if(!active||reduced)return;
  blinking=setTimeout(()=>{
   if(!active||reduced)return;
   box.classList.add('blink');
   opening=setTimeout(()=>{box.classList.remove('blink');schedule();},145);
  },2600+Math.random()*2850);
 }
 function shape(key){
  if(box.dataset.lip===key)return;
  for(const [name,layer] of Object.entries(layers))layer.classList.toggle('on',name===key);
  box.dataset.lip=key;
 }
 function tick(){
  frame=0;
  if(reduced||!active||!cues.length)return;
  const ms=source?source.currentTime*1000:performance.now()-anchor;
  while(cursor>0&&cues[cursor][0]>ms)cursor--;
  while(cursor+1<cues.length&&cues[cursor+1][0]<=ms)cursor++;
  shape(cues[cursor][0]<=ms?cues[cursor][1]:'m');
  if(cursor+1<cues.length)frame=requestAnimationFrame(tick);
 }
 function stop(){
  cancelAnimationFrame(frame);frame=0;source=null;cues=[];cursor=0;recorded=false;phrase='';shape('');
 }
 function play(text,marks,media){
  stop();if(!active||reduced)return;
  phrase=text;recorded=!!marks?.length;source=media||null;
  cues=recorded?marks:approximate(text);anchor=performance.now();tick();
 }
 function position(ms){
  if(recorded&&Number.isFinite(ms)&&ms>=0){
   anchor=performance.now()-ms;
   if(!frame)tick();
  }
 }
 function range(start,end){
  if(recorded||!phrase||!Number.isInteger(start)||start<0||start>=phrase.length)return;
  const word=phrase.slice(start,end>start?end:undefined).split(/\s/)[0];
  if(!word)return;
  cancelAnimationFrame(frame);cursor=0;cues=approximate(word);anchor=performance.now();tick();
 }
 function pose(next,on,still){
  active=on;reduced=still;
  if(next!=='hablando')mode=next;
  if(!active||reduced||next!=='hablando')stop();
  if(!active||reduced){
   clearTimeout(opening);clearTimeout(blinking);blinking=0;box.classList.remove('blink');
  }else{
   prepare();if(!blinking)schedule();
  }
  const name=poses[mode]||'neutral';
  if(photo.getAttribute('src')!==base+name+'.webp')photo.src=base+name+'.webp';
 }
 return {pose,play,range,position,stop};
}
const api={mount,approximate};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.EmmaPresencia=api;
})(typeof window==='undefined'?globalThis:window);
