import {treeUnitArt} from './tree-art-frames.js';
const images=new Map();
const battlefieldArt={
 bridge:{normal:'squad-bridge.jpg',wide:'wide-bridge.jpg'},
 plain:{normal:'squad-plain.jpg',wide:'wide-plain.jpg'},
 forest:{normal:'squad-forest.jpg',wide:'wide-forest.jpg'},
};
const siteArt={'east-camp':'region-east-camp.jpg','north-pass':'north-pass.jpg','north-citadel':'north-citadel.jpg','desert-approach':'desert-approach.jpg','desert-citadel':'desert-citadel.jpg'};
export function battlefieldLandscape(battle){
 if(battle.scenicField&&Object.hasOwn(siteArt,battle.site))return asset('expedition/'+siteArt[battle.site]);
 const terrain=battlefieldArt[battle.terrain];
 if(!battle.scenicField||!terrain)return null;
 return asset('expedition/'+(battle.wideField?terrain.wide:terrain.normal));
}

export const SQUAD_ATLAS='expedition/squad-troops.png';
export const SQUAD_FRAMES=[[86,19,127,195],[360,24,168,190],[671,8,127,206],
 [18,240,224,201],[352,228,183,214],[671,232,142,210]];
export function asset(name){let image=images.get(name);if(!image){image=new Image();image.src=new URL('../assets/'+name,import.meta.url).href;images.set(name,image)}return image.complete&&image.naturalWidth?image:null}
export function formationPortrait(canvas,type){
 if(type>=3){unitPortrait(canvas,type);return}
 let tries=0;
 const paint=()=>{
  if(!canvas.isConnected)return;
  const sheet=asset(SQUAD_ATLAS);
  if(!sheet){
   if(++tries<90)requestAnimationFrame(paint);else unitPortrait(canvas,type);
   return;
  }
  const dpr=Math.min(devicePixelRatio||1,2),w=canvas.clientWidth*dpr,h=canvas.clientHeight*dpr;
  [canvas.width,canvas.height]=[w,h];
  const [x,y,sw,sh]=SQUAD_FRAMES[type];
  const scale=Math.min(w/sw,h/(sh*.65));
  const width=sw*scale,height=sh*scale;
  canvas.getContext('2d').drawImage(sheet,x,y,sw,sh,(w-width)/2,0,width,height);
 };
 paint();
}
export function sprite(c,index,x,y,w,h){const a=asset('expedition/atlas.png');if(!a)return false;const sw=a.naturalWidth/3,sh=a.naturalHeight/2;c.drawImage(a,index%3*sw,Math.floor(index/3)*sh,sw,sh,x,y,w,h);return true}
export function unitPortrait(canvas,type){if(!canvas)return;let tries=0;const paint=()=>{if(!canvas.isConnected)return;const dpr=Math.min(devicePixelRatio||1,2),w=canvas.clientWidth||120,h=canvas.clientHeight||140;canvas.width=w*dpr;canvas.height=h*dpr;const c=canvas.getContext('2d');c.scale(dpr,dpr);if(type<3){const a=asset('expedition/atlas.png');if(a){const size=Math.min(w,h);sprite(c,type,(w-size)/2,(h-size)/2,size,size);return}}else{const info=treeUnitArt(type<14?14:type),a=info&&asset('tree/'+info.file+'.png'),f=info?.frame;if(a&&f){const scale=Math.min(w/f.w,h/f.h);c.drawImage(a,f.x,f.y,f.w,f.h,(w-f.w*scale)/2,(h-f.h*scale)/2,f.w*scale,f.h*scale);return}}if(tries++<180)requestAnimationFrame(paint);else canvas.setAttribute('aria-label','兵种插图暂未加载')} ;paint()}
