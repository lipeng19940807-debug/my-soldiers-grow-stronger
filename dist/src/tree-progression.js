import {TREE_NODES,PLAYABLE_TREE_NODES,TREE_BY_ID,TREE_UNIT_OFFSET,IMPLEMENTED_TREE_CHAPTERS,treeChapterLimit,playableTreeNodes} from './tree-data.js';
import {normalizeProgression,unlockedUnits} from './progression.js';
export const CAMP_SLOTS=24;
const uniq=a=>[...new Set(a)];
const safe=v=>Number.isSafeInteger(v)&&v>=0&&v<=1e9;
export function emptyTree(){return {version:1,learned:[],blueprints:[],buildings:{},recruited:[],veteranUnits:[]}}
/** No disk writes. Preserve legacy research effects and old unit IDs, never grant a new unit. */
export function normalizeTree(profile){
 const p=normalizeProgression(profile);
 if(p.tree)return {...p,tree:structuredClone(p.tree)};
 const veteran=unlockedUnits(p),progress=p.cleared?.length||0;
 if(progress>=2)veteran.push(5);
 if(progress>=3&&veteran.includes(3))veteran.push(6);
 if(progress>=3&&veteran.includes(4))veteran.push(7);
 return {...p,tree:{...emptyTree(),veteranUnits:uniq(veteran),migratedFrom:'0.3.0',legacyLearned:[...p.progression.learned]}};
}
export function treeHas(p,id){const t=p.tree;if(!t)return false;return id[0]==='B'?Object.hasOwn(t.buildings,id):id[0]==='U'?t.recruited.includes(id):t.learned.includes(id)}
export function treeType(id){return TREE_UNIT_OFFSET+Number(id.slice(1))-1}
export function treeId(type){return 'U'+String(type-TREE_UNIT_OFFSET+1).padStart(2,'0')}
export function treeUnitAvailable(p,type){
 if(!Number.isInteger(type)||type<0)return false;
 if(type<3)return true;
 if(type<14)return p.tree?.veteranUnits?.includes(type)||false;
 const id=treeId(type),n=TREE_BY_ID.get(id);
 return !!n&&n.chapter<treeChapterLimit(p)&&treeHas(p,id)&&n.requires.every(id=>treeHas(p,id))&&n.built.every(id=>treeHas(p,id));
}
export function treeStatus(profile,id){
 const n=TREE_BY_ID.get(id),p=normalizeTree(profile);
 if(!n)return {state:'unknown',node:null,missing:[]};
 const missing=[...n.requires,...n.built].filter(id=>!treeHas(p,id));
 const missingResources=Object.entries(n.cost).filter(([k,v])=>(p[k]||0)<v).map(([key,v])=>({key,amount:v-(p[key]||0)}));
 const complete=treeHas(p,id),state=n.chapter>=treeChapterLimit(p)?'planned':complete?'done':missing.length?'locked':missingResources.length?'poor':'ready';
 return {state,node:n,missing,missingResources,blueprint:n.lane==='B'&&n.requires.every(id=>treeHas(p,id))};
}
function refreshBlueprints(p){p.tree.blueprints=uniq([...p.tree.blueprints,...playableTreeNodes(p).filter(n=>n.lane==='B'&&n.requires.every(id=>treeHas(p,id))).map(n=>n.id)])}
export function transactTree(profile,{kind,id,slot}={}){
 const p=normalizeTree(profile),s=treeStatus(p,id),n=s.node;
 const fail=reason=>({ok:false,reason,profile:p,status:s});
 if(kind==='equip'){
  if(n?.chapter>=4)return fail('expedition-only');
  if(!n||n.lane!=='U'||!treeUnitAvailable(p,treeType(id)))return fail('not-recruited');
  if(!Number.isInteger(slot)||slot<0||slot>2)return fail('invalid-slot');
  const type=treeType(id),roster=[...(p.loadout||[0,1,2])];
  if(roster.includes(type))return fail('already-equipped');
  roster[slot]=type;p.loadout=roster;return {ok:true,profile:p,status:s};
 }
 if(!n||s.state!=='ready')return fail(s.state);
 if(({T:'research',X:'research',B:'build',U:'recruit'})[n.lane]!==kind)return fail('wrong-action');
 if(kind==='build'){
  if(!Number.isInteger(slot)||slot<0||slot>=CAMP_SLOTS)return fail('invalid-slot');
  if(Object.values(p.tree.buildings).includes(slot))return fail('occupied');
 }
 for(const [k,v]of Object.entries(n.cost)){if(!safe(p[k]||0))return fail('invalid-resource');p[k]=(p[k]||0)-v}
 if(kind==='research')p.tree.learned.push(id);
 if(kind==='build')p.tree.buildings[id]=slot;
 if(kind==='recruit')p.tree.recruited.push(id);
 refreshBlueprints(p);
 return {ok:true,profile:p,status:treeStatus(p,id)};
}
export function treeProgress(p){return playableTreeNodes(p).filter(n=>treeHas(p,n.id)).length}
export function treeChapter(p){return Math.min(treeChapterLimit(p)-1,Math.max(0,...playableTreeNodes(p).filter(n=>treeHas(p,n.id)).map(n=>n.chapter)))}
/** Validate known records strictly; old schema-1 files without tree stay valid. */
export function validateTree(t){
 if(t===undefined)return true;
 if(!t||typeof t!=='object'||Array.isArray(t)||t.version!==1)return false;
 const ids=(a,lane)=>Array.isArray(a)&&a.length<=240&&a.every(x=>typeof x==='string'&&x.length<80&&(!TREE_BY_ID.has(x)||lane.includes(x[0])))&&new Set(a).size===a.length;
 if(!ids(t.learned,'TX')||!ids(t.blueprints,'B')||!ids(t.recruited,'U')||!Array.isArray(t.veteranUnits)||t.veteranUnits.some(i=>!Number.isInteger(i)||i<0||i>13))return false;
 if(!t.buildings||typeof t.buildings!=='object'||Array.isArray(t.buildings)||Object.keys(t.buildings).length>CAMP_SLOTS)return false;
 if(Object.entries(t.buildings).some(([k,v])=>!/^B\d{2}$/.test(k)||!Number.isInteger(v)||v<0||v>=CAMP_SLOTS))return false;
 if(new Set(Object.values(t.buildings)).size!==Object.values(t.buildings).length)return false;
 if(t.blueprints.some(id=>TREE_BY_ID.get(id)?.chapter>=IMPLEMENTED_TREE_CHAPTERS))return false;
 const p={tree:t};
 for(const id of [...t.learned,...Object.keys(t.buildings),...t.recruited]){
  const n=TREE_BY_ID.get(id);
  if(n&&(n.chapter>=IMPLEMENTED_TREE_CHAPTERS||![...n.requires,...n.built].every(req=>treeHas(p,req))))return false;
 }
 return true;
}
