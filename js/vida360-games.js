/* Ocho actividades originales, sin red, publicidad, cronómetros ni penalizaciones. */
(function(root){
'use strict';
const C=root.Vida360Core;
const titles=[['memory','Encuentra las parejas','🃏'],['blocks','Jardín de bloques','🧩'],['puzzle','Rompecabezas deslizante','🖼️'],['sequence','Secuencias de colores','🎨'],['words','Palabras escondidas','🔤'],['difference','Encuentra las diferencias','🔎'],['domino','Dominó de asociación','🎲'],['recall','Baúl de los recuerdos','📻']];
function el(tag,txt,cls){const n=document.createElement(tag);if(txt!=null)n.textContent=txt;if(cls)n.className=cls;return n;}
function btn(text,fn,label){const b=el('button',text,'v360-tile');b.type='button';if(label)b.setAttribute('aria-label',label);b.onclick=fn;return b;}
function board(n){const b=el('div',null,'v360-board');b.style.setProperty('--cols',n);return b;}
function mount(host,id,done,level=1){
  let disposed=false, timers=[];
  const later=(fn,ms)=>timers.push(setTimeout(()=>{if(!disposed)fn();},ms));
  const msg=el('p','','v360-game-message');msg.setAttribute('role','status');host.replaceChildren();
  const heading=el('h3',titles.find(x=>x[0]===id)?.[1]||'Actividad');host.append(heading,msg);
  let finished=false;
  const say=t=>msg.textContent=t;
  const win=()=>{if(finished||disposed)return;finished=true;say('¡Actividad completada! Muy bien, a tu ritmo.');done(id);};
  const symbols=['🍎','🍐','🍇','🌻','🍀','🍊','☕','🌷'];
  if(id==='memory'){
    say('Tocá dos tarjetas para encontrar una pareja.');
    const a=C.shuffle([...symbols.slice(0,level===1?4:6),...symbols.slice(0,level===1?4:6)]),opened=[],matched=new Set();const grid=board(4);host.append(grid);
    const controls=a.map((x,i)=>btn('?',()=>{if(finished||opened.length===2||opened.includes(i)||matched.has(i))return;opened.push(i);controls[i].textContent=x;controls[i].setAttribute('aria-label',x);if(opened.length===2){const [p,q]=opened;if(a[p]===a[q]){matched.add(p);matched.add(q);controls[p].disabled=controls[q].disabled=true;opened.length=0;if(matched.size===a.length)win();}else later(()=>{for(const j of opened){controls[j].textContent='?';controls[j].setAttribute('aria-label','Tarjeta '+(j+1));}opened.length=0;},900);}},'Tarjeta '+(i+1)));grid.append(...controls);
  }else if(id==='blocks'){
    // Original placement puzzle: place paired flowers to complete rows, no falling pieces.
    say('Elegí una casilla libre para plantar dos flores juntas. Completá dos filas.');
    const size=4,grid=board(size),cells=Array(size*size).fill(false);let cleared=0;host.append(grid);
    function paint(){grid.replaceChildren(...cells.map((v,i)=>btn(v?'🌼':'·',()=>{if(finished||i%size===size-1||v||cells[i+1]){if(!finished)say('Elegí dos espacios libres juntos, en la misma fila.');return;}cells[i]=cells[i+1]=true;for(let r=0;r<size;r++){if(cells.slice(r*size,r*size+size).every(Boolean)){cells.fill(false,r*size,r*size+size);cleared++;}}paint();if(cleared>=2)win();else if(!cells.some((x,j)=>!x&&j%size!==size-1&&!cells[j+1])){cells.fill(false);paint();say('Probemos otra distribución. Filas completas: '+cleared+'/2.');}else say('Filas completas: '+cleared+'/2.');},'Fila '+(Math.floor(i/size)+1)+', columna '+(i%size+1)+(v?', ocupada':', libre'))));}paint();
  }else if(id==='puzzle'){
    say('Ordená las fichas del 1 al 8. Tocá una ficha junto al espacio vacío.');
    const n=3,a=[1,2,3,4,5,6,7,8,0],adj=(p,q)=>Math.abs(Math.floor(p/n)-Math.floor(q/n))+Math.abs(p%n-q%n)===1;
    let z=8,prev=-1;for(let m=0;m<(level===1?8:20);m++){const j=C.shuffle(a.map((_,i)=>i).filter(i=>adj(z,i)&&i!==prev))[0];prev=z;[a[z],a[j]]=[a[j],a[z]];z=j;}if(a.every((x,i)=>x===(i+1)%9)){[a[8],a[7]]=[a[7],a[8]];z=7;}
    const grid=board(n);host.append(grid);function paint(){grid.replaceChildren(...a.map((x,i)=>btn(x||'·',()=>{if(finished||!x||!adj(i,z))return;[a[z],a[i]]=[a[i],a[z]];z=i;paint();if(a.every((v,j)=>v===(j+1)%9))win();},x?'Ficha '+x:'Espacio vacío')));}paint();
  }else if(id==='sequence'){
    const colors=['🔴','🔵','🟡','🟢'],names=['Rojo','Azul','Amarillo','Verde'];const sequence=Array.from({length:level===1?3:5},()=>Math.floor(Math.random()*4));let pos=0;
    const hint=el('p',sequence.map(i=>colors[i]).join('  '),'v360-sequence');host.append(hint);say('Observá la secuencia. Cuando quieras, tocá Comenzar.');
    const grid=board(2);grid.hidden=true;host.append(btn('Comenzar / ver secuencia',()=>{if(finished)return;hint.hidden=!hint.hidden;grid.hidden=!hint.hidden;if(!hint.hidden)pos=0;say(hint.hidden?'Repetí los colores en el mismo orden.':'Observá los colores y volvé a comenzar.');}));host.append(grid);
    grid.append(...colors.map((x,i)=>btn(x+' '+names[i],()=>{if(finished)return;if(sequence[pos]===i){pos++;if(pos===sequence.length)win();else say('Correcto: '+pos+'/'+sequence.length);}else{pos=0;say('Probemos de nuevo desde el primero. Podés volver a ver la secuencia.');}})));
  }else if(id==='words'){
    const rows=['SOLAR','LUNAS','PERAS','FLORE','CAMPO'];const words=level===1?['SOL','LUNA','PERA']:['SOL','LUNA','PERA','FLOR','CAMPO'];let wi=0,pos=0;const grid=board(5);host.append(grid);
    const next=()=>say('Buscá la palabra '+words[wi]+', tocando sus letras en orden, en la misma fila.');next();let chosenRow=-1,start=-1;
    grid.append(...rows.flatMap((row,r)=>[...row].map((letter,col)=>btn(letter,()=>{if(finished)return;const word=words[wi];if(letter!==word[pos]||(pos>0&&(r!==chosenRow||col!==start+pos))){pos=0;chosenRow=-1;say('Probá otra vez: '+word);return;}if(pos===0){chosenRow=r;start=col;}pos++;if(pos===word.length){wi++;pos=0;chosenRow=-1;if(wi===words.length)win();else next();}else say('Encontraste '+word.slice(0,pos)+'. Seguí con '+word[pos]+'.');},letter+', fila '+(r+1)+', columna '+(col+1)))));
  }else if(id==='difference'){
    const n=level===1?6:9,a=Array.from({length:n},()=>symbols[Math.floor(Math.random()*symbols.length)]),b=[...a],target=C.shuffle(a.map((_,i)=>i)).slice(0,level===1?2:3),found=new Set();target.forEach(i=>b[i]=symbols[(symbols.indexOf(a[i])+1)%symbols.length]);
    say('Compará los dos grupos. Tocá los objetos diferentes del segundo grupo.');
    const first=board(3),second=board(3);first.append(...a.map((x,i)=>el('span',x,'v360-tile')));host.append(el('p','Grupo de referencia'),first,el('p','¿Qué cambió?'),second);
    second.append(...b.map((x,i)=>btn(x,()=>{if(finished||found.has(i))return;if(target.includes(i)){found.add(i);second.children[i].textContent='✓ '+x;second.children[i].disabled=true;if(found.size===target.length)win();else say('¡Encontraste una! '+found.size+'/'+target.length);}else say('Ese objeto es igual. Mirá con tranquilidad.');},'Objeto '+(i+1)+': '+x)));
  }else if(id==='domino'){
    let end=1,turn=0;
    const display=el('p','Punta actual: ⚀','v360-sequence'),grid=board(2);host.append(display,grid);say('Elegí una ficha que tenga el mismo número a la izquierda.');
    const dice=['','⚀','⚁','⚂','⚃','⚄','⚅'];
    function paint(){display.textContent='Punta actual: '+dice[end]+' ('+end+')';const pick=1+Math.floor(Math.random()*6),wrong=end%6+1;const options=C.shuffle([[end,pick],[wrong,1+Math.floor(Math.random()*6)],[((end+1)%6)+1,1+Math.floor(Math.random()*6)]]);grid.replaceChildren(...options.map(([a,b])=>btn(dice[a]+' | '+dice[b],()=>{if(finished)return;if(a!==end){say('Buscá una ficha que empiece con '+end+'.');return;}end=b;turn++;if(turn>= (level===1?5:8)){display.textContent='¡Terminaste el recorrido!';win();}else{say('¡Bien! Fichas: '+turn+'.');paint();}},a+' y '+b)));}paint();
  }else if(id==='recall'){
    const cards=[['📻','¿Qué objeto se usaba para escuchar noticias y música?','Radio','Máquina de escribir','Reloj'],['☎️','¿Con qué objeto se hablaba con otras personas?','Teléfono','Plancha','Radio'],['📷','¿Qué objeto servía para guardar recuerdos en imágenes?','Cámara','Reloj','Teléfono'],['✉️','¿Qué se enviaba por correo postal para escribir a alguien?','Carta','Radio','Cámara'],['🕰️','¿Qué objeto indica la hora?','Reloj','Teléfono','Carta']];let idx=0;const question=el('p'),picture=el('p','','v360-sequence'),grid=board(1);host.append(picture,question,grid);say('Recordá objetos de todos los días, sin apuro.');
    function paint(){const [image,q,correct,...rest]=cards[idx];picture.textContent=image;question.textContent=q;grid.replaceChildren(...C.shuffle([correct,...rest]).map(x=>btn(x,()=>{if(finished)return;if(x!==correct){say('Pensalo con calma y probá otra opción.');return;}idx++;if(idx===cards.length)win();else{say('Muy bien.');paint();}})));}paint();
  }
  return ()=>{disposed=true;timers.forEach(clearTimeout);host.replaceChildren();};
}
root.Vida360Games={titles,mount};
})(window);
