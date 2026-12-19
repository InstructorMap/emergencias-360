const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('../js/vida360-game-engine.js');
test('Sudoku clásico 9×9 único; las pistas son inmutables y la solución se completa correctamente',()=>{
 const s=E.sudoku(1);assert.equal(s.cells.length,81);assert.equal(E.countSudoku(s.cells),1);assert.ok(s.given.filter(Boolean).length>=36);
 const fixed=s.given.indexOf(true),v=s.cells[fixed];assert.equal(E.sudokuValue(s,fixed,v%9+1),false);assert.equal(s.cells[fixed],v);
 for(let i=0;i<81;i++)if(!s.given[i])assert.equal(E.sudokuValue(s,i,s.solution[i]),true);
 assert.equal(E.sudokuWon(s),true);
});
test('sopa de letras contiene palabras reales en varias direcciones y permite selección invertida',()=>{
 const s=E.wordSearch(1);assert.ok(s.words.length>=5);let vertical=false,diagonal=false,horizontal=false;
 for(const w of s.words){const a=w.path[0],b=w.path.at(-1);assert.equal(w.path.map(i=>s.cells[i]).join(''),w.word);
 horizontal||=Math.floor(a/s.n)===Math.floor(b/s.n);vertical||=a%s.n===b%s.n;diagonal||=Math.floor(a/s.n)!==Math.floor(b/s.n)&&a%s.n!==b%s.n;
 assert.equal(E.wordFind(s,b,a),true);assert.equal(E.wordFind(s,a,b),false);}
 assert.ok(horizontal&&vertical&&diagonal);assert.equal(s.found.length,s.words.length);
});
test('memoria permite parejas, oculta fallos y conserva estado serializado',()=>{
 const s=E.memory(1);const a=0,b=s.cards.findIndex(x=>x!==s.cards[a]);
 assert.equal(E.memoryFlip(s,a),'open');assert.equal(E.memoryFlip(s,b),'different');assert.equal(E.memoryFlip(s,2),'locked');E.memoryHide(s);assert.deepEqual(s.open,[]);
 const pair=s.cards.findIndex((x,i)=>i!==a&&x===s.cards[a]);E.memoryFlip(s,a);assert.equal(E.memoryFlip(s,pair),'match');assert.equal(JSON.parse(JSON.stringify(s)).matched.length,2);
});
test('Headbreaker: piezas reales con bordes complementarios y colocación correcta en los tres niveles',()=>{
 for(const level of [1,2,3]){
  const s=E.puzzle(level);assert.equal(s.n,level+1);assert.equal(s.pieces.length,s.n*s.n);
  const inverse=x=>x==='T'?'S':x==='S'?'T':'-';
  for(let i=0;i<s.pieces.length;i++){
   const p=s.pieces[i];
   if(i%s.n<s.n-1)assert.equal(inverse(p[0]),s.pieces[i+1][2]);else assert.equal(p[0],'-');
   if(i<s.pieces.length-s.n)assert.equal(inverse(p[1]),s.pieces[i+s.n][3]);else assert.equal(p[1],'-');
  }
  assert.equal(E.puzzlePlace(s,0,1),false);
  for(const i of s.order)assert.equal(E.puzzlePlace(s,i,i),true);
  assert.equal(E.puzzleWon(s),true);assert.equal(E.puzzlePlace(s,0,0),false);
 }
});
test('dominó doble seis: 28 fichas, extremos orientados, turno y victoria',()=>{
 const s=E.domino();assert.equal(s.human.length+s.bot.length+s.stock.length,28);
 const f={human:[[2,5]],bot:[[0,0]],stock:[],chain:[[1,2]],turn:'human',result:null,passes:0};
 assert.equal(E.dominoPlay(f,0,'left'),false);assert.equal(E.dominoPlay(f,0,'right'),true);assert.deepEqual(f.chain,[[1,2],[2,5]]);assert.equal(f.result,'human');
 const g={human:[[0,0]],bot:[[6,6]],stock:[],chain:[[1,2]],turn:'human',result:null,passes:0};
 assert.equal(E.dominoDraw(g),true);assert.equal(g.result,'human');
});
test('solitario tradicional: 52 cartas, 7 columnas, reglas alternas, rey en espacio y bases por palo',()=>{
 const s=E.solitaire();assert.equal(s.tableau.length,7);assert.equal(s.tableau.flat().length+s.stock.length,52);assert.equal(s.tableau.flat().filter(c=>c.up).length,7);
 const c=(rank,suit,up=true)=>({rank,suit,up});const f={tableau:[[c(9,'H')],[c(8,'D')],[c(8,'S')],[],[c(13,'C')],[],[]],stock:[],waste:[c(1,'S')],foundations:{S:[],H:[],D:[],C:[]}};
 assert.equal(E.solMove(f,{zone:'tableau',col:1,index:0},{zone:'tableau',col:0}),false);
 assert.equal(E.solMove(f,{zone:'tableau',col:2,index:0},{zone:'tableau',col:0}),true);
 assert.equal(E.solMove(f,{zone:'tableau',col:4,index:0},{zone:'tableau',col:3}),true);
 assert.equal(E.solMove(f,{zone:'waste'},{zone:'foundation',suit:'H'}),false);
 assert.equal(E.solMove(f,{zone:'waste'},{zone:'foundation',suit:'S'}),true);
 assert.equal(f.foundations.S.length,1);
});
test('Bloques 360: colisiones, rotación, caída y eliminación de filas',()=>{
 const s=E.blocks(1);assert.equal(s.board.length,12);assert.ok(s.board.every(r=>r.length===7));const y=s.active.y;assert.ok(E.blockStep(s));assert.equal(s.active.y,y+1);assert.ok(E.blockRotate(s));
 const b=Array.from({length:4},()=>Array(7).fill(0));b[3]=[1,1,1,2,2,3,3];b[2][2]=4;assert.equal(E.blockClear(b),1);assert.deepEqual(b[3],[0,0,4,0,0,0,0]);
 const f=E.blocks(1);f.active.x=0;assert.equal(E.blockMove(f,-1),false);assert.ok(E.blockDrop(f));assert.ok(f.board.flat().some(Boolean)||f.score>0);
});
test('tres dificultades reales de Sudoku, sopa y memoria; generación sin palabras perdidas',()=>{
 for(let level=1;level<=3;level++)for(let i=0;i<3;i++){
  const s=E.sudoku(level);assert.equal(E.countSudoku(s.cells),1);assert.equal(s.given.filter(Boolean).length,[46,39,33][level-1]);
  const w=E.wordSearch(level);assert.equal(w.n,[8,10,12][level-1]);for(const word of w.words)assert.equal(word.path.map(j=>w.cells[j]).join(''),word.word);
  const m=E.memory(level);assert.equal(m.cards.length,[12,16,20][level-1]);
 }
});
test('solitario: robar tres en desafío y deshacer sin perder cartas',()=>{
 const s=E.solitaire(3),count=s.stock.length;assert.equal(E.solDraw(s),true);assert.equal(s.waste.length,3);assert.equal(s.stock.length,count-3);assert.equal(E.solUndo(s),true);assert.equal(s.stock.length,count);assert.equal(s.waste.length,0);
});
test('Mahjong: ayuda y deshacer mantienen tablero resoluble',()=>{
 const s=E.mahjong(3);assert.ok(E.mahjongHints(s).length);const [a,b]=s.solution[0];assert.ok(E.mahjongMatch(s,a,b));assert.ok(E.mahjongUndo(s));assert.equal(s.tiles.filter(t=>t.removed).length,0);
 for(const [x,y] of s.solution)assert.ok(E.mahjongMatch(s,x,y));
});
test('crucigrama cruza palabras, admite respuestas y verifica el tablero completo',()=>{
 const s=E.crossword(1);let overlaps=0;
 for(const clue of s.clues){for(const index of clue.path)if(s.clues.filter(o=>o.path.includes(index)).length>1)overlaps++;assert.equal(E.crossFill(s,clue.id,clue.answer),true);}
 assert.ok(overlaps>=4);assert.equal(E.crossWon(s),true);
 const a=E.crossword(1);assert.equal(E.crossFill(a,a.clues[0].id,'Z'),false);assert.equal(E.crossWon(a),false);
});
test('mahjong: piezas cubiertas no se pueden elegir y cada tablero tiene ruta de solución',()=>{
 const s=E.mahjong(2);assert.ok(s.tiles.length>=24);assert.ok(s.tiles.some(t=>!E.mahjongOpen(s,t.id)));
 for(const [a,b] of s.solution){assert.equal(E.mahjongMatch(s,a,b),true);}
 assert.ok(s.tiles.every(t=>t.removed));
});
test('diferencias: hay exactamente las diferencias mostradas, se registran una sola vez',()=>{
 const s=E.differences(2);const diff=s.a.map((a,i)=>a!==s.b[i]?i:-1).filter(i=>i>=0);
 assert.equal(diff.length,4);assert.equal(E.differenceFind(s,s.a.findIndex((a,i)=>a===s.b[i])),false);diff.forEach(i=>assert.equal(E.differenceFind(s,i),true));assert.equal(E.differenceFind(s,diff[0]),false);assert.equal(s.found.length,4);
});
