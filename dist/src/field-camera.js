// Presentation-only camera. Coordinates are CSS pixels, never backing-store/DPR pixels.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const dimensions=b=>({width:b?.fieldWidth||b?.width||1600,height:b?.fieldHeight||b?.height||900});
export const createFieldCamera=(field,zoom=1)=>{const {width,height}=dimensions(field);return {zoom,x:width/2,y:height/2,...(width!==1600||height!==900?{width,height}:{})}};
export function constrainCamera(camera,field=camera){const {width,height}=dimensions(field);camera.zoom=clamp(Number(camera.zoom)||1,1,4);camera.x=clamp(Number.isFinite(Number(camera.x))?Number(camera.x):width/2,width/2/camera.zoom,width-width/2/camera.zoom);camera.y=clamp(Number.isFinite(Number(camera.y))?Number(camera.y):height/2,height/2/camera.zoom,height-height/2/camera.zoom);return camera}
export function cameraProjection(base,camera){const {width,height}=dimensions(base);constrainCamera(camera,base);const scaleX=base.scaleX*camera.zoom,scaleY=base.scaleY*camera.zoom;return {...base,scale:scaleX,scaleX,scaleY,ox:base.ox+width/2*base.scaleX-camera.x*scaleX,oy:base.oy+height/2*base.scaleY-camera.y*scaleY}}
export const fieldPoint=(p,x,y)=>({x:(x-p.ox)/p.scaleX,y:(y-p.oy)/p.scaleY});
export const insideField=(base,x,y)=>{const {width,height}=dimensions(base);return x>=base.ox&&x<=base.ox+width*base.scaleX&&y>=base.oy&&y<=base.oy+height*base.scaleY};
export function zoomCamera(camera,base,zoom,x=base.ox+dimensions(base).width/2*base.scaleX,y=base.oy+dimensions(base).height/2*base.scaleY){const before=fieldPoint(cameraProjection(base,camera),x,y);camera.zoom=clamp(zoom,1,4);const after=fieldPoint(cameraProjection(base,camera),x,y);camera.x+=before.x-after.x;camera.y+=before.y-after.y;constrainCamera(camera,base)}
export function panCamera(camera,base,dx,dy){camera.x-=dx/(base.scaleX*camera.zoom);camera.y-=dy/(base.scaleY*camera.zoom);constrainCamera(camera,base)}
export function cameraView(camera,field){
 const {width,height}=dimensions(field);
 const viewWidth=width/camera.zoom,viewHeight=height/camera.zoom;
 return {x:camera.x-viewWidth/2,y:camera.y-viewHeight/2,width:viewWidth,height:viewHeight};
}

