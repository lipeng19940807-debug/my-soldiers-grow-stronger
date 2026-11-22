const DRAG_DISTANCE=8;

// Use a captured pointer for moves, while leaving taps and keyboard activation to buttons.
export function bindFormationInput(root,{enabled,onDrop}){
 const doc=root.ownerDocument;
 const roster=root.querySelector('.exp-form-roster');
 const pointers=new Set();
 let gesture=null,ghost=null,target=null,suppressClick=false;

 function cellAt(event){
  const cell=doc.elementFromPoint(event.clientX,event.clientY)?.closest('.exp-form-cell');
  return cell&&root.contains(cell)&&!cell.disabled?cell:null;
 }

 function setTarget(cell){
  if(target===cell)return;
  target?.classList.remove('is-drop-target');
  target=cell;
  target?.classList.add('is-drop-target');
 }

 function clearGesture(){
  const active=gesture;
  gesture=null;
  setTarget(null);
  ghost?.remove();
  ghost=null;
  if(!active)return;
  const {source,id}=active;
  source.classList.remove('is-drag-origin');
  if(source.hasPointerCapture(id))source.releasePointerCapture(id);
 }

 function reset(){
  if(pointers.size)suppressClick=true;
  pointers.clear();
  clearGesture();
 }

 function down(event){
  if(!enabled()||event.button!==0)return;
  if(!pointers.size)suppressClick=false;
  pointers.add(event.pointerId);
  if(pointers.size>1||!event.isPrimary){
   suppressClick=true;
   clearGesture();
   return;
  }
  const source=event.target.closest?.('.exp-form-cell,.exp-form-type');
  if(!source||source.disabled||!root.contains(source))return;
  const slot=source.dataset.slot===undefined?null:Number(source.dataset.slot);
  gesture={
   source,slot,type:Number(source.dataset.type),id:event.pointerId,
   x:event.clientX,y:event.clientY,scrollLeft:roster.scrollLeft,mode:null,
  };
 }

 function dropTarget(event,active){
  const cell=cellAt(event);
  if(!cell||Number(cell.dataset.slot)===active.slot)return null;
  return active.slot!==null||cell.dataset.occupied==='false'?cell:null;
 }

 function startDrag(active){
  active.mode='drag';
  active.source.classList.add('is-drag-origin');
  ghost=doc.createElement('span');
  ghost.className='exp-form-drag';
  ghost.setAttribute('aria-hidden','true');
  ghost.style.pointerEvents='none';
  const unit=active.source.querySelector('.exp-form-unit');
  ghost.textContent=unit?unit.textContent+' '+active.source.querySelector('.exp-form-count').textContent:
   active.source.querySelector('span').textContent;
  root.append(ghost);
 }

 function move(event){
  const active=gesture;
  if(!active||active.id!==event.pointerId)return;
  if(!enabled()){
   reset();
   return;
  }
  const dx=event.clientX-active.x,dy=event.clientY-active.y;
  const portrait=active.slot===null;
  const draggable=portrait?active.source.dataset.empty==='false':active.source.dataset.occupied==='true';
  if(!active.mode){
   if(Math.hypot(dx,dy)<DRAG_DISTANCE)return;
   suppressClick=true;
   const scroll=portrait&&roster.scrollWidth>roster.clientWidth&&Math.abs(dx)>1.5*Math.abs(dy);
   active.mode=scroll?'scroll':draggable?'drag':'blocked';
   if(active.mode==='blocked')return;
   try{active.source.setPointerCapture(active.id)}catch{
    clearGesture();
    return;
   }
   if(active.mode==='drag')startDrag(active);
  }
  if(active.mode==='scroll'){
   if(draggable&&event.clientY<roster.getBoundingClientRect().top-8){
    roster.scrollLeft=active.scrollLeft;
    startDrag(active);
   }else roster.scrollLeft=active.scrollLeft-dx;
  }
  if(active.mode==='drag'){
   ghost.style.left=event.clientX+'px';
   ghost.style.top=event.clientY+'px';
   setTarget(dropTarget(event,active));
  }
 }

 function up(event){
  pointers.delete(event.pointerId);
  const active=gesture;
  if(!active||active.id!==event.pointerId)return;
  const target=active.mode==='drag'&&enabled()?dropTarget(event,active):null;
  if(Math.hypot(event.clientX-active.x,event.clientY-active.y)>=DRAG_DISTANCE)suppressClick=true;
  clearGesture();
  if(target)onDrop({from:active.slot,type:active.type,to:Number(target.dataset.slot)});
 }

 function cancel(event){
  // Touch implicitly captures the innermost element. Handing capture to its
  // button must not cancel the gesture when that child loses capture.
  if(event.type==='lostpointercapture'&&event.target!==gesture?.source)return;
  pointers.delete(event.pointerId);
  if(gesture?.id===event.pointerId){
   suppressClick=true;
   clearGesture();
  }
 }

 function click(event){
  if(suppressClick&&(event.pointerType||event.detail>0)){
   event.preventDefault();
   event.stopImmediatePropagation();
  }
 }

 function wheel(event){
  if(roster.scrollWidth<=roster.clientWidth||event.deltaX||!event.deltaY||event.ctrlKey)return;
  event.preventDefault();
  const scale=event.deltaMode===1?16:event.deltaMode===2?roster.clientWidth:1;
  roster.scrollLeft+=event.deltaY*scale;
 }

 const listeners=[
  [doc,'pointerdown',down,true],[doc,'pointermove',move,true],[doc,'pointerup',up,true],
  [doc,'pointercancel',cancel,true],[root,'lostpointercapture',cancel,true],
  [root,'click',click,true],[roster,'wheel',wheel,{passive:false}],
 ];
 for(const [node,event,handler,options] of listeners)node.addEventListener(event,handler,options);
 return {reset,dispose(){
  for(const [node,event,handler,options] of listeners)node.removeEventListener(event,handler,options);
  reset();
 }};
}
