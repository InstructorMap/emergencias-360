/* Vida 360's small, JSON-compatible ports of permissively licensed components.
 * Notices and exact upstream files/versions: licenses/ and docs/vida360-juegos-open-source.md.
 * Original UI, shapes, audio, state handling and graphics remain EMP-specific.
 */
(function(root){
'use strict';
// Mimstris src/matrixUtil.js (MIT): collision, transpose/mirror, full rows.
function collision(dest,src,x=0,y=0){
 for(let sy=0;sy<src.length;sy++)for(let sx=0;sx<src[sy].length;sx++)if(src[sy][sx]!==0){
  const dx=sx+x,dy=sy+y;
  if(dx<0||dy<0||dy>=dest.length||dx>=dest[dy].length||dest[dy][dx]!==0)return true;
 }
 return false;
}
function rotate(matrix){
 const flipped=Array.from({length:matrix[0].length},(_,x)=>matrix.map(row=>row[x]));
 return flipped.map(row=>row.reverse());
}
function fullRows(matrix){return matrix.reduce((out,row,i)=>{if(row.every(v=>v>0))out.push(i);return out;},[]);}
// webguy83/solitaire src/game/lib/solitaire.ts (MIT): valid tableau/foundation moves;
// fixed foundations by suit in EMP, with an additional face-up guard.
function canTableau(card,pile){
 if(!pile.length)return card.rank===13;
 const last=pile.at(-1),red=c=>c.suit==='H'||c.suit==='D';
 return last.up&&last.rank!==1&&red(last)!==red(card)&&last.rank===card.rank+1;
}
function canFoundation(card,suit,pile){return card.up&&card.suit===suit&&card.rank===pile.length+1;}
// ppyne/dominoes index.html (BSD-3-Clause): enumerate both possible ends of the chain.
function dominoOptions(hand,chain){
 let out=[];
 for(let index=0;index<hand.length;index++){
  let [a,b]=hand[index];if(!chain.length){out.push({index,side:'right'});continue;}
  let head=chain[0][0],tail=chain.at(-1)[1];
  if(a===head||b===head)out.push({index,side:'left'});
  if(a===tail||b===tail)out.push({index,side:'right'});
 }
 return out;
}
// ffalt/mah src/app/model/stone.ts (MIT): top / paired side blocking.
function stoneBlocked(top,left,right){const hasStone=list=>list.some(stone=>!stone.removed);return hasStone(top)||(hasStone(left)&&hasStone(right));}
// MDIMACat/Vanilla-JS-Memory-Game README (MIT), checkForMatch: compare the two image IDs.
// No timer or assets from upstream; the local move counter is retained when resuming.
function memoryPair(cards,flipped){const [first,second]=flipped;return cards[first]===cards[second];}
const api={collision,rotate,fullRows,canTableau,canFoundation,dominoOptions,stoneBlocked,memoryPair};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Vida360OpenAdapters=api;
})(typeof window==='undefined'?globalThis:window);
