/* Vida 360: juegos completos, locales y sin anuncios. No usa recursos de terceros. */
(function(root){
'use strict';
const E=root.Vida360GameEngine;
const titles=[
 ['sudoku','Sudoku','sudoku'],['words','Sopa de letras','sopa-de-letras'],['blocks','Bloques en cascada','bloques'],
 ['solitaire','Solitario clásico','solitario'],['domino','Dominó clásico','domino'],['memory','Encuentra las parejas','memoria'],
 ['puzzle','Rompecabezas con fotos','rompecabezas'],['crossword','Crucigrama','crucigrama'],['mahjong','Mahjong solitario','mahjong'],
 ['difference','Encuentra las diferencias','diferencias'],['quiz','Cultura general','cultura-general'],['math','Cálculo mental','calculo'],
 ['sequence','Memoria musical','musica']
];
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
const asset=name=>'assets/vida360/'+name+'.webp';
const pic=(name,label='')=>{const img=el('img');img.src=asset(name);img.alt=label;img.decoding='async';img.draggable=false;return img;};
const btn=(text,fn,cls='v360-board-btn',label)=>{const b=el('button',text,cls);b.type='button';b.onclick=fn;if(label)b.setAttribute('aria-label',label);return b;};
const grid=(n,cls='')=>{const g=el('div',null,'v360-game-grid '+cls);g.style.setProperty('--cols',n);return g;};
const actions=()=>el('div',null,'v360-game-controls');
const names={hidratacion:'Vaso de agua',pasos:'Zapatillas',medicacion:'Medicación',familia:'Familia',logros:'Trofeo',llamar:'Teléfono',compania:'Manos',lectura:'Libro',amanecer:'Amanecer',musica:'Piano','mi-dia':'Calendario',privacidad:'Escudo'};
const questions=[
 ['¿Cuál es la capital de Argentina?','Buenos Aires','Córdoba','Mendoza'],['¿Qué planeta habitamos?','Tierra','Marte','Venus'],
 ['¿En qué estación caen muchas hojas?','Otoño','Verano','Primavera'],['¿Cuántos días tiene una semana?','7','5','10'],
 ['¿Qué instrumento tiene teclas?','Piano','Guitarra','Tambor'],['¿Qué animal da lana habitualmente?','Oveja','Gallina','Pez'],
 ['¿Cuál es el océano junto a la costa argentina?','Atlántico','Índico','Ártico'],['¿Con qué se indica la hora?','Reloj','Vaso','Lápiz'],
 ['¿Qué fruta suele ser amarilla y alargada?','Banana','Frutilla','Uva'],['¿Qué mes sigue a diciembre?','Enero','Junio','Octubre'],
 ['¿Qué se usa para protegerse de la lluvia?','Paraguas','Peine','Tenedor'],['¿Cuál es un medio de transporte ferroviario?','Tren','Barco','Bicicleta'],
 ['¿Qué color se obtiene al mezclar pintura azul y amarilla?','Verde','Rojo','Blanco'],['¿Qué figura tiene tres lados?','Triángulo','Cuadrado','Círculo'],
 ['¿Cuántos meses tiene un año?','12','10','6'],['¿Qué deporte se practica con raqueta y pelota?','Tenis','Natación','Ciclismo'],
 ['¿Cuál es la moneda de Argentina?','Peso','Yen','Libra'],['¿Qué animal maúlla?','Gato','Perro','Caballo'],
 ['¿Qué se utiliza para cortar papel?','Tijera','Cuchara','Pincel'],['¿En qué lugar solemos pedir prestados libros?','Biblioteca','Farmacia','Taller']
];
function make(id,level){
 switch(id){
 case 'sudoku':return E.sudoku(level);case 'words':return E.wordSearch(level);case 'blocks':return E.blocks(level);
 case 'solitaire':return E.solitaire();case 'domino':return E.domino();case 'memory':return E.memory(level);
 case 'puzzle':return E.puzzle(level);case 'crossword':return E.crossword(level);case 'mahjong':return E.mahjong(level);
 case 'difference':return E.differences(level);
 case 'quiz':return{index:0,items:E.sh(questions).slice(0,level===2?12:8).map(q=>({prompt:q[0],answer:q[1],options:E.sh(q.slice(1))}))};
 case 'math':return{index:0,items:Array.from({length:level===2?12:8},()=>{let a=1+Math.floor(Math.random()*(level===2?30:12)),b=1+Math.floor(Math.random()*(level===2?20:8)),minus=Math.random()<.5;if(minus&&b>a)[a,b]=[b,a];const answer=minus?a-b:a+b;const opts=new Set([answer]);while(opts.size<3)opts.add(Math.max(0,answer+Math.floor(Math.random()*11)-5));return{prompt:a+(minus?' − ':' + ')+b+' = ?',answer:String(answer),options:E.sh([...opts]).map(String)};})};
 case 'sequence':return{tones:Array.from({length:level===2?6:4},()=>Math.floor(Math.random()*4)),pos:0};
 default:throw Error('Juego no disponible');
 }}
function validate(id,s){
 if(!s||typeof s!=='object')return false;
 switch(id){
 case 'sudoku':return [s.cells,s.given,s.solution].every(a=>Array.isArray(a)&&a.length===81);
 case 'words':return [8,10].includes(s.n)&&s.cells?.length===s.n*s.n&&Array.isArray(s.words)&&Array.isArray(s.found);
 case 'blocks':return s.board?.length===10&&s.board.every(r=>r.length===6)&&s.active?.parts?.length===2;
 case 'solitaire':return s.tableau?.length===7&&Array.isArray(s.waste)&&Array.isArray(s.stock)&&s.foundations&&Object.values(s.foundations).length===4;
 case 'domino':return ['human','bot','stock','chain'].every(k=>Array.isArray(s[k]));
 case 'memory':return Array.isArray(s.cards)&&Array.isArray(s.matched)&&Array.isArray(s.open);
 case 'puzzle':return [3,4].includes(s.n)&&s.cells?.length===s.n*s.n&&typeof s.photo==='string';
 case 'crossword':return s.n===8&&s.cells?.length===64&&s.solution?.length===64&&Array.isArray(s.clues);
 case 'mahjong':return Array.isArray(s.tiles)&&s.tiles.length>=16;
 case 'difference':return s.a?.length===9&&s.b?.length===9&&Array.isArray(s.found);
 case 'quiz':case 'math':return Array.isArray(s.items)&&Number.isInteger(s.index)&&s.index>=0&&s.index<=s.items.length;
 case 'sequence':return Array.isArray(s.tones)&&Number.isInteger(s.pos);default:return false;
 }}
function mount(host,id,done,level=1,opts={}){
 if(!E)throw Error('Motor de juegos no disponible');
 const restored=opts.session?.v===2&&opts.session.id===id&&opts.session.level===level&&validate(id,opts.session.state);
 let s=restored?JSON.parse(JSON.stringify(opts.session.state)):make(id,level),finished=!!(restored&&opts.session.finished),disposed=false,interval=null,hideTimer=null,audio=null,toneTimers=[];
 const title=titles.find(x=>x[0]===id)?.[1]||'Juego';
 const name=el('h3',title),msg=el('p','','v360-game-message'),arena=el('div',null,'v360-arena');msg.setAttribute('role','status');msg.setAttribute('aria-live','polite');
 host.replaceChildren(name,msg,arena);
 const say=t=>{if(!disposed)msg.textContent=t;};
 const persist=()=>{if(!disposed)opts.onSave?.({v:2,id,level,state:JSON.parse(JSON.stringify(s)),finished});};
 function stopTimers(){if(interval!=null){clearInterval(interval);interval=null;}if(hideTimer!=null){clearTimeout(hideTimer);hideTimer=null;}toneTimers.forEach(clearTimeout);toneTimers=[];}
 function finish(text='¡Actividad completada!'){if(disposed||finished)return;finished=true;stopTimers();persist();done(id);say(text);}
 function mutate(fn){if(disposed||finished)return false;const ok=fn();if(ok)persist();return ok;}
 const backHint=el('p','La partida se guarda en este dispositivo. Podés salir y continuar cuando quieras.','v360-small');host.append(backHint);
 let paint;
 if(id==='sudoku'){
  let selected=s.given.findIndex(v=>!v);const board=grid(9,'v360-sudoku'),keys=grid(5,'v360-keypad'),toolbar=actions();arena.append(board,keys,toolbar);
  const update=()=>{if(E.sudokuWon(s)){finish('¡Sudoku resuelto!');}else if(s.cells.every(Boolean))say('Hay números para revisar. Podés corregirlos o pedir una pista.');};
  paint=()=>{board.replaceChildren(...s.cells.map((v,i)=>{const b=btn(v||'',()=>{if(!s.given[i]&&!finished){selected=i;paint();}},'v360-cell',`Fila ${Math.floor(i/9)+1}, columna ${i%9+1}: ${v||'vacía'}${s.given[i]?', pista':''}`);b.classList.toggle('given',s.given[i]);b.classList.toggle('selected',i===selected&&!finished);b.classList.toggle('box-r',i%9===2||i%9===5);b.classList.toggle('box-b',Math.floor(i/9)===2||Math.floor(i/9)===5);return b;}));};
  for(let n=1;n<=9;n++)keys.append(btn(String(n),()=>{if(mutate(()=>E.sudokuValue(s,selected,n))){paint();update();}}));keys.append(btn('Borrar',()=>{if(mutate(()=>E.sudokuValue(s,selected,0)))paint();}));
  toolbar.append(btn('Pista',()=>{if(mutate(()=>E.sudokuValue(s,selected,s.solution[selected]))){paint();update();}},'v360-action'),btn('Comprobar',()=>{if(!finished){if(E.sudokuWon(s))finish('¡Sudoku resuelto!');else say(s.cells.filter((v,i)=>v&&v!==s.solution[i]).length+' casillas para revisar.');}},'v360-action'));
  say('Tocá una casilla vacía y elegí su número. Cada fila, columna y cuadro debe contener del 1 al 9.');paint();
 }else if(id==='words'){
  let start=null,dragStart=null,lastDrag=0;const list=el('div',null,'v360-word-list'),board=grid(s.n,'v360-word-board');arena.append(list,board);
  const select=i=>{if(finished)return;if(start==null){start=i;paint();say('Ahora tocá la última letra.');return;}if(start===i){start=null;paint();return;}const a=start;start=null;const ok=mutate(()=>E.wordFind(s,a,i));paint();if(ok){if(s.found.length===s.words.length)finish('¡Encontraste todas las palabras!');else say('¡Encontrada! Elegí otra palabra.');}else say('Probá otra selección. También podés seleccionar de atrás hacia adelante.');};
  paint=()=>{list.replaceChildren(...s.words.map(w=>el('span',w.word,s.found.some(f=>f.word===w.word)?'found':'')));const found=new Set(s.found.flatMap(w=>w.path));board.replaceChildren(...s.cells.map((v,i)=>{const b=btn(v,()=>{if(Date.now()-lastDrag>450)select(i);},'v360-cell',`${v}, fila ${Math.floor(i/s.n)+1}, columna ${i%s.n+1}`);b.dataset.letterIndex=i;b.classList.toggle('selected',i===start);b.classList.toggle('found',found.has(i));return b;}));};
  board.addEventListener('pointerdown',e=>{const target=e.target.closest('[data-letter-index]');dragStart=target?Number(target.dataset.letterIndex):null;});
  board.addEventListener('pointerup',e=>{const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-letter-index]');const i=target?Number(target.dataset.letterIndex):null;if(i!=null&&dragStart!=null&&i!==dragStart){lastDrag=Date.now();start=dragStart;select(i);}dragStart=null;});board.addEventListener('pointercancel',()=>dragStart=null);
  say('Encontrá las palabras en cualquier dirección. Tocá la primera y la última letra, o deslizá el dedo.');paint();
 }else if(id==='memory'){
  E.memoryHide(s);const board=grid(4,'v360-memory');arena.append(board);
  paint=()=>{board.replaceChildren(...s.cards.map((v,i)=>{const show=s.open.includes(i)||s.matched.includes(i),b=btn(show?'':'?',()=>{if(finished)return;const r=E.memoryFlip(s,i);if(r==='locked')return;persist();paint();if(r==='match'&&s.matched.length===s.cards.length)finish('¡Encontraste todas las parejas!');else if(r==='different'){say('Fijate en las imágenes.');hideTimer=setTimeout(()=>{hideTimer=null;if(disposed)return;E.memoryHide(s);persist();paint();say('Probá con otras dos tarjetas.');},1000);}else if(r==='match')say('¡Pareja encontrada!');},'v360-photo-cell',show?names[v]||v:'Tarjeta '+(i+1));if(show)b.append(pic(v));b.disabled=s.matched.includes(i)||finished;return b;}));};
  say('Tocá dos tarjetas y buscá las parejas de imágenes.');paint();
 }else if(id==='puzzle'){
  const sample=pic(s.photo,'Foto completa'),detail=el('details'),board=grid(s.n,'v360-slide');detail.append(el('summary','Ver fotografía original'),sample);arena.append(detail,board);
  paint=()=>{board.replaceChildren(...s.cells.map((v,i)=>{const b=btn(v===-1?'':'',()=>{if(mutate(()=>E.slide(s,i))){paint();if(E.puzzleWon(s))finish('¡Armaste la fotografía!');}},'v360-photo-cell',v===-1?'Espacio vacío':'Pieza '+(v+1));if(v!==-1){b.style.backgroundImage='url("'+asset(s.photo)+'")';b.style.backgroundSize=(s.n*100)+'% '+(s.n*100)+'%';b.style.backgroundPosition=(v%s.n*100/(s.n-1))+'% '+(Math.floor(v/s.n)*100/(s.n-1))+'%';}else b.classList.add('empty');return b;}));};say('Mové una pieza vecina al espacio vacío hasta reconstruir la foto.');paint();
 }else if(id==='domino'){
  let chosen=-1;const info=el('p'),chain=el('div',null,'v360-domino-chain'),hand=el('div',null,'v360-domino-hand'),tools=actions();arena.append(info,chain,hand,tools);
  const tile=(t,fn,label)=>{const b=btn('',fn,'v360-domino-tile',label);b.append(el('span',String(t[0])),el('span',String(t[1])));return b;};
  const play=side=>{if(mutate(()=>E.dominoPlay(s,chosen,side))){chosen=-1;paint();if(s.result)finish(s.result==='human'?'¡Ganaste la partida!':s.result==='draw'?'Partida empatada. ¡Bien jugado!':'Partida terminada. ¡Gracias por jugar!');else say('La aplicación ya jugó. Es tu turno.');}else say('Esa ficha no conecta con ese extremo.');};
  paint=()=>{info.textContent='Rival: '+s.bot.length+' fichas · Pozo: '+s.stock.length+' · Tus fichas: '+s.human.length;chain.replaceChildren(...s.chain.map(t=>{let b=tile(t,()=>{},'Ficha '+t.join(' y '));b.disabled=true;return b;}));if(!s.chain.length)chain.append(el('p','Mesa vacía.'));else{const e=el('strong','Extremos: '+s.chain[0][0]+' y '+s.chain.at(-1)[1]);chain.prepend(e);}
  hand.replaceChildren(...s.human.map((t,i)=>{const b=tile(t,()=>{if(finished)return;chosen=i;paint();const sides=E.dominoSides(s,t);if(sides.length===1)play(sides[0]);else if(!sides.length)say('Esa ficha no conecta. Elegí otra.');else say('Elegí en qué extremo colocarla.');},'Ficha '+t.join(' y '));b.classList.toggle('selected',i===chosen);b.disabled=finished;return b;}));tools.replaceChildren(btn('Extremo izquierdo',()=>play('left'),'v360-action'),btn('Extremo derecho',()=>play('right'),'v360-action'),btn(s.stock.length?'Robar del pozo':'Pasar turno',()=>{if(mutate(()=>E.dominoDraw(s))){chosen=-1;paint();if(s.result)finish(s.result==='human'?'¡Ganaste!':'Partida terminada.');}else say('Tenés una ficha que podés jugar.');},'v360-action'));};say('Tocá una ficha que coincida con alguno de los extremos de la mesa. Jugás contra la aplicación.');paint();
 }else if(id==='solitaire'){
  let selected=null;const stock=el('div',null,'v360-sol-stock'),table=el('div',null,'v360-sol-table'),info=el('p');arena.append(info,stock,table);
  const ranks={1:'A',11:'J',12:'Q',13:'K'},symbols={S:'♠',H:'♥',D:'♦',C:'♣'},suitNames={S:'picas',H:'corazones',D:'diamantes',C:'tréboles'};
  const card=(c,fn,label,sel=false)=>{const b=btn('',fn,'v360-playing-card',label);if(c){b.textContent=c.up?(ranks[c.rank]||c.rank)+symbols[c.suit]:'▧';b.classList.toggle('red',c.up&&['H','D'].includes(c.suit));b.classList.toggle('back',!c.up);}else b.textContent='·';b.classList.toggle('selected',sel);return b;};
  const same=(a,b)=>a&&b&&a.zone===b.zone&&a.col===b.col&&a.index===b.index&&a.suit===b.suit;
  const click=(from,to)=>{if(finished)return;if(selected&&to&&mutate(()=>E.solMove(s,selected,to))){selected=null;paint();if(E.solWon(s))finish('¡Solitario completo!');else say('Muy bien.');return;}selected=same(selected,from)?null:from;paint();say(selected?'Elegí la columna o la base de destino.':'Elegí una carta que esté visible.');};
  const label=c=>c?(c.up?(ranks[c.rank]||c.rank)+' de '+suitNames[c.suit]:'Carta boca abajo'):'Espacio vacío';
  paint=()=>{info.textContent='Bases: '+Object.values(s.foundations).map(a=>a.length).reduce((a,b)=>a+b,0)+' de 52 cartas';
   stock.replaceChildren();const deck=btn(s.stock.length?'Mazo '+s.stock.length:'Reciclar',()=>{if(mutate(()=>E.solDraw(s))){selected=null;paint();}},'v360-card-deck','Robar carta o reciclar mazo');stock.append(deck);const w=s.waste.at(-1);stock.append(card(w,()=>click(w?{zone:'waste'}:null,null),label(w),selected?.zone==='waste'));
   for(const suit of ['S','H','D','C']){const t=s.foundations[suit].at(-1),src={zone:'foundation',suit};const b=card(t,()=>click(t?src:null,src),'Base '+suitNames[suit],same(selected,src));if(!t)b.textContent=symbols[suit];stock.append(b);}
   table.replaceChildren(...s.tableau.map((col,c)=>{const n=el('div',null,'v360-sol-col');if(!col.length)n.append(card(null,()=>click(null,{zone:'tableau',col:c}),'Columna '+(c+1)+' vacía'));else col.forEach((v,i)=>{const src={zone:'tableau',col:c,index:i};const b=card(v,()=>{if(v.up)click(src,{zone:'tableau',col:c});else say('Esta carta todavía está tapada.');},'Columna '+(c+1)+', '+label(v),same(selected,src));n.append(b);});return n;}));};say('Ordená cartas alternando rojo y negro, de mayor a menor. Formá las bases de cada palo desde el as hasta el rey. Tocá origen y destino.');paint();
 }else if(id==='blocks'){
  let auto=false;const board=grid(6,'v360-cascade'),info=el('p'),tools=actions(),colors=['','●','◆','▲','■'];arena.append(info,board,tools);
  const result=()=>{if(s.won)finish('¡Objetivo de bloques alcanzado!');else if(s.lost)finish('Partida terminada. ¡Bien jugado! Podés volver a empezar.');};
  const action=fn=>{if(mutate(fn)){paint();result();}};
  const toggle=()=>{if(finished)return;auto=!auto;if(auto){interval=setInterval(()=>{if(!document.hidden)action(()=>E.blockStep(s));},level===2?950:1450);}else{clearInterval(interval);interval=null;}paint();};
  paint=()=>{info.textContent='Piezas combinadas: '+s.score+' de '+s.target;const map=s.board.map(r=>[...r]);if(!s.won&&!s.lost)E.blockCoords(s.active).forEach(([x,y],i)=>{if(map[y])map[y][x]=s.active.parts[i];});board.replaceChildren(...map.flat().map(v=>el('span',colors[v]||'', 'v360-block b'+v)));tools.replaceChildren(btn('←',()=>action(()=>E.blockMove(s,-1)),'v360-action','Mover a la izquierda'),btn('→',()=>action(()=>E.blockMove(s,1)),'v360-action','Mover a la derecha'),btn('Girar',()=>action(()=>E.blockRotate(s)),'v360-action'),btn('Bajar',()=>action(()=>E.blockStep(s)),'v360-action'),btn('Soltar',()=>action(()=>E.blockDrop(s)),'v360-action'),btn(auto?'Pausar caída':'Activar caída lenta',toggle,'v360-action'));};say('Combiná tres o más piezas iguales en línea. Los pares bajan; podés jugar a tu ritmo o activar la caída lenta.');paint();
 }else if(id==='crossword'){
  let selected=s.clues[0].id;const board=grid(s.n,'v360-crossword'),clue=el('p',null,'v360-cross-clue'),form=el('form',null,'v360-cross-form'),field=el('input'),list=el('div',null,'v360-clue-list'),submit=el('button','Colocar palabra','v360-action v360-primary');submit.type='submit';field.type='text';field.autocomplete='off';field.autocapitalize='characters';field.setAttribute('aria-label','Respuesta del crucigrama');form.append(clue,field,submit);arena.append(board,form,list);
  const choose=id=>{selected=id;paint();field.focus();};
  paint=()=>{const c=s.clues.find(x=>x.id===selected);clue.textContent=(c.id+1)+'. '+c.clue+' ('+c.answer.length+' letras)';field.maxLength=c.answer.length;field.value=c.path.map(i=>s.cells[i]||'').join('');board.replaceChildren(...s.solution.map((x,i)=>{if(!x)return el('span',null,'v360-cross-empty');const clueIds=s.clues.filter(o=>o.path.includes(i));const b=btn(s.cells[i]||'',()=>{const next=clueIds.find(o=>o.id!==selected)||clueIds[0];choose(next.id);},'v360-cell','Casilla '+(i+1));b.classList.toggle('selected',c.path.includes(i));const start=clueIds.find(o=>o.path[0]===i);if(start)b.dataset.number=start.id+1;return b;}));list.replaceChildren(...s.clues.map(o=>btn((o.id+1)+'. '+(o.d==='h'?'→ ':'↓ ')+o.clue,()=>choose(o.id),'v360-action')));};
  form.onsubmit=e=>{e.preventDefault();if(mutate(()=>E.crossFill(s,selected,field.value))){paint();if(E.crossWon(s))finish('¡Crucigrama resuelto!');else say('Palabra colocada. Revisá las letras que se cruzan.');}else say('Completá la cantidad de letras indicada.');};
  list.after(btn('Pista',()=>{if(finished)return;field.value=s.clues.find(x=>x.id===selected).answer;say('Pista mostrada. Tocá Colocar palabra.');},'v360-action'));
  say('Elegí una pista y escribí la palabra. Las respuestas se cruzan en el tablero.');paint();
 }else if(id==='mahjong'){
  let selected=null;const board=el('div',null,'v360-mahjong'),tools=actions();arena.append(board,tools);const cols=Math.max(...s.tiles.map(t=>t.x))+1;
  const click=t=>{if(finished||!E.mahjongOpen(s,t.id)){say('Esa ficha está tapada o rodeada.');return;}if(selected==null){selected=t.id;paint();return;}if(selected===t.id){selected=null;paint();return;}if(mutate(()=>E.mahjongMatch(s,selected,t.id))){selected=null;paint();if(s.tiles.every(t=>t.removed))finish('¡Tablero de Mahjong completo!');else say('¡Pareja encontrada!');}else{selected=t.id;paint();say('Buscá una ficha libre con el mismo símbolo.');}};
  paint=()=>{board.style.setProperty('--mah-cols',cols);board.replaceChildren(...s.tiles.filter(t=>!t.removed).map(t=>{const b=btn(t.symbol,()=>click(t),'v360-mah-tile','Ficha '+t.symbol+(E.mahjongOpen(s,t.id)?' libre':' bloqueada'));b.style.setProperty('--x',t.x);b.style.setProperty('--y',t.y);b.style.setProperty('--z',t.z);b.classList.toggle('selected',selected===t.id);b.classList.toggle('blocked',!E.mahjongOpen(s,t.id));return b;}));};
  tools.append(btn('Buscar pareja libre',()=>{if(finished)return;const free=s.tiles.filter(t=>E.mahjongOpen(s,t.id));const a=free.find(t=>free.some(o=>t.id!==o.id&&o.symbol===t.symbol));if(a){selected=a.id;paint();say('Buscá otra ficha libre con '+a.symbol+'.');}else say('No quedan parejas libres. Podés volver a empezar.');},'v360-action'));say('Retirá parejas idénticas que no estén cubiertas y tengan libre un lado.');paint();
 }else if(id==='difference'){
  const a=grid(3,'v360-difference'),b=grid(3,'v360-difference');arena.append(el('strong','Imagen de referencia'),a,el('strong','¿Qué cambió?'),b);
  a.append(...s.a.map(v=>{const n=el('div',null,'v360-photo-cell');n.append(pic(v,names[v]));return n;}));paint=()=>b.replaceChildren(...s.b.map((v,i)=>{const n=btn('',()=>{if(mutate(()=>E.differenceFind(s,i))){paint();if(s.found.length===s.target)finish('¡Encontraste todas las diferencias!');else say(s.found.length+' de '+s.target+' diferencias.');}else if(!finished)say('Mirá de nuevo. Ese objeto no cambió.');},'v360-photo-cell','Objeto '+(i+1)+': '+names[v]);n.append(pic(v));if(s.found.includes(i)){n.classList.add('found');n.disabled=true;}return n;}));say('Tocá los objetos que cambiaron en el segundo cuadro.');paint();
 }else if(id==='quiz'||id==='math'){
  const q=el('h4'),list=el('div',null,'v360-quiz-options');arena.append(q,list);paint=()=>{if(s.index>=s.items.length){q.textContent='¡Actividad completada!';list.replaceChildren();return;}const item=s.items[s.index];q.textContent=(s.index+1)+' / '+s.items.length+' · '+item.prompt;list.replaceChildren(...item.options.map(v=>btn(v,()=>{if(finished)return;if(v!==item.answer){say('Probá otra vez, sin apuro.');return;}mutate(()=>{s.index++;return true;});paint();if(s.index===s.items.length)finish('¡Muy bien! Completaste toda la actividad.');else say('¡Correcto!');},'v360-action')));};say(id==='math'?'Elegí el resultado correcto. No hay tiempo límite.':'Elegí la respuesta correcta.');paint();
 }else if(id==='sequence'){
  const tones=[262,330,392,523],colors=['Rojo','Azul','Verde','Amarillo'],note=grid(2,'v360-tone-grid'),controls=actions();arena.append(controls,note);let showing=false;
  function sound(i){try{audio??=new (window.AudioContext||window.webkitAudioContext)();audio.resume().catch(()=>{});const osc=audio.createOscillator(),gain=audio.createGain();osc.frequency.value=tones[i];gain.gain.value=.065;osc.connect(gain).connect(audio.destination);osc.start();osc.stop(audio.currentTime+.28);}catch(_){}}
  const show=()=>{if(finished||showing)return;showing=true;s.pos=0;persist();say('Escuchá y mirá la secuencia.');s.tones.forEach((v,i)=>{toneTimers.push(setTimeout(()=>{if(disposed)return;sound(v);note.children[v].classList.add('selected');},i*700));toneTimers.push(setTimeout(()=>note.children[v]?.classList.remove('selected'),i*700+430));});toneTimers.push(setTimeout(()=>{showing=false;say('Ahora repetí los colores en el mismo orden.');},s.tones.length*700));};
  controls.append(btn('Escuchar y ver secuencia',show,'v360-action'));note.append(...colors.map((v,i)=>btn(v,()=>{if(finished||showing)return;sound(i);if(s.tones[s.pos]!==i){s.pos=0;persist();say('Probá otra vez desde el inicio, o volvé a escuchar.');return;}s.pos++;persist();if(s.pos===s.tones.length)finish('¡Secuencia completada!');else say(s.pos+' de '+s.tones.length);},'v360-tone t'+i)));say('Escuchá y observá las notas originales. Repetí la secuencia a tu ritmo.');
 }
 if(finished)say('Partida completada. Elegí Nueva partida para volver a jugar.');persist();
 return()=>{disposed=true;stopTimers();if(audio)audio.close().catch(()=>{});host.replaceChildren();};
}
root.Vida360Games={titles,mount,make,validate};
})(window);
