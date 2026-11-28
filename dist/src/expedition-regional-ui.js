import {regionDefinition,regionState} from './regions/registry.js';

export const regionNames=Object.freeze({valley:'河谷远征',north:'北境驿路',desert:'赤沙焦土'});
const routeDirections=Object.freeze({
 'valley:north':'山口 · 进入北境', 'north:valley':'西南 · 返回河谷',
 'north:desert':'东北 · 进入赤沙焦土', 'desert:north':'西南 · 返回北境',
});
export const routeLabel=(from,to)=>routeDirections[from+':'+to]??regionNames[to];

export function expeditionMapProgress(profile){
 const e=profile.expedition,def=regionDefinition(e.currentRegion),map=def?.engine?.config;
 const state=regionState(e);
 const cells=map?Math.ceil(map.width/map.cell)*Math.ceil(map.height/map.cell):198;
 const explored='已探索 '+Math.round(state.explored.length/cells*100)+'%';
 if(!map)return `${explored} · 据点 ${e.forts.length}/3 · 奇遇 ${e.events.length}/4`;
 if(map.id==='desert')return `${explored} · 烽火 ${state.outposts.length}/${map.outposts.length} · 辎重${state.disruptedConvoys.length?'已截':'待截'}`;
 const connected=def.engine.connectedOutposts(state).length;
 return `${explored} · 连通驿站 ${connected}/${map.outposts.length} · 关隘 ${state.forts.length}/${map.forts.length+1}`;
}

export function regionTravelMarkup(current,routes){
 return `<div class="exp-modal-back ui-modal-backdrop"><section class="exp-modal ui-modal exp-region-travel" role="dialog" aria-modal="true" aria-labelledby="region-travel-title">
  <h2 id="region-travel-title">${regionNames[current]}</h2>
  <div class="exp-region-travel-routes">${routes.map(route=>`<article>
   <div><b>${routeLabel(current,route.to)}</b><p>${route.unlocked?(route.nearby?'已到达入口':'可自动行军至入口'):route.locked}</p></div>
   <button data-exp="region-travel-choice" data-region="${route.to}" ${route.unlocked?'':'disabled'}>${route.unlocked?(route.nearby?'穿过入口':'前往入口'):'未开放'}</button>
  </article>`).join('')}</div>
  <button data-exp="region-travel-close" class="exp-region-travel-close ui-close" aria-label="返回地图">×</button>
 </section></div>`;
}