export function focusCamera(camera,field,x,y,homeZoom){
 if(camera.zoom<=1)camera.zoom=homeZoom;
 camera.x=x;
 camera.y=y;
 constrainCamera(camera,field);
}
/** A drag or any multi-touch gesture can never fall through to a ground command. */
export function bindFieldCamera(canvas,root,camera,{base,enabled=()=>true,movable=true,onTap=()=>{},homeZoom=1}){
 const pointers=new Map(),listeners=[];let consumed=false,pinch=null;
 const on=(el,name,fn,opts)=>{el.addEventListener(name,fn,opts);listeners.push(()=>el.removeEventListener(name,fn,opts))};
 const point=e=>{const r=canvas.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}};
 const pair=()=>{const [a,b]=[...pointers.values()];return a&&b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)}:null};
 const hud=()=>{
  const el=root.querySelector('[data-camera-label]');
  if(el)el.textContent=camera.zoom.toFixed(1)+'×';
  for(const [action,disabled] of [['out',camera.zoom<=1],['in',camera.zoom>=4]]){
   const button=root.querySelector(`[data-camera="${action}"]`);
   if(button)button.disabled=disabled;
  }
  const overview=root.querySelector('[data-camera="reset"]');
  if(overview&&homeZoom>1)overview.textContent=camera.zoom<=1?'交锋':'全图';
 };
 const reset=()=>{const ids=[...pointers.keys()];pointers.clear();pinch=null;consumed=true;for(const id of ids)try{if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id)}catch{}};
 on(canvas,'pointerdown',e=>{if(!enabled()||e.button!==undefined&&e.button!==0)return;const p=point(e);if(!insideField(base(),p.x,p.y))return;e.preventDefault();if(!pointers.size)consumed=false;pointers.set(e.pointerId,{...p,startX:p.x,startY:p.y});try{canvas.setPointerCapture(e.pointerId)}catch{reset();return}if(pointers.size>1){consumed=true;pinch=pair()}});
 on(canvas,'pointermove',e=>{const old=pointers.get(e.pointerId);if(!old)return;if(!enabled()){reset();return}e.preventDefault();const p=point(e);pointers.set(e.pointerId,{...old,...p});if(pointers.size>1){consumed=true;const next=pair();if(movable&&pinch&&next&&pinch.d>4){const b=base();zoomCamera(camera,b,camera.zoom*next.d/pinch.d,pinch.x,pinch.y);panCamera(camera,b,next.x-pinch.x,next.y-pinch.y)}pinch=next;hud()}else if(consumed||Math.hypot(p.x-old.startX,p.y-old.startY)>7){consumed=true;if(movable){panCamera(camera,base(),p.x-old.x,p.y-old.y);hud()}}});
 on(canvas,'pointerup',e=>{const old=pointers.get(e.pointerId);if(!old)return;const p=point(e),tap=!consumed&&pointers.size===1&&Math.hypot(p.x-old.startX,p.y-old.startY)<=7;pointers.delete(e.pointerId);pinch=pair();if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);if(tap&&enabled()&&insideField(base(),p.x,p.y))onTap(fieldPoint(cameraProjection(base(),camera),p.x,p.y),p);});
 for(const name of ['pointercancel','lostpointercapture'])on(canvas,name,e=>{if(pointers.has(e.pointerId))reset()});
 if(movable)on(canvas,'wheel',e=>{const p=point(e);if(!enabled()||!insideField(base(),p.x,p.y))return;e.preventDefault();zoomCamera(camera,base(),camera.zoom*Math.exp(-clamp(e.deltaY,-100,100)*.003),p.x,p.y);hud()},{passive:false});
 for(const button of root.querySelectorAll('[data-camera]'))on(button,'click',e=>{
  e.preventDefault();e.stopPropagation();
  if(!enabled())return;
  reset();
  if(button.dataset.camera==='reset'){
   Object.assign(camera,createFieldCamera(base(),camera.zoom<=1?homeZoom:1));
  }else zoomCamera(camera,base(),camera.zoom*(button.dataset.camera==='in'?1.25:.8));
  hud();
 });
 const miniMap=root.querySelector('[data-camera-map]');
 if(miniMap){
  on(miniMap,'click',e=>{
   if(!enabled())return;
   reset();
   const b=base(),{width,height}=dimensions(b);
   const bounds=miniMap.querySelector('canvas').getBoundingClientRect();
   if(e.detail===0||!bounds.width||!bounds.height){
    Object.assign(camera,createFieldCamera(b,homeZoom));
   }else focusCamera(camera,b,(e.clientX-bounds.left)/bounds.width*width,(e.clientY-bounds.top)/bounds.height*height,homeZoom);
   hud();
  });
  on(miniMap,'keydown',e=>{
   const axis={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
   if(!axis||!enabled())return;
   e.preventDefault();e.stopPropagation();
   reset();
   const b=base(),{width,height}=dimensions(b);
   focusCamera(camera,b,camera.x+axis[0]*width*.18,camera.y+axis[1]*height*.18,homeZoom);
   hud();
  });
 }
 hud();return {reset,dispose(){reset();listeners.forEach(fn=>fn())}};
}
