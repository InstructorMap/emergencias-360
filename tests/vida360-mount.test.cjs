// DOM contract smoke: runs even if a Chromium binary is not installed. The separate
// Playwright test verifies actual browser behavior, touch-target interactions and layout.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
class Node {
 constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.style={setProperty(){}};this.dataset={};this.attributes={};this.listeners={};this.className='';this.classList={toggle(){},add(){},remove(){}};this.textContent='';}
 append(...n){this.children.push(...n);}
 prepend(...n){this.children.unshift(...n);}
 replaceChildren(...n){this.children=n;}
 after(){}
 setAttribute(k,v){this.attributes[k]=v;}
 addEventListener(k,f){(this.listeners[k]??=[]).push(f);}
 removeEventListener(k,f){this.listeners[k]=(this.listeners[k]||[]).filter(x=>x!==f);}
 getContext(){return new Proxy({}, {get:(o,k)=>o[k]||(()=>{})});}
 getBoundingClientRect(){return {width:320,height:520};}
}
function sandbox(){
 const document={hidden:false,listeners:{},createElement:tag=>new Node(tag),addEventListener:Node.prototype.addEventListener,removeEventListener:Node.prototype.removeEventListener};
 const ctx=vm.createContext({console,document,Date,Math,JSON,setTimeout,clearTimeout,setInterval,clearInterval,Image:class{constructor(){this.complete=true;this.naturalWidth=200;}}});
 ctx.window=ctx;ctx.globalThis=ctx;
 for(const f of ['vendor/vida360/sudoku','vendor/vida360/wordfind','vendor/vida360/headbreaker','vendor/vida360/adapted','vida360-game-engine','vida360-games']){
  vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../js',f+'.js'),'utf8'),ctx,{filename:f});
 }
 return ctx;
}
test('all games mount and dispose with valid persisted state, including the three levels of the principal games',()=>{
 const ctx=sandbox(),G=ctx.Vida360Games,primary=new Set(['sudoku','words','blocks','solitaire','domino','memory','puzzle','mahjong']);
 for(const [id] of G.titles){
  for(const level of primary.has(id)?[1,2,3]:[1,2]){
   const host=new Node('div');let saved;
   const dispose=G.mount(host,id,()=>{},level,{soundEnabled:()=>false,onSave:session=>{saved=session;}});
   assert.ok(host.children.length>=3,id);assert.ok(G.validate(id,saved.state),id);assert.equal(saved.level,level);
   dispose();assert.equal(host.children.length,0);assert.equal((host.listeners.click||[]).length,0);
   assert.equal((ctx.document.listeners.visibilitychange||[]).length,0);
  }
 }
});
test('old blocks and photo slide states are recognized as incompatible with the new models',()=>{
 const G=sandbox().Vida360Games;
 assert.equal(G.validate('blocks',{board:Array.from({length:10},()=>Array(6).fill(0)),active:{parts:[1,2]}}),false);
 assert.equal(G.validate('puzzle',{n:3,cells:[0,1,2,3,4,5,6,7,-1],photo:'amanecer'}),false);
});
