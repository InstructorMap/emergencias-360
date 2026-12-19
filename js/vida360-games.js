/* Vida 360: juegos locales con componentes open source y diseño/sonidos EMP. */
(function(root){
'use strict';
const E=root.Vida360GameEngine;
const titles=[
 ['sudoku','Sudoku','sudoku'],['words','Sopa de letras','sopa-de-letras'],['blocks','Bloques 360','bloques'],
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
 case 'solitaire':return E.solitaire(level);case 'domino':return E.domino(level);case 'memory':return E.memory(level);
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
 case 'words':return [8,10,12].includes(s.n)&&s.cells?.length===s.n*s.n&&Array.isArray(s.words)&&Array.isArray(s.found);
 case 'blocks':return s.board?.length===12&&s.board.every(r=>r.length===7)&&Array.isArray(s.active?.matrix)&&Array.isArray(s.next)&&Number.isInteger(s.rows);
 case 'solitaire':return s.tableau?.length===7&&Array.isArray(s.waste)&&Array.isArray(s.stock)&&s.foundations&&Object.values(s.foundations).length===4;
 case 'domino':return ['human','bot','stock','chain'].every(k=>Array.isArray(s[k]));
 case 'memory':return Array.isArray(s.cards)&&Array.isArray(s.matched)&&Array.isArray(s.open);
 case 'puzzle':return [2,3,4].includes(s.n)&&s.pieces?.length===s.n*s.n&&s.pieces.every(v=>/^[TS-]{4}$/.test(v))&&s.order?.length===s.n*s.n&&Array.isArray(s.placed)&&typeof s.photo==='string';
 case 'crossword':return s.n===8&&s.cells?.length===64&&s.solution?.length===64&&Array.isArray(s.clues);
 case 'mahjong':return Array.isArray(s.tiles)&&s.tiles.length>=16;
 case 'difference':return s.a?.length===9&&s.b?.length===9&&Array.isArray(s.found);
 case 'quiz':case 'math':return Array.isArray(s.items)&&Number.isInteger(s.index)&&s.index>=0&&s.index<=s.items.length;
 case 'sequence':return Array.isArray(s.tones)&&Number.isInteger(s.pos);default:return false;
 }}
function mount(host,id,done,level=1,opts={}){
 if(!E)throw Error('Motor de juegos no disponible');
 const restored=opts.session?.v===2&&opts.session.id===id&&opts.session.level===level&&validate(id,opts.session.state);
 let s=restored?JSON.parse(JSON.stringify(opts.session.state)):make(id,level),finished=!!(restored&&opts.session.finished),disposed=false,interval=null,hideTimer=null,audio=null,toneTimers=[],lastSound=0;
 const title=titles.find(x=>x[0]===id)?.[1]||'Juego';
 const name=el('h3',title),msg=el('p','','v360-game-message'),arena=el('div',null,'v360-arena');msg.setAttribute('role','status');msg.setAttribute('aria-live','polite');
 host.replaceChildren(name,msg,arena);
 const say=t=>{if(!disposed)msg.textContent=t;};
 const enabled=()=>!disposed&&!document.hidden&&(opts.soundEnabled?.()??true);
 const stopAudio=()=>{if(audio){audio.close().catch(()=>{});audio=null;}};
 function tone(freq=440,offset=0,duration=.1,volume=.045){
  if(!enabled())return;try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
   audio??=new Audio();if(audio.state==='suspended')audio.resume().catch(()=>{});const start=audio.currentTime+offset;
   const osc=audio.createOscillator(),gain=audio.createGain();osc.type='sine';osc.frequency.value=freq;
   gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(volume,start+.012);
   gain.gain.exponentialRampToValueAtTime(.0001,start+duration);osc.connect(gain).connect(audio.destination);
   osc.start(start);osc.stop(start+duration+.01);
  }catch(_){}
 }
 function sound(type){if(!enabled())return;const now=Date.now();if(type==='tap'&&now-lastSound<70)return;lastSound=now;
  if(type==='win'){tone(392,0,.15);tone(523,.13,.17);tone(659,.26,.28);}
  else if(type==='match'){tone(523,0,.10);tone(659,.09,.14);}
  else if(type==='move')tone(440,0,.09,.028);else if(type==='miss')tone(294,0,.13,.026);
  else tone(350,0,.065,.022);
 }
 const tap=e=>{if(e.target.closest('button:not(:disabled)')&&id!=='sequence')sound('tap');};
 host.addEventListener('click',tap,true);
 const visibility=()=>{if(document.hidden)stopAudio();};document.addEventListener('visibilitychange',visibility);
 const mute=()=>stopAudio();host.addEventListener('vida360-mute',mute);

 const persist=()=>{if(!disposed)opts.onSave?.({v:2,id,level,state:JSON.parse(JSON.stringify(s)),finished});};
 function stopTimers(){if(interval!=null){clearInterval(interval);interval=null;}if(hideTimer!=null){clearTimeout(hideTimer);hideTimer=null;}toneTimers.forEach(clearTimeout);toneTimers=[];}
 function finish(text='¡Actividad completada!'){if(disposed||finished)return;finished=true;stopTimers();persist();sound('win');done(id);say(text);}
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
  const select=i=>{if(finished)return;if(start==null){start=i;paint();say('Ahora tocá la última letra.');return;}if(start===i){start=null;paint();return;}const a=start;start=null;const ok=mutate(()=>E.wordFind(s,a,i));paint();if(ok){sound('match');if(s.found.length===s.words.length)finish('¡Encontraste todas las palabras!');else say('¡Encontrada! Elegí otra palabra.');}else say('Probá otra selección. También podés seleccionar de atrás hacia adelante.');};
  paint=()=>{list.replaceChildren(...s.words.map(w=>el('span',w.word,s.found.some(f=>f.word===w.word)?'found':'')));const found=new Set(s.found.flatMap(w=>w.path));board.replaceChildren(...s.cells.map((v,i)=>{const b=btn(v,()=>{if(Date.now()-lastDrag>450)select(i);},'v360-cell',`${v}, fila ${Math.floor(i/s.n)+1}, columna ${i%s.n+1}`);b.dataset.letterIndex=i;b.classList.toggle('selected',i===start);b.classList.toggle('found',found.has(i));return b;}));};
  board.addEventListener('pointerdown',e=>{const target=e.target.closest('[data-letter-index]');dragStart=target?Number(target.dataset.letterIndex):null;});
  board.addEventListener('pointerup',e=>{const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-letter-index]');const i=target?Number(target.dataset.letterIndex):null;if(i!=null&&dragStart!=null&&i!==dragStart){lastDrag=Date.now();start=dragStart;select(i);}dragStart=null;});board.addEventListener('pointercancel',()=>dragStart=null);
  say('Encontrá las palabras en cualquier dirección. Tocá la primera y la última letra, o deslizá el dedo.');paint();
 }else if(id==='memory'){
  E.memoryHide(s);const board=grid(4,'v360-memory'),count=el('p',null,'v360-game-score');arena.append(count,board);
  paint=()=>{count.textContent='Parejas '+s.matched.length/2+' / '+s.cards.length/2+' · Intentos '+(s.moves||0);board.replaceChildren(...s.cards.map((v,i)=>{const show=s.open.includes(i)||s.matched.includes(i),b=btn(show?'':'?',()=>{if(finished)return;const r=E.memoryFlip(s,i);if(r==='locked')return;persist();paint();if(r==='match'&&s.matched.length===s.cards.length)finish('¡Encontraste todas las parejas!');else if(r==='different'){sound('miss');say('Fijate en las imágenes.');hideTimer=setTimeout(()=>{hideTimer=null;if(disposed)return;E.memoryHide(s);persist();paint();say('Probá con otras dos tarjetas.');},1000);}else if(r==='match'){sound('match');say('¡Pareja encontrada!');}},'v360-photo-cell',show?names[v]||v:'Tarjeta '+(i+1));if(show)b.append(pic(v));b.disabled=s.matched.includes(i)||finished;return b;}));};
  say('Tocá dos tarjetas y buscá las parejas de imágenes.');paint();
 }else if(id==='puzzle'){
  let selected=null,hint=null,drag=null;const count=el('p',null,'v360-game-score'),sample=pic(s.photo,'Fotografía completa'),detail=el('details'),board=grid(s.n,'v360-jigsaw-board'),tray=grid(Math.min(s.n+1,4),'v360-jigsaw-tray');
  detail.append(el('summary','Ver fotografía completa'),sample);arena.append(count,detail,board,el('strong','Piezas disponibles'),tray);
  // Each side follows the Headbreaker T/S complement. Draw actual clipped photographic pieces.
  let photo=new Image();photo.src=asset(s.photo);
  const starts=[[100,0,0,1,1,0],[100,100,-1,0,0,1],[0,100,0,-1,-1,0],[0,0,1,0,0,-1]];
  const draw=(canvas,i,outline=false)=>{
   const c=canvas.getContext('2d');if(!c)return;c.clearRect(0,0,140,140);c.save();c.translate(20,20);c.beginPath();c.moveTo(100,0);
   for(let k=0;k<4;k++){const [x,y,dx,dy,nx,ny]=starts[k],mode=s.pieces[i][k],z=mode==='T'?1:mode==='S'?-1:0;
    const point=(t,d)=>[x+dx*t+nx*d*z,y+dy*t+ny*d*z];
    c.lineTo(...point(32,0));if(z){c.bezierCurveTo(...point(39,0),...point(38,4),...point(38,9));c.bezierCurveTo(...point(26,22),...point(74,22),...point(62,9));c.bezierCurveTo(...point(62,4),...point(61,0),...point(68,0));}c.lineTo(...point(100,0));
   }c.closePath();c.save();c.clip();
   if(outline){c.fillStyle='#d6e6f240';c.fillRect(-20,-20,140,140);}
   else if(photo.complete&&photo.naturalWidth){const full=s.n*100;c.drawImage(photo,-(i%s.n)*100,-Math.floor(i/s.n)*100,full,full);}
   else{c.fillStyle='#6e91aa';c.fillRect(-20,-20,140,140);}
   c.restore();c.strokeStyle=outline?'#8eabc6':'#fbf9ef';c.lineWidth=outline?2:1.4;c.stroke();c.restore();
  };
  function canvasFor(i,outline){const c=el('canvas');c.width=140;c.height=140;c.setAttribute('aria-hidden','true');draw(c,i,outline);return c;}
  function place(i){if(finished||selected==null)return;if(mutate(()=>E.puzzlePlace(s,selected,i))){selected=null;hint=null;sound('match');paint();if(E.puzzleWon(s))finish('¡Rompecabezas completo!');else say('¡Encajó! Elegí otra pieza.');}else{sound('miss');say('Probá en otro lugar. Podés ver la foto o pedir una pista.');}}
  paint=()=>{count.textContent='Piezas '+s.placed.length+' / '+s.pieces.length;
   board.replaceChildren(...s.pieces.map((_,i)=>{const placed=s.placed.includes(i),b=btn('',()=>place(i),'v360-jigsaw-slot','Lugar fila '+(Math.floor(i/s.n)+1)+', columna '+(i%s.n+1));b.dataset.slot=i;b.append(canvasFor(i,!placed));b.disabled=placed||finished;b.classList.toggle('placed',placed);b.classList.toggle('hint',hint===i);return b;}));
   tray.replaceChildren(...s.order.filter(i=>!s.placed.includes(i)).map(i=>{const b=btn('',()=>{if(finished)return;selected=i;hint=null;paint();say('Tocá el lugar donde encaja.');},'v360-jigsaw-piece','Pieza '+(i+1));b.dataset.piece=i;b.append(canvasFor(i,false));b.classList.toggle('selected',selected===i);b.onpointerdown=e=>{drag={i,x:e.clientX,y:e.clientY};b.setPointerCapture?.(e.pointerId);};b.onpointerup=e=>{if(!drag)return;const d=drag;drag=null;if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<10)return;const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-slot]');if(target){selected=d.i;place(Number(target.dataset.slot));}};b.onpointercancel=()=>{drag=null;};return b;}));
  };
  photo.onload=()=>{if(!disposed)paint();};photo.onerror=()=>say('La foto no pudo cargarse. Elegí Nueva partida.');arena.append(btn('Pista',()=>{if(finished)return;selected??=s.order.find(i=>!s.placed.includes(i));hint=selected;paint();say('Probá la pieza en el lugar resaltado.');},'v360-action'));
  say('Tocá una pieza y después su lugar, o arrastrala hasta el tablero.');paint();
 }else if(id==='domino'){
  let chosen=-1;const info=el('p'),chain=el('div',null,'v360-domino-chain'),hand=el('div',null,'v360-domino-hand'),tools=actions();arena.append(info,chain,hand,tools);
  const layouts=[[],[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]];
  const tile=(t,fn,label)=>{const b=btn('',fn,'v360-domino-tile',label);for(const v of t){const half=el('span',null,'v360-pips');for(let p=0;p<9;p++)half.append(el('i',null,layouts[v].includes(p)?'pip':''));b.append(half);}return b;};
  const play=side=>{if(mutate(()=>E.dominoPlay(s,chosen,side))){chosen=-1;sound('move');paint();if(s.result)finish(s.result==='human'?'¡Ganaste la partida!':s.result==='draw'?'Partida empatada. ¡Bien jugado!':'Partida terminada. ¡Gracias por jugar!');else say('La aplicación ya jugó. Es tu turno.');}else say('Esa ficha no conecta con ese extremo.');};
  paint=()=>{info.textContent='Rival: '+s.bot.length+' fichas · Pozo: '+s.stock.length+' · Tus fichas: '+s.human.length;chain.replaceChildren(...s.chain.map(t=>{let b=tile(t,()=>{},'Ficha '+t.join(' y '));b.disabled=true;return b;}));if(!s.chain.length)chain.append(el('p','Mesa vacía.'));else{const e=el('strong','Extremos: '+s.chain[0][0]+' y '+s.chain.at(-1)[1]);chain.prepend(e);}
  hand.replaceChildren(...s.human.map((t,i)=>{const b=tile(t,()=>{if(finished)return;chosen=i;paint();const sides=E.dominoSides(s,t);if(sides.length===1)play(sides[0]);else if(!sides.length)say('Esa ficha no conecta. Elegí otra.');else say('Elegí en qué extremo colocarla.');},'Ficha '+t.join(' y '));b.classList.toggle('selected',i===chosen);b.disabled=finished;return b;}));tools.replaceChildren(btn('Extremo izquierdo',()=>play('left'),'v360-action'),btn('Extremo derecho',()=>play('right'),'v360-action'),btn(s.stock.length?'Robar del pozo':'Pasar turno',()=>{if(mutate(()=>E.dominoDraw(s))){chosen=-1;sound('move');paint();if(s.result)finish(s.result==='human'?'¡Ganaste!':'Partida terminada.');}else say('Tenés una ficha que podés jugar.');},'v360-action'));};say('Tocá una ficha que coincida con alguno de los extremos de la mesa. Jugás contra la aplicación.');paint();
 }else if(id==='solitaire'){
  let selected=null;const stock=el('div',null,'v360-sol-stock'),table=el('div',null,'v360-sol-table'),info=el('p',null,'v360-game-score'),tools=actions();arena.append(info,stock,table,tools);
  const ranks={1:'A',11:'J',12:'Q',13:'K'},symbols={S:'♠',H:'♥',D:'♦',C:'♣'},suitNames={S:'picas',H:'corazones',D:'diamantes',C:'tréboles'};
  const card=(c,fn,label,sel=false)=>{const b=btn('',fn,'v360-playing-card',label);if(c){if(c.up){b.append(el('span',String(ranks[c.rank]||c.rank),'v360-rank'),el('span',symbols[c.suit],'v360-suit'));}else b.textContent='▧';b.classList.toggle('red',c.up&&['H','D'].includes(c.suit));b.classList.toggle('back',!c.up);}else b.textContent='·';b.classList.toggle('selected',sel);return b;};
  const same=(a,b)=>a&&b&&a.zone===b.zone&&a.col===b.col&&a.index===b.index&&a.suit===b.suit;
  const click=(from,to)=>{if(finished)return;if(selected&&to&&mutate(()=>E.solMove(s,selected,to))){selected=null;sound('move');paint();if(E.solWon(s))finish('¡Solitario completo!');else say('Muy bien.');return;}selected=same(selected,from)?null:from;paint();say(selected?'Elegí la columna o la base de destino.':'Elegí una carta que esté visible.');};
  const label=c=>c?(c.up?(ranks[c.rank]||c.rank)+' de '+suitNames[c.suit]:'Carta boca abajo'):'Espacio vacío';
  paint=()=>{info.textContent='Bases: '+Object.values(s.foundations).map(a=>a.length).reduce((a,b)=>a+b,0)+' de 52 cartas · '+(s.level===3?'Robar 3':'Robar 1');
   stock.replaceChildren();const deck=btn(s.stock.length?'Mazo '+s.stock.length:'Reciclar',()=>{if(mutate(()=>E.solDraw(s))){selected=null;paint();}},'v360-card-deck','Robar carta o reciclar mazo');stock.append(deck);const w=s.waste.at(-1);stock.append(card(w,()=>click(w?{zone:'waste'}:null,null),label(w),selected?.zone==='waste'));
   for(const suit of ['S','H','D','C']){const t=s.foundations[suit].at(-1),src={zone:'foundation',suit};const b=card(t,()=>click(t?src:null,src),'Base '+suitNames[suit],same(selected,src));if(!t)b.textContent=symbols[suit];stock.append(b);}
   table.replaceChildren(...s.tableau.map((col,c)=>{const n=el('div',null,'v360-sol-col');if(!col.length)n.append(card(null,()=>click(null,{zone:'tableau',col:c}),'Columna '+(c+1)+' vacía'));else col.forEach((v,i)=>{const src={zone:'tableau',col:c,index:i};const b=card(v,()=>{if(v.up)click(src,{zone:'tableau',col:c});else say('Esta carta todavía está tapada.');},'Columna '+(c+1)+', '+label(v),same(selected,src));n.append(b);});return n;}));};tools.append(btn('Pista',()=>{if(finished)return;const h=E.solHint(s);if(!h){say('Probá robar del mazo.');return;}selected=h.from;paint();say(h.to.zone==='foundation'?'La carta resaltada puede ir a su base.':'La carta resaltada puede ir a la columna '+(h.to.col+1)+'.');},'v360-action'),btn('Enviar carta a su base',()=>{if(finished||!selected){say('Elegí una carta visible.');return;}const c=selected.zone==='waste'?s.waste.at(-1):selected.zone==='tableau'?s.tableau[selected.col]?.[selected.index]:null;if(c)click(selected,{zone:'foundation',suit:c.suit});},'v360-action'),btn('Deshacer',()=>{if(mutate(()=>E.solUndo(s))){selected=null;paint();say('Movimiento anterior restaurado.');}},'v360-action'));say('Ordená cartas alternando rojo y negro, de mayor a menor. Formá las bases de cada palo desde el as hasta el rey. Tocá origen y destino.');paint();
 }else if(id==='blocks'){
  let auto=false;const board=grid(7,'v360-cascade'),next=grid(5,'v360-next-block'),info=el('p',null,'v360-game-score'),tools=actions(),colors=['','●','◆','▲','■','✦'];const preview=el('div',null,'v360-next-preview');preview.append(el('strong','Siguiente'),next);arena.append(info,board,preview,tools);
  const result=()=>{if(s.won)finish('¡Objetivo de filas alcanzado!');else if(s.lost){finished=true;stopTimers();persist();sound('miss');say('Tablero lleno. Probá una nueva partida a tu ritmo.');}};
  const action=(fn,timed=false)=>{const old=s.rows;if(mutate(fn)){paint();if(s.rows>old)sound('match');else if(!timed)sound('move');result();}};
  const toggle=()=>{if(finished)return;auto=!auto;if(auto){interval=setInterval(()=>{if(!document.hidden)action(()=>E.blockStep(s),true);},[1700,1200,800][level-1]||1700);}else{clearInterval(interval);interval=null;}paint();};
  paint=()=>{info.textContent='Filas '+s.rows+' / '+s.target+' · Puntos '+s.score;const map=s.board.map(r=>[...r]);if(!s.won&&!s.lost)E.blockCoords(s.active).forEach(([x,y,v])=>{if(map[y])map[y][x]=v;});board.replaceChildren(...map.flat().map(v=>el('span',colors[v]||'', 'v360-block b'+v)));const previewMap=Array.from({length:3},(_,y)=>Array.from({length:5},(_,x)=>s.next[y]?.[x]||0));next.replaceChildren(...previewMap.flat().map(v=>el('span',colors[v]||'','v360-block b'+v)));tools.replaceChildren(btn('← Izquierda',()=>action(()=>E.blockMove(s,-1)),'v360-action'),btn('Derecha →',()=>action(()=>E.blockMove(s,1)),'v360-action'),btn('Girar',()=>action(()=>E.blockRotate(s)),'v360-action'),btn('Bajar',()=>action(()=>E.blockStep(s)),'v360-action'),btn('Soltar',()=>action(()=>E.blockDrop(s)),'v360-action'),btn(auto?'Pausar caída':'Activar caída',toggle,'v360-action'));};
  say('Completá filas con piezas de distintas formas. Jugá a tu ritmo o activá la caída.');paint();
 }else if(id==='crossword'){
  let selected=s.clues[0].id;const board=grid(s.n,'v360-crossword'),clue=el('p',null,'v360-cross-clue'),form=el('form',null,'v360-cross-form'),field=el('input'),list=el('div',null,'v360-clue-list'),submit=el('button','Colocar palabra','v360-action v360-primary');submit.type='submit';field.type='text';field.autocomplete='off';field.autocapitalize='characters';field.setAttribute('aria-label','Respuesta del crucigrama');form.append(clue,field,submit);arena.append(board,form,list);
  const choose=id=>{selected=id;paint();field.focus();};
  paint=()=>{const c=s.clues.find(x=>x.id===selected);clue.textContent=(c.id+1)+'. '+c.clue+' ('+c.answer.length+' letras)';field.maxLength=c.answer.length;field.value=c.path.map(i=>s.cells[i]||'').join('');board.replaceChildren(...s.solution.map((x,i)=>{if(!x)return el('span',null,'v360-cross-empty');const clueIds=s.clues.filter(o=>o.path.includes(i));const b=btn(s.cells[i]||'',()=>{const next=clueIds.find(o=>o.id!==selected)||clueIds[0];choose(next.id);},'v360-cell','Casilla '+(i+1));b.classList.toggle('selected',c.path.includes(i));const start=clueIds.find(o=>o.path[0]===i);if(start)b.dataset.number=start.id+1;return b;}));list.replaceChildren(...s.clues.map(o=>btn((o.id+1)+'. '+(o.d==='h'?'→ ':'↓ ')+o.clue,()=>choose(o.id),'v360-action')));};
  form.onsubmit=e=>{e.preventDefault();if(mutate(()=>E.crossFill(s,selected,field.value))){paint();if(E.crossWon(s))finish('¡Crucigrama resuelto!');else say('Palabra colocada. Revisá las letras que se cruzan.');}else say('Completá la cantidad de letras indicada.');};
  list.after(btn('Pista',()=>{if(finished)return;field.value=s.clues.find(x=>x.id===selected).answer;say('Pista mostrada. Tocá Colocar palabra.');},'v360-action'));
  say('Elegí una pista y escribí la palabra. Las respuestas se cruzan en el tablero.');paint();
 }else if(id==='mahjong'){
  let selected=null,hinted=[];const board=el('div',null,'v360-mahjong'),tools=actions(),counter=el('p',null,'v360-game-score');arena.append(counter,board,tools);const cols=Math.max(...s.tiles.map(t=>t.x))+1;
  const click=t=>{if(finished||!E.mahjongOpen(s,t.id)){say('Esa ficha está tapada o rodeada.');return;}if(selected==null){selected=t.id;paint();return;}if(selected===t.id){selected=null;paint();return;}if(mutate(()=>E.mahjongMatch(s,selected,t.id))){selected=null;hinted=[];sound('match');paint();if(s.tiles.every(t=>t.removed))finish('¡Tablero de Mahjong completo!');else say('¡Pareja encontrada!');}else{selected=t.id;paint();say('Buscá una ficha libre con el mismo símbolo.');}};
  paint=()=>{counter.textContent='Fichas restantes: '+s.tiles.filter(t=>!t.removed).length;board.style.setProperty('--mah-cols',cols);board.replaceChildren(...s.tiles.filter(t=>!t.removed).map(t=>{const b=btn(t.symbol,()=>click(t),'v360-mah-tile','Ficha '+t.symbol+(E.mahjongOpen(s,t.id)?' libre':' bloqueada'));b.style.setProperty('--x',t.x);b.style.setProperty('--y',t.y);b.style.setProperty('--z',t.z);b.classList.toggle('selected',selected===t.id||hinted.includes(t.id));b.classList.toggle('blocked',!E.mahjongOpen(s,t.id));return b;}));};
  tools.append(btn('Buscar pareja libre',()=>{if(finished)return;const pairs=E.mahjongHints(s);if(pairs.length){hinted=pairs[0];selected=hinted[0];paint();say('Tocá la otra ficha resaltada.');}else say('No quedan parejas libres. Deshacé una jugada o iniciá otra partida.');},'v360-action'),btn('Deshacer',()=>{if(mutate(()=>E.mahjongUndo(s))){selected=null;hinted=[];paint();say('Pareja restaurada.');}},'v360-action'));say('Retirá parejas idénticas que no estén cubiertas y tengan libre un lado.');paint();
 }else if(id==='difference'){
  const a=grid(3,'v360-difference'),b=grid(3,'v360-difference');arena.append(el('strong','Imagen de referencia'),a,el('strong','¿Qué cambió?'),b);
  a.append(...s.a.map(v=>{const n=el('div',null,'v360-photo-cell');n.append(pic(v,names[v]));return n;}));paint=()=>b.replaceChildren(...s.b.map((v,i)=>{const n=btn('',()=>{if(mutate(()=>E.differenceFind(s,i))){paint();if(s.found.length===s.target)finish('¡Encontraste todas las diferencias!');else say(s.found.length+' de '+s.target+' diferencias.');}else if(!finished)say('Mirá de nuevo. Ese objeto no cambió.');},'v360-photo-cell','Objeto '+(i+1)+': '+names[v]);n.append(pic(v));if(s.found.includes(i)){n.classList.add('found');n.disabled=true;}return n;}));say('Tocá los objetos que cambiaron en el segundo cuadro.');paint();
 }else if(id==='quiz'||id==='math'){
  const q=el('h4'),list=el('div',null,'v360-quiz-options');arena.append(q,list);paint=()=>{if(s.index>=s.items.length){q.textContent='¡Actividad completada!';list.replaceChildren();return;}const item=s.items[s.index];q.textContent=(s.index+1)+' / '+s.items.length+' · '+item.prompt;list.replaceChildren(...item.options.map(v=>btn(v,()=>{if(finished)return;if(v!==item.answer){say('Probá otra vez, sin apuro.');return;}mutate(()=>{s.index++;return true;});paint();if(s.index===s.items.length)finish('¡Muy bien! Completaste toda la actividad.');else say('¡Correcto!');},'v360-action')));};say(id==='math'?'Elegí el resultado correcto. No hay tiempo límite.':'Elegí la respuesta correcta.');paint();
 }else if(id==='sequence'){
  const tones=[262,330,392,523],colors=['Rojo','Azul','Verde','Amarillo'],note=grid(2,'v360-tone-grid'),controls=actions();arena.append(controls,note);let showing=false;
  function noteSound(i){tone(tones[i],0,.28,.05);}
  const show=()=>{if(finished||showing)return;showing=true;s.pos=0;persist();say('Escuchá y mirá la secuencia.');s.tones.forEach((v,i)=>{toneTimers.push(setTimeout(()=>{if(disposed)return;noteSound(v);note.children[v].classList.add('selected');},i*700));toneTimers.push(setTimeout(()=>note.children[v]?.classList.remove('selected'),i*700+430));});toneTimers.push(setTimeout(()=>{showing=false;say('Ahora repetí los colores en el mismo orden.');},s.tones.length*700));};
  controls.append(btn('Escuchar y ver secuencia',show,'v360-action'));note.append(...colors.map((v,i)=>btn(v,()=>{if(finished||showing)return;noteSound(i);if(s.tones[s.pos]!==i){s.pos=0;persist();say('Probá otra vez desde el inicio, o volvé a escuchar.');return;}s.pos++;persist();if(s.pos===s.tones.length)finish('¡Secuencia completada!');else say(s.pos+' de '+s.tones.length);},'v360-tone t'+i)));say('Escuchá y observá las notas originales. Repetí la secuencia a tu ritmo.');
 }
 if(finished)say('Partida completada. Elegí Nueva partida para volver a jugar.');persist();
 return()=>{disposed=true;stopTimers();host.removeEventListener('click',tap,true);host.removeEventListener('vida360-mute',mute);document.removeEventListener('visibilitychange',visibility);stopAudio();host.replaceChildren();};
}
root.Vida360Games={titles,mount,make,validate};
})(window);
