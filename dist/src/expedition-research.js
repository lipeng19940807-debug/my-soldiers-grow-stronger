import {EXPEDITION_SYNERGIES} from './expedition-synergies.js';
import {TREE_BY_ID,treeChapterLimit,playableTreeNodes} from './tree-data.js';
import {treeChapter,treeHas,treeStatus} from './tree-progression.js';

function openResearchSteps(profile,id){
 if(treeHas(profile,id))return [];
 const node=TREE_BY_ID.get(id);
 if(node.chapter>=treeChapterLimit(profile))return [];
 if([...node.requires,...node.built].every(req=>treeHas(profile,req)))return [id];
 return [...node.requires,...node.built].flatMap(req=>openResearchSteps(profile,req));
}

export function expeditionResearchTarget(profile){
 const chapter=treeChapter(profile),candidates=[];
 for(const pair of EXPEDITION_SYNERGIES){
  const missing=pair.nodes.filter(id=>!treeHas(profile,id));
  if(!missing.length||missing.some(id=>TREE_BY_ID.get(id).chapter>=treeChapterLimit(profile)))continue;
  if(!pair.nodes.some(id=>treeHas(profile,id))&&Math.max(...pair.nodes.map(id=>TREE_BY_ID.get(id).chapter))>chapter+1)continue;
  for(const id of new Set(missing.flatMap(id=>openResearchSteps(profile,id)))){
   const {node,state,missingResources}=treeStatus(profile,id);
   candidates.push({node,state,missingResources,pair,score:
    (state==='ready'?20:0)+(pair.nodes.includes(id)?5:0)+(2-missing.length)*4+node.chapter});
  }
 }
 candidates.sort((a,b)=>b.score-a.score);
 if(candidates.length)return candidates[0];
 const next=playableTreeNodes(profile).find(node=>
  (node.lane==='T'||node.lane==='X')&&node.chapter<=chapter+1&&treeStatus(profile,node.id).state==='ready');
 return next?{node:next,state:'ready',missingResources:[]}:null;
}

const resourceNames={gold:'金币',materials:'营材',spirit:'灵材'};
export function researchTargetStatus(target){
 if(target.state==='ready')return '可进行';
 return '还需 '+target.missingResources.map(({key,amount})=>amount+' '+resourceNames[key]).join('、');
}
