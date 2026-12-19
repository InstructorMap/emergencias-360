/* Vida 360: motores originales, sin dependencias, persistibles por JSON. */
(function(root){
'use strict';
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
function sudoku(level){const groups=()=>sh([0,1,2]).flatMap(g=>sh([0,1,2]).map(x=>g*3+x)),r=groups(),c=groups(),digits=sh(range(9).map(x=>x+1));const solution=r.flatMap(x=>c.map(y=>digits[(x*3+Math.floor(x/3)+y)%9]));const cells=[...solution],target=level===2?34:42;let n=81;for(const i of sh(range(81))){if(n<=target)break;const v=cells[i];cells[i]=0;if(countSudoku(cells)===1)n--;else cells[i]=v;}return {cells,given:cells.map(Boolean),solution};}
function sudokuValue(s,i,v){if(!Number.isInteger(i)||i<0||i>=81||s.given[i]||!Number.isInteger(v)||v<0||v>9)return false;s.cells[i]=v;return true;}
const sudokuWon=s=>s.cells.every((x,i)=>x===s.solution[i]);
const wordSets=[['AGUA','SOL','PERA','LUNA','FLOR','PAZ'],['MUSICA','FAMILIA','CAMINO','JARDIN','AMIGOS','SALUD','LIBRO','CIELO'],['VIAJE','MATE','PLAYA','NUBE','DANZA','RIO','ROSA','PATIO']];
function wordSearch(level){const n=level===2?10:8,words=level===2?pick(wordSets.slice(1)):wordSets[0],dirs=[[0,1],[1,0],[1,1],[0,-1],[-1,0],[-1,-1],[1,-1],[-1,1]];
 for(let attempt=0;attempt<60;attempt++){const cells=Array(n*n).fill(''),placed=[];for(let j=0;j<words.length;j++){const word=words[j];const choices=[];for(const [dr,dc] of j<3?[dirs[j]]:sh(dirs))for(let r=0;r<n;r++)for(let c=0;c<n;c++){const path=range(word.length).map(k=>[r+k*dr,c+k*dc]);if(path.some(([x,y])=>x<0||y<0||x>=n||y>=n))continue;const p=path.map(([x,y])=>x*n+y);if(p.every((i,k)=>!cells[i]||cells[i]===word[k]))choices.push(p);}if(!choices.length)break;const path=pick(choices);path.forEach((i,k)=>cells[i]=word[k]);placed.push({word,path});}
 if(placed.length===words.length)return{n,cells:cells.map(x=>x||pick('ABCDEFGHIJKLMNÑOPQRSTUVWXYZ'.split(''))),words:placed,found:[]};}throw Error('No se pudo crear la sopa');
}
function line(n,a,b){if(!Number.isInteger(a)||!Number.isInteger(b)||a<0||b<0||a>=n*n||b>=n*n)return[];const dr=Math.floor(b/n)-Math.floor(a/n),dc=b%n-a%n;if(dr&&dc&&Math.abs(dr)!==Math.abs(dc))return[];const len=Math.max(Math.abs(dr),Math.abs(dc))+1;return range(len).map(i=>a+i*(Math.sign(dr)*n+Math.sign(dc)));}
function wordFind(s,a,b){const path=line(s.n,a,b),text=path.map(i=>s.cells[i]).join(''),w=s.words.find(o=>o.word===text||o.word===[...text].reverse().join(''));if(!w||s.found.some(x=>x.word===w.word))return false;s.found.push({word:w.word,path});return true;}
const images=['hidratacion','pasos','medicacion','familia','logros','llamar','compania','lectura','amanecer','musica','mi-dia','privacidad'];
function memory(level){const icons=sh(images).slice(0,level===2?8:6);return{cards:sh([...icons,...icons]),matched:[],open:[]};}
function memoryFlip(s,i){if(!Number.isInteger(i)||i<0||i>=s.cards.length||s.open.length>=2||s.open.includes(i)||s.matched.includes(i))return'locked';s.open.push(i);if(s.open.length===1)return'open';if(s.cards[s.open[0]]===s.cards[s.open[1]]){s.matched.push(...s.open);s.open=[];return'match';}return'different';}
function memoryHide(s){if(s.open.length===2)s.open=[];}
const adjacent=(n,a,b)=>Math.abs(Math.floor(a/n)-Math.floor(b/n))+Math.abs(a%n-b%n)===1;
function slide(s,i){const z=s.cells.indexOf(-1);if(!adjacent(s.n,i,z)||i<0||i>=s.cells.length)return false;[s.cells[i],s.cells[z]]=[s.cells[z],s.cells[i]];return true;}
const puzzleWon=s=>s.cells.every((x,i)=>x===(i===s.cells.length-1?-1:i));
function puzzle(level){const n=level===2?4:3,s={n,cells:range(n*n),photo:pick(['amanecer','actividad','familia','lectura'])};s.cells[n*n-1]=-1;let prev=-1;for(let i=0;i<(n===3?26:60);i++){let z=s.cells.indexOf(-1),next=pick(range(n*n).filter(x=>x!==prev&&adjacent(n,x,z)));slide(s,next);prev=z;}if(puzzleWon(s))slide(s,n*n-2);return s;}
function domino(){const deck=[];for(let a=0;a<=6;a++)for(let b=a;b<=6;b++)deck.push([a,b]);const d=sh(deck);return{human:d.slice(0,7),bot:d.slice(7,14),stock:d.slice(14),chain:[],turn:'human',result:null,passes:0};}
function dominoSides(s,t){if(!t||s.result)return[];if(!s.chain.length)return['right'];let left=s.chain[0][0],right=s.chain.at(-1)[1];return [...(t.includes(left)?['left']:[]),...(t.includes(right)?['right']:[])];}
const pips=hand=>hand.reduce((n,t)=>n+t[0]+t[1],0);
function dominoFinish(s){if(!s.human.length)s.result='human';else if(!s.bot.length)s.result='bot';else if(s.passes>=2)s.result=pips(s.human)===pips(s.bot)?'draw':pips(s.human)<pips(s.bot)?'human':'bot';}
function place(s,who,i,side){const t=s[who][i];if(s.turn!==who||!dominoSides(s,t).includes(side))return false;const [a,b]=s[who].splice(i,1)[0];if(!s.chain.length)s.chain.push([a,b]);else if(side==='left'){const end=s.chain[0][0];s.chain.unshift(b===end?[a,b]:[b,a]);}else{const end=s.chain.at(-1)[1];s.chain.push(a===end?[a,b]:[b,a]);}s.passes=0;dominoFinish(s);if(!s.result)s.turn=who==='human'?'bot':'human';return true;}
function dominoBot(s){if(s.result||s.turn!=='bot')return;let i=s.bot.findIndex(t=>dominoSides(s,t).length);while(i<0&&s.stock.length){s.bot.push(s.stock.pop());i=s.bot.findIndex(t=>dominoSides(s,t).length);}if(i>=0)place(s,'bot',i,dominoSides(s,s.bot[i])[0]);else{s.passes++;dominoFinish(s);if(!s.result)s.turn='human';}}
function dominoPlay(s,i,side){if(!place(s,'human',i,side))return false;dominoBot(s);return true;}
function dominoDraw(s){if(s.result||s.turn!=='human'||s.human.some(t=>dominoSides(s,t).length))return false;if(s.stock.length)s.human.push(s.stock.pop());else{s.passes++;dominoFinish(s);if(!s.result){s.turn='bot';dominoBot(s);}}return true;}
const suits=['S','H','D','C'],red=c=>c.suit==='H'||c.suit==='D';
function solitaire(){const deck=sh(suits.flatMap(suit=>range(13).map(i=>({rank:i+1,suit,up:false}))));const tableau=range(7).map(i=>{const cards=deck.splice(0,i+1);cards.at(-1).up=true;return cards;});return{tableau,stock:deck,waste:[],foundations:{S:[],H:[],D:[],C:[]}};}
function solDraw(s){if(s.stock.length){const c=s.stock.pop();c.up=true;s.waste.push(c);return true;}if(!s.waste.length)return false;s.stock=s.waste.reverse().map(c=>({...c,up:false}));s.waste=[];return true;}
const descRun=a=>a.length&&a.every((c,i)=>c.up&&(!i||a[i-1].rank===c.rank+1&&red(a[i-1])!==red(c)));
function solMove(s,from,to){if(!from||!to||from.zone===to.zone&&from.col===to.col&&from.suit===to.suit)return false;let source,index;
 if(from.zone==='tableau'){source=s.tableau[from.col];index=from.index;}else if(from.zone==='waste'){source=s.waste;index=source.length-1;}else if(from.zone==='foundation'){source=s.foundations[from.suit];index=source?.length-1;}if(!source||!Number.isInteger(index)||index<0||index>=source.length)return false;const cards=source.slice(index);if(!descRun(cards))return false;
 if(to.zone==='tableau'){const dest=s.tableau[to.col];if(!dest)return false;const top=dest.at(-1);if(top?(!top.up||top.rank!==cards[0].rank+1||red(top)===red(cards[0])):cards[0].rank!==13)return false;dest.push(...cards);}
 else if(to.zone==='foundation'){const dest=s.foundations[to.suit];if(!dest||cards.length!==1||cards[0].suit!==to.suit||cards[0].rank!==dest.length+1)return false;dest.push(cards[0]);}else return false;source.splice(index);if(from.zone==='tableau'&&source.length)source.at(-1).up=true;return true;}
const solWon=s=>Object.values(s.foundations).reduce((n,a)=>n+a.length,0)===52;
const blockOffsets=[[0,1],[-1,0],[0,-1],[1,0]];
function blocks(level){const s={board:range(10).map(()=>Array(6).fill(0)),score:0,target:level===2?24:12,level,active:null,lost:false,won:false};blockSpawn(s);return s;}
function blockSpawn(s){s.active={x:2,y:0,dir:0,parts:[1+Math.floor(Math.random()*4),1+Math.floor(Math.random()*4)]};if(!blockFits(s,s.active))s.lost=true;}
function blockCoords(a){const[dx,dy]=blockOffsets[a.dir];return [[a.x,a.y],[a.x+dx,a.y+dy]];}
function blockFits(s,a){return blockCoords(a).every(([x,y])=>x>=0&&x<6&&y>=0&&y<10&&!s.board[y][x]);}
function blockMove(s,d){if(s.lost||s.won||![-1,1].includes(d))return false;const a={...s.active,x:s.active.x+d};if(!blockFits(s,a))return false;s.active=a;return true;}
function blockRotate(s){if(s.lost||s.won)return false;for(const dx of [0,-1,1]){const a={...s.active,x:s.active.x+dx,dir:(s.active.dir+1)%4};if(blockFits(s,a)){s.active=a;return true;}}return false;}
function gravity(b){for(let x=0;x<b[0].length;x++){const a=b.map(r=>r[x]).filter(Boolean);for(let y=b.length-1;y>=0;y--)b[y][x]=a.pop()||0;}}
function blockClear(b){let total=0;for(;;){const mark=new Set(),h=b.length,w=b[0].length;for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=b[y][x];if(!v)continue;for(const [dy,dx] of [[0,1],[1,0]]){let n=1;while(y+n*dy<h&&x+n*dx<w&&b[y+n*dy][x+n*dx]===v)n++;if(n>=3)for(let i=0;i<n;i++)mark.add((y+i*dy)*w+x+i*dx);}}if(!mark.size)return total;total+=mark.size;for(const i of mark)b[Math.floor(i/w)][i%w]=0;gravity(b);}}
function blockLock(s){blockCoords(s.active).forEach(([x,y],i)=>s.board[y][x]=s.active.parts[i]);gravity(s.board);s.score+=blockClear(s.board);if(s.score>=s.target)s.won=true;else blockSpawn(s);}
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
function mahjongOpen(s,id){const t=s.tiles.find(x=>x.id===id);if(!t||t.removed)return false;const live=s.tiles.filter(x=>!x.removed);if(live.some(x=>x.x===t.x&&x.y===t.y&&x.z>t.z))return false;return !live.some(x=>x.z===t.z&&x.y===t.y&&x.x===t.x-1)||!live.some(x=>x.z===t.z&&x.y===t.y&&x.x===t.x+1);}
function mahjongOnce(level){const cols=level===2?6:4,tiles=[];for(let y=0;y<4;y++)for(let x=0;x<cols;x++)tiles.push({id:tiles.length,x,y,z:0,removed:false});if(level===2)for(const [x,y] of [[2,1],[3,1],[2,2],[3,2]])tiles.push({id:tiles.length,x,y,z:1,removed:false});const s={tiles,solution:[]};const sy=sh(mahSymbols);
 for(let k=0;k<tiles.length/2;k++){const legal=sh(tiles.filter(t=>mahjongOpen(s,t.id)));if(legal.length<2)throw Error('Tablero de mahjong bloqueado');let [a,b]=legal;a.removed=b.removed=true;a.symbol=b.symbol=sy[k%sy.length];s.solution.push([a.id,b.id]);}tiles.forEach(t=>t.removed=false);return s;}
function mahjong(level){for(let i=0;i<50;i++){try{return mahjongOnce(level);}catch(_){}}return mahjongOnce(1);}
function mahjongMatch(s,a,b){const x=s.tiles.find(t=>t.id===a),y=s.tiles.find(t=>t.id===b);if(a===b||!x||!y||x.symbol!==y.symbol||!mahjongOpen(s,a)||!mahjongOpen(s,b))return false;x.removed=y.removed=true;return true;}
function differences(level){const a=sh(images).slice(0,9),b=[...a],idx=sh(range(9)).slice(0,level===2?4:3);idx.forEach(i=>b[i]=pick(images.filter(x=>x!==a[i])));return{a,b,found:[],target:idx.length};}
function differenceFind(s,i){if(i<0||i>=s.a.length||s.a[i]===s.b[i]||s.found.includes(i))return false;s.found.push(i);return true;}
const api={sh,sudoku,countSudoku,sudokuValue,sudokuWon,wordSearch,wordFind,line,memory,memoryFlip,memoryHide,puzzle,slide,puzzleWon,domino,dominoSides,dominoPlay,dominoDraw,solitaire,solDraw,solMove,solWon,blocks,blockCoords,blockMove,blockRotate,blockStep,blockDrop,blockClear,crossword,crossFill,crossWon,mahjong,mahjongOpen,mahjongMatch,differences,differenceFind};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Vida360GameEngine=api;
})(typeof window==='undefined'?globalThis:window);
