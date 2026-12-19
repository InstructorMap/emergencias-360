/* Vida 360: motores locales y componentes open source revisados; estados JSON. */
(function(root){
'use strict';
const node=typeof module!=='undefined'&&module.exports;
const A=node?require('./vendor/vida360/adapted.js'):root.Vida360OpenAdapters;
const S=node?require('./vendor/vida360/sudoku.js').sudoku:root.sudoku;
const W=node?require('./vendor/vida360/wordfind.js').wordfind:root.wordfind;
let H=root.headbreaker;
if(node){const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');const ctx={console,Math,setTimeout,clearTimeout};ctx.window=ctx;ctx.globalThis=ctx;vm.runInNewContext(fs.readFileSync(path.join(__dirname,'vendor/vida360/headbreaker.js'),'utf8'),ctx);H=ctx.headbreaker;}

const sh=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
const range=n=>Array.from({length:n},(_,i)=>i);
const pick=a=>a[Math.floor(Math.random()*a.length)];
function countSudoku(input,limit=2){
 const a=[...input];if(a.length!==81||a.some(v=>!Number.isInteger(v)||v<0||v>9))return 0;
 const row=Array(9).fill(0),col=[...row],sq=[...row],box=i=>Math.floor(i/27)*3+Math.floor(i%9/3);
 for(let i=0;i<81;i++)if(a[i]){const r=Math.floor(i/9),c=i%9,b=box(i),bit=1<<a[i];if((row[r]|col[c]|sq[b])&bit)return 0;row[r]|=bit;col[c]|=bit;sq[b]|=bit;}
 let count=0;const solve=()=>{if(count>=limit)return;let best=-1,bits=0,k=10;for(let i=0;i<81;i++)if(!a[i]){const mask=0x3fe&~(row[Math.floor(i/9)]|col[i%9]|sq[box(i)]);let n=0;for(let x=mask;x;x&=x-1)n++;if(!n)return;if(n<k){k=n;best=i;bits=mask;if(n===1)break;}}
 if(best<0){count++;return;}const r=Math.floor(best/9),c=best%9,b=box(best);
 for(let v=1;v<=9&&count<limit;v++){const bit=1<<v;if(!(bits&bit))continue;a[best]=v;row[r]|=bit;col[c]|=bit;sq[b]|=bit;solve();row[r]^=bit;col[c]^=bit;sq[b]^=bit;a[best]=0;}
 };solve();return count;
}
function sudoku(level){
 const clues=[46,39,33][Math.max(0,Math.min(2,level-1))];
 for(let attempt=0;attempt<12;attempt++){
  const puzzle=S.generate(clues),cells=[...puzzle].map(v=>Number(v)||0);
  if(countSudoku(cells)!==1)continue;
  const solved=S.solve(puzzle);
  if(solved)return{cells,given:cells.map(Boolean),solution:[...solved].map(Number)};
 }
 // Independent guaranteed-unique generator remains a fallback for unusually slow/invalid boards.
 const groups=()=>sh([0,1,2]).flatMap(g=>sh([0,1,2]).map(x=>g*3+x)),r=groups(),c=groups(),digits=sh(range(9).map(x=>x+1));const solution=r.flatMap(x=>c.map(y=>digits[(x*3+Math.floor(x/3)+y)%9]));const cells=[...solution];let n=81;for(const i of sh(range(81))){if(n<=clues)break;const v=cells[i];cells[i]=0;if(countSudoku(cells)===1)n--;else cells[i]=v;}return {cells,given:cells.map(Boolean),solution};
}
function sudokuValue(s,i,v){if(!Number.isInteger(i)||i<0||i>=81||s.given[i]||!Number.isInteger(v)||v<0||v>9)return false;s.cells[i]=v;return true;}
const sudokuWon=s=>s.cells.every((x,i)=>x===s.solution[i]);
const wordSets=[
 ['AGUA','SOL','PERA','LUNA','FLOR','PAZ'],['MUSICA','FAMILIA','CAMINO','JARDIN','AMIGOS','SALUD','LIBRO','CIELO'],
 ['VIAJE','MATE','PLAYA','NUBE','DANZA','RIO','ROSA','PATIO'],['PERRO','GATO','CABALLO','OVEJA','LORO','PATO','TORTUGA','CONEJO'],
 ['ARGENTINA','DOLORES','CORDOBA','MENDOZA','SALTA','NEUQUEN','BARILOCHE','ROSARIO','PATAGONIA','TUCUMAN'],
 ['PRIMAVERA','BICICLETA','MARIPOSA','FOTOGRAFIA','GIRASOL','BIBLIOTECA','NATURALEZA','MONTAÑA','CANCION','ORQUESTA']];
function wordSearch(level){
 const n=level===3?12:level===2?10:8,words=level===3?pick(wordSets.slice(4)):level===2?pick(wordSets.slice(1,4)):wordSets[0];
 const orientations=level===1?['horizontal','vertical','diagonal']:W.allOrientations||Object.keys(W.orientations);
 for(let attempt=0;attempt<40;attempt++){
  let puzzle;try{puzzle=W.newPuzzle(words.map(w=>w.toLowerCase()),{height:n,width:n,orientations,fillBlanks:false,maxAttempts:10,maxGridGrowth:0});}catch(_){continue;}
  if(puzzle.length!==n||puzzle.some(r=>r.length!==n))continue;
  const found=W.solve(puzzle,words.map(w=>w.toLowerCase())).found;
  if(found.length!==words.length)continue;
  const placed=found.map(w=>({word:w.word.toUpperCase(),path:range(w.word.length).map(i=>{const q=W.orientations[w.orientation](w.x,w.y,i);return q.y*n+q.x;})}));
  if(level===1){const type=new Set(placed.map(o=>{const a=o.path[0],b=o.path.at(-1);return Math.floor(a/n)===Math.floor(b/n)?'h':a%n===b%n?'v':'d';}));if(type.size<3)continue;}
  const cells=puzzle.flat().map(x=>x?String(x).toUpperCase():pick('ABCDEFGHIJKLMNÑOPQRSTUVWXYZ'.split('')));
  return{n,cells,words:placed,found:[]};
 }
 throw Error('No se pudo crear la sopa');
}
function line(n,a,b){if(!Number.isInteger(a)||!Number.isInteger(b)||a<0||b<0||a>=n*n||b>=n*n)return[];const dr=Math.floor(b/n)-Math.floor(a/n),dc=b%n-a%n;if(dr&&dc&&Math.abs(dr)!==Math.abs(dc))return[];const len=Math.max(Math.abs(dr),Math.abs(dc))+1;return range(len).map(i=>a+i*(Math.sign(dr)*n+Math.sign(dc)));}
function wordFind(s,a,b){const path=line(s.n,a,b),text=path.map(i=>s.cells[i]).join(''),w=s.words.find(o=>o.word===text||o.word===[...text].reverse().join(''));if(!w||s.found.some(x=>x.word===w.word))return false;s.found.push({word:w.word,path});return true;}
const images=['hidratacion','pasos','medicacion','familia','logros','llamar','compania','lectura','amanecer','musica','mi-dia','privacidad'];
function memory(level){const icons=sh(images).slice(0,level===3?10:level===2?8:6);return{cards:sh([...icons,...icons]),matched:[],open:[],moves:0};}
function memoryFlip(s,i){if(!Number.isInteger(i)||i<0||i>=s.cards.length||s.open.length>=2||s.open.includes(i)||s.matched.includes(i))return'locked';s.open.push(i);if(s.open.length===1)return'open';s.moves=(s.moves||0)+1;if(A.memoryPair(s.cards,s.open)){s.matched.push(...s.open);s.open=[];return'match';}return'different';}
function memoryHide(s){if(s.open.length===2)s.open=[];}
// Headbreaker Manufacturer generates real complementary tabs and slots. The separate
// tap/drag renderer is designed for low-vision users and keeps a serializable state.
function puzzle(level){
 const n=[2,3,4][Math.max(0,Math.min(2,level-1))],m=new H.Manufacturer();
 m.withDimensions(n,n);m.withInsertsGenerator(H.generators.random);
 const pieces=Array.from(m.build().pieces,part=>H.Structure.serialize(part));
 return {n,pieces,placed:[],order:sh(range(n*n)),photo:pick(['amanecer','actividad','familia','lectura']),moves:0};
}
function puzzlePlace(s,piece,slot){if(!Number.isInteger(piece)||piece<0||piece>=s.n*s.n||piece!==slot||s.placed.includes(piece))return false;s.placed.push(piece);s.moves=(s.moves||0)+1;return true;}
const puzzleWon=s=>s.placed.length===s.n*s.n;
function domino(level=1){const deck=[];for(let a=0;a<=6;a++)for(let b=a;b<=6;b++)deck.push([a,b]);const d=sh(deck);return{human:d.slice(0,7),bot:d.slice(7,14),stock:d.slice(14),chain:[],turn:'human',result:null,passes:0,level,moves:0};}
function dominoSides(s,t){if(!t||s.result)return[];if(!s.chain.length)return['right'];let left=s.chain[0][0],right=s.chain.at(-1)[1];return [...(t.includes(left)?['left']:[]),...(t.includes(right)?['right']:[])];}
const pips=hand=>hand.reduce((n,t)=>n+t[0]+t[1],0);
function dominoFinish(s){if(!s.human.length)s.result='human';else if(!s.bot.length)s.result='bot';else if(s.passes>=2)s.result=pips(s.human)===pips(s.bot)?'draw':pips(s.human)<pips(s.bot)?'human':'bot';}
function place(s,who,i,side){const t=s[who][i];if(s.turn!==who||!dominoSides(s,t).includes(side))return false;const [a,b]=s[who].splice(i,1)[0];if(!s.chain.length)s.chain.push([a,b]);else if(side==='left'){const end=s.chain[0][0];s.chain.unshift(b===end?[a,b]:[b,a]);}else{const end=s.chain.at(-1)[1];s.chain.push(a===end?[a,b]:[b,a]);}s.passes=0;dominoFinish(s);if(!s.result)s.turn=who==='human'?'bot':'human';return true;}
function dominoBot(s){
 if(s.result||s.turn!=='bot')return;
 let plays=A.dominoOptions(s.bot,s.chain);
 while(!plays.length&&s.stock.length){s.bot.push(s.stock.pop());plays=A.dominoOptions(s.bot,s.chain);}
 if(plays.length){const value=move=>{const t=s.bot[move.index],base=pips([t]);if(s.level!==3||!s.chain.length)return base;const end=move.side==='left'?s.chain[0][0]:s.chain.at(-1)[1];const next=t[0]===end?t[1]:t[0];return base+3*s.bot.filter((x,i)=>i!==move.index&&x.includes(next)).length;};const selected=s.level>=2?plays.sort((a,b)=>value(b)-value(a))[0]:pick(plays);place(s,'bot',selected.index,selected.side);}
 else{s.passes++;dominoFinish(s);if(!s.result)s.turn='human';}
}
function dominoPlay(s,i,side){if(!place(s,'human',i,side))return false;s.moves=(s.moves||0)+1;dominoBot(s);return true;}
function dominoDraw(s){if(s.result||s.turn!=='human'||s.human.some(t=>dominoSides(s,t).length))return false;if(s.stock.length)s.human.push(s.stock.pop());else{s.passes++;dominoFinish(s);if(!s.result){s.turn='bot';dominoBot(s);}}return true;}
const suits=['S','H','D','C'],red=c=>c.suit==='H'||c.suit==='D';
function solitaire(level=1){const deck=sh(suits.flatMap(suit=>range(13).map(i=>({rank:i+1,suit,up:false}))));const tableau=range(7).map(i=>{const cards=deck.splice(0,i+1);cards.at(-1).up=true;return cards;});return{tableau,stock:deck,waste:[],foundations:{S:[],H:[],D:[],C:[]},level,undo:[]};}
function solState(s){return JSON.parse(JSON.stringify({tableau:s.tableau,stock:s.stock,waste:s.waste,foundations:s.foundations}));}
function solRemember(s,prev){(s.undo??=[]).push(prev);if(s.undo.length>12)s.undo.shift();}
function solUndo(s){const prev=s.undo?.pop();if(!prev)return false;Object.assign(s,prev);return true;}
function solDraw(s){const prev=solState(s);if(s.stock.length){const n=s.level===3?3:1;for(let i=0;i<n&&s.stock.length;i++){const c=s.stock.pop();c.up=true;s.waste.push(c);}solRemember(s,prev);return true;}if(!s.waste.length)return false;s.stock=s.waste.reverse().map(c=>({...c,up:false}));s.waste=[];solRemember(s,prev);return true;}
const descRun=a=>a.length&&a.every((c,i)=>c.up&&(!i||a[i-1].rank===c.rank+1&&red(a[i-1])!==red(c)));
function solMove(s,from,to){const prev=solState(s);if(!from||!to||from.zone===to.zone&&from.col===to.col&&from.suit===to.suit)return false;let source,index;
 if(from.zone==='tableau'){source=s.tableau[from.col];index=from.index;}else if(from.zone==='waste'){source=s.waste;index=source.length-1;}else if(from.zone==='foundation'){source=s.foundations[from.suit];index=source?.length-1;}if(!source||!Number.isInteger(index)||index<0||index>=source.length)return false;const cards=source.slice(index);if(!descRun(cards))return false;
 if(to.zone==='tableau'){const dest=s.tableau[to.col];if(!dest)return false;const top=dest.at(-1);if(!A.canTableau(cards[0],dest))return false;dest.push(...cards);}
 else if(to.zone==='foundation'){const dest=s.foundations[to.suit];if(!dest||cards.length!==1||!A.canFoundation(cards[0],to.suit,dest))return false;dest.push(cards[0]);}else return false;source.splice(index);if(from.zone==='tableau'&&source.length)source.at(-1).up=true;solRemember(s,prev);return true;}
function solHint(s){
 const sources=[];if(s.waste.length)sources.push([{zone:'waste'},[s.waste.at(-1)]]);
 s.tableau.forEach((col,i)=>col.forEach((card,j)=>{if(card.up&&descRun(col.slice(j)))sources.push([{zone:'tableau',col:i,index:j},col.slice(j)]);}));
 for(const [origin,cards] of sources)if(cards.length===1&&A.canFoundation(cards[0],cards[0].suit,s.foundations[cards[0].suit]))return {from:origin,to:{zone:'foundation',suit:cards[0].suit}};
 for(const [origin,cards] of sources)for(let i=0;i<7;i++)if(!(origin.zone==='tableau'&&origin.col===i)&&A.canTableau(cards[0],s.tableau[i])){if(!s.tableau[i].length&&origin.zone==='tableau'&&origin.index===0)continue;return {from:origin,to:{zone:'tableau',col:i}};}
 return null;
}
const solWon=s=>Object.values(s.foundations).reduce((n,a)=>n+a.length,0)===52;
// Original Bloques 360 design: board 7 x 12, mixed 2/3/5-square pieces, no
// proprietary assets or standard commercial game's piece set. Matrix mechanics from Mimstris.
const blockShapes=[[[1,1]],[[1,0],[1,1]],[[1,1,1]],[[1,1,1],[0,1,0],[0,1,0]],[[1,1,0],[0,1,0],[0,1,1]],[[1,1,1],[1,0,1]]];
function newBlock(level){const list=level===1?blockShapes.slice(0,4):blockShapes;const v=1+Math.floor(Math.random()*5);return pick(list).map(row=>row.map(c=>c*v));}
function blocks(level=1){const s={board:range(12).map(()=>Array(7).fill(0)),score:0,rows:0,target:[5,9,14][Math.max(0,Math.min(2,level-1))],level,active:null,next:newBlock(level),lost:false,won:false};blockSpawn(s);return s;}
function blockSpawn(s){s.active={x:Math.floor((7-s.next[0].length)/2),y:0,matrix:s.next};s.next=newBlock(s.level);if(!blockFits(s,s.active))s.lost=true;}
function blockCoords(a){return a.matrix.flatMap((row,y)=>row.flatMap((v,x)=>v?[[a.x+x,a.y+y,v]]:[]));}
function blockFits(s,a){return !A.collision(s.board,a.matrix,a.x,a.y);}
function blockMove(s,d){if(s.lost||s.won||![-1,1].includes(d))return false;const a={...s.active,x:s.active.x+d};if(!blockFits(s,a))return false;s.active=a;return true;}
function blockRotate(s){if(s.lost||s.won)return false;for(const dx of [0,-1,1,-2,2]){const a={...s.active,x:s.active.x+dx,matrix:A.rotate(s.active.matrix)};if(blockFits(s,a)){s.active=a;return true;}}return false;}
function blockClear(b){const indices=A.fullRows(b);if(!indices.length)return 0;const rows=b.filter((_,i)=>!indices.includes(i));b.splice(0,b.length,...range(indices.length).map(()=>Array(b[0].length).fill(0)),...rows);return indices.length;}
function blockLock(s){blockCoords(s.active).forEach(([x,y,v])=>s.board[y][x]=v);const rows=blockClear(s.board);s.rows+=rows;s.score+=10+rows*120+rows*rows*25;if(s.rows>=s.target)s.won=true;else blockSpawn(s);}
function blockStep(s){if(s.lost||s.won)return false;const a={...s.active,y:s.active.y+1};if(blockFits(s,a))s.active=a;else blockLock(s);return true;}
function blockDrop(s){if(s.lost||s.won)return false;while(blockFits(s,{...s.active,y:s.active.y+1}))s.active.y++;blockLock(s);return true;}
// Original traditional crosswords with verified intersections.
const layouts=[
 [{answer:'CAMINO',r:3,c:0,d:'h',clue:'Vía para llegar a un lugar'},{answer:'CASA',r:3,c:0,d:'v',clue:'Lugar donde vivimos'},{answer:'MATE',r:3,c:2,d:'v',clue:'Infusión tradicional argentina'},{answer:'NUBE',r:3,c:4,d:'v',clue:'Masa de gotitas en el cielo'},{answer:'SET',r:5,c:0,d:'h',clue:'Una parte de un partido de tenis'},{answer:'BOLA',r:5,c:4,d:'h',clue:'Objeto redondo que rueda'}],
 [{answer:'JARDIN',r:3,c:0,d:'h',clue:'Espacio con plantas y flores, sin tilde'},{answer:'JARRA',r:3,c:0,d:'v',clue:'Recipiente para servir agua'},{answer:'RIO',r:3,c:2,d:'v',clue:'Corriente natural de agua, sin tilde'},{answer:'ISLA',r:3,c:4,d:'v',clue:'Tierra rodeada de agua'},{answer:'ASI',r:4,c:0,d:'h',clue:'De esta manera, sin tilde'},{answer:'ARCO',r:6,c:4,d:'h',clue:'Portería de fútbol'}]
];
function crossword(level){const n=8,template=layouts[level===2?1:0],solution=Array(n*n).fill(''),clues=template.map((x,id)=>({...x,id,path:range(x.answer.length).map(i=>(x.r+(x.d==='v'?i:0))*n+x.c+(x.d==='h'?i:0))}));for(const clue of clues)clue.path.forEach((i,k)=>{if(solution[i]&&solution[i]!==clue.answer[k])throw Error('Cruce incorrecto');solution[i]=clue.answer[k];});return{n,solution,cells:solution.map(x=>x?'':null),clues};}
function crossFill(s,id,text){const clue=s.clues.find(x=>x.id===id);text=String(text).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-ZÑ]/g,'');if(!clue||text.length!==clue.path.length)return false;clue.path.forEach((i,k)=>s.cells[i]=text[k]);return true;}
const crossWon=s=>s.solution.every((x,i)=>!x||x===s.cells[i]);
const mahSymbols=['一','二','三','四','五','六','七','八','九','東','南','西','北','中','發','白'];
function mahjongOpen(s,id){const t=s.tiles.find(x=>x.id===id);if(!t||t.removed)return false;const live=s.tiles.filter(x=>!x.removed);return !A.stoneBlocked(live.filter(x=>x.x===t.x&&x.y===t.y&&x.z>t.z),live.filter(x=>x.z===t.z&&x.y===t.y&&x.x===t.x-1),live.filter(x=>x.z===t.z&&x.y===t.y&&x.x===t.x+1));}
function mahjongHints(s){const free=s.tiles.filter(t=>mahjongOpen(s,t.id));return free.flatMap((a,i)=>free.slice(i+1).filter(b=>a.symbol===b.symbol).map(b=>[a.id,b.id]));}
function mahjongOnce(level){const cols=level>=2?6:4,tiles=[];for(let y=0;y<4;y++)for(let x=0;x<cols;x++)tiles.push({id:tiles.length,x,y,z:0,removed:false});if(level>=2)for(const [x,y] of [[2,1],[3,1],[2,2],[3,2]])tiles.push({id:tiles.length,x,y,z:1,removed:false});if(level===3)for(const [x,y] of [[2,1],[3,1],[2,2],[3,2]])tiles.push({id:tiles.length,x,y,z:2,removed:false});const s={tiles,solution:[],undo:[]};const sy=sh(mahSymbols);
 for(let k=0;k<tiles.length/2;k++){const legal=sh(tiles.filter(t=>mahjongOpen(s,t.id)));if(legal.length<2)throw Error('Tablero de mahjong bloqueado');let [a,b]=legal;a.removed=b.removed=true;a.symbol=b.symbol=sy[k%sy.length];s.solution.push([a.id,b.id]);}tiles.forEach(t=>t.removed=false);return s;}
function mahjong(level){for(let i=0;i<50;i++){try{return mahjongOnce(level);}catch(_){}}return mahjongOnce(1);}
function mahjongMatch(s,a,b){const x=s.tiles.find(t=>t.id===a),y=s.tiles.find(t=>t.id===b);if(a===b||!x||!y||x.symbol!==y.symbol||!mahjongOpen(s,a)||!mahjongOpen(s,b))return false;x.removed=y.removed=true;(s.undo??=[]).push([a,b]);return true;}
function mahjongUndo(s){const pair=s.undo?.pop();if(!pair)return false;for(const id of pair)s.tiles.find(t=>t.id===id).removed=false;return true;}
function differences(level){const a=sh(images).slice(0,9),b=[...a],idx=sh(range(9)).slice(0,level===2?4:3);idx.forEach(i=>b[i]=pick(images.filter(x=>x!==a[i])));return{a,b,found:[],target:idx.length};}
function differenceFind(s,i){if(i<0||i>=s.a.length||s.a[i]===s.b[i]||s.found.includes(i))return false;s.found.push(i);return true;}
const api={sh,sudoku,countSudoku,sudokuValue,sudokuWon,wordSearch,wordFind,line,memory,memoryFlip,memoryHide,puzzle,puzzlePlace,puzzleWon,domino,dominoSides,dominoPlay,dominoDraw,solitaire,solDraw,solMove,solWon,solUndo,solHint,blocks,blockCoords,blockMove,blockRotate,blockStep,blockDrop,blockClear,crossword,crossFill,crossWon,mahjong,mahjongOpen,mahjongMatch,mahjongHints,mahjongUndo,differences,differenceFind};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Vida360GameEngine=api;
})(typeof window==='undefined'?globalThis:window);
