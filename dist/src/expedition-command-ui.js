import {unitDisplayName} from './game.js';
import {squadCounts} from './field-command.js';

const orders={free:['自','自由'],hold:['守','守线'],advance:['突','突击'],escort:['护','护卫'],intercept:['拦','拦截'],assault:['攻','总攻']};

export function commandBar(battle,collapsed=false){
 if(!battle.deployedTypes?.length)return '';
 const badges=battle.deployedTypes.map((type,slot)=>type==null?'':`<button type="button" class="exp-squad-badge" data-exp="command-select" data-command-slot="${slot}">
 <canvas data-formation-portrait="${type}" aria-hidden="true"></canvas><b data-command-count></b><i data-command-order></i></button>`).join('');
 return `<nav class="exp-command-row" id="exp-command-row" aria-label="战中小队指挥" ${collapsed?'hidden':''}>
 <button type="button" data-exp="command-all" title="点击地面集结自由小队">全军</button>
 <div class="exp-command-roster">${badges}</div>
 <button type="button" data-exp="command-reset">复位</button>
 <button type="button" data-exp="command-assault" title="临时挂起所有小队指令，全军进攻">总攻</button></nav>`;
}

export function updateCommandBar(root,battle,selected,paused){
 const all=root.querySelector('[data-exp="command-all"]');
 if(!all)return;
 all.setAttribute('aria-pressed',String(selected==null));
 all.disabled=paused;
 const counts=squadCounts(battle);
 for(const badge of root.querySelectorAll('[data-command-slot]')){
  const slot=Number(badge.dataset.commandSlot),count=counts[slot];
  const [short,label]=orders[battle.fullAssault?'assault':battle.squadOrders.get(slot)?.kind||'free'];
  const name=unitDisplayName(battle.profile,battle.deployedTypes[slot]);
  badge.disabled=!count||paused||battle.fullAssault;
  badge.setAttribute('aria-pressed',String(slot===selected));
  badge.setAttribute('aria-label',`第${slot+1}队 ${name} ${count}人 · ${label}`);
  badge.title=`第${slot+1}队 · ${name} · ${label}`;
  const number=badge.querySelector('[data-command-count]'),order=badge.querySelector('[data-command-order]');
  if(number.textContent!==String(count))number.textContent=String(count);
  if(order.textContent!==short)order.textContent=short;
 }
 const reset=root.querySelector('[data-exp="command-reset"]');
 reset.textContent=battle.rally&&selected==null?'解除集结':'复位';
 reset.title=battle.rally&&selected==null?'解除自由小队集结':selected==null?'全军恢复战前指令':'本队恢复战前指令';
 reset.disabled=paused;
 const assault=root.querySelector('[data-exp="command-assault"]');
 assault.textContent=battle.fullAssault?'结束总攻':'总攻';
 assault.setAttribute('aria-pressed',String(battle.fullAssault));
 assault.disabled=paused;
}

// Use the visible soldier and label positions, including camera projection and label displacement.
export function hitFriendlySquad(hits,point,selected){
 let closest=null,best=Infinity;
 for(let i=(hits?.length??0)-1;i>=0;i--){
  const box=hits[i];
  if(box.slot===selected)continue;
  const dx=(point.x-box.x)/box.rx,dy=(point.y-box.y)/box.ry,score=dx*dx+dy*dy;
  if(box.label){if(Math.abs(dx)<=1&&Math.abs(dy)<=1)return box.slot;continue}
  if(score<=1&&score<best){best=score;closest=box.slot}
 }
 return closest;
}

// Keep a tap on a badge distinct from dragging an overflowing row in mobile WebViews.
export function bindCommandScroll(roster){
 let drag=null,suppressClick=false;
 function reset(){
  const id=drag?.id;
  drag=null;
  if(id!=null&&roster.hasPointerCapture(id))roster.releasePointerCapture(id);
 }
 roster.addEventListener('pointerdown',event=>{
  if(drag){suppressClick=true;reset();return}
  if(event.isPrimary===false||event.button!==0)return;
  suppressClick=false;
  if(roster.scrollWidth>roster.clientWidth){
   drag={id:event.pointerId,x:event.clientX,offset:roster.scrollLeft};
  }
 });
 roster.addEventListener('pointermove',event=>{
  if(drag?.id!==event.pointerId)return;
  const dx=event.clientX-drag.x;
  if(!suppressClick&&Math.abs(dx)<=7)return;
  if(!suppressClick){
   suppressClick=true;
   roster.setPointerCapture(event.pointerId);
  }
  event.preventDefault();
  roster.scrollLeft=drag.offset-dx;
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture']){
  roster.addEventListener(type,event=>{
   if(drag?.id!==event.pointerId)return;
   // Touch starts with implicit capture on the badge. Transferring that capture
   // to its parent sends a bubbling lostpointercapture from the original target.
   if(type==='lostpointercapture'&&event.target!==roster)return;
   reset();
  });
 }
 roster.addEventListener('pointerleave',event=>{
  if(event.pointerType==='mouse'&&!suppressClick)reset();
 });
 roster.addEventListener('click',event=>{
  if(suppressClick&&event.detail!==0){event.preventDefault();event.stopPropagation()}
 },true);
 return reset;
}
