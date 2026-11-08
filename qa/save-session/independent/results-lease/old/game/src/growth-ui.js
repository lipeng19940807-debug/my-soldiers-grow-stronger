import {CIVILIZATION_NODES,PROGRESSION_NODES,nodeStatus} from './progression.js';
import {UNITS,upgradeCost} from './game.js';

const eras = {P:'原始部落', S:'旧石器', N:'新石器'};
const statusLabels = {learned:'已学', available:'可研究', locked:'有前置', unaffordable:'资源不足'};
const byId = new Map(PROGRESSION_NODES.map(node => [node.id,node]));
const legacy = PROGRESSION_NODES.filter(node => !node.era);
const nodesOn = page => page === 'legacy' ? legacy : CIVILIZATION_NODES.filter(node => node.era === page);
const eraUnlock = {S:'S01', N:'N01'};

function groupsFor(node){
 return node.requires.map(group => Array.isArray(group) ? group : [group]);
}

function costLabel(gold, materials){
 return [gold && gold+' 金币',materials && materials+' 营材'].filter(Boolean).join(' + ') || '免费';
}

function unitTraining(profile,ui){
 return '<section class="growth-training training-panel"><h2>部队训练</h2><p>提升基础兵种等级。文明研究在上方的时代页内进行。</p><div class="training">'+UNITS.slice(0,3).map((unit,i)=>{
  const level=profile.upgrades[i]||0;
  const cost=upgradeCost(profile,i);
  return `<article><b>${unit.name} Lv.${level+1}</b><small>${unit.role}</small><button data-train="${i}" ${profile.gold<cost||level>=10?'disabled':''}>${level>=10?'已满级':cost+' 金币升级'}</button></article>`;
 }).join('')+`</div><p class="growth-notice${ui.error?' error':''}" role="status" aria-live="polite">${ui.message}</p></section>`;
}

function renderNodeList(nodes, selected, states, page){
 const groups=new Map();
 const legacyNames={common:'共同基础',technology:'科技方向',cultivation:'修仙方向'};
 for(const node of nodes){
  const label=node.category||legacyNames[node.direction];
  if(!groups.has(label))groups.set(label,[]);
  groups.get(label).push(node);
 }
 const description=page==='legacy'?'原有修仙、科技研究。两条路线可继续独立学习。':'先选节点看效果，确认后才会消耗资源。';
 return `<section class="growth-node-list" aria-label="研究列表"><p class="growth-list-intro">${description}</p>${[...groups].map(([label,items])=>
  `<section class="growth-group"><h2>${label}</h2><div>${items.map(node=>{
   const status=states.get(node.id);
   return `<button class="growth-node ${status.state}" data-growth-node="${node.id}" aria-pressed="${node.id===selected}"><b>${node.name}</b><small>${statusLabels[status.state]} · ${costLabel(node.cost,node.materialCost)}</small></button>`;
  }).join('')}</div></section>`
 ).join('')}</section>`;
}

function renderRequirements(node,states){
 const groups=groupsFor(node);
 if(!groups.length)return '';
 const html=groups.map(group=>{
  const complete=group.some(id=>states.get(id)?.state==='learned');
  const buttons=group.map(id=>{
   const learned=states.get(id)?.state==='learned';
   return `<button data-growth-prerequisite="${id}" class="${learned?'met':''}">${learned?'✓ ':''}${byId.get(id)?.name||id}</button>`;
  }).join('');
  return `<div class="growth-req-row"><span>${complete?'已满足':group.length>1?'任选其一':'须先学习'}</span>${buttons}</div>`;
 }).join('');
 return `<div class="growth-req"><h3>前置条件${groups.length>1?' · 各组均需满足':''}</h3>${html}</div>`;
}

function eraPreview(node,profile){
 if(node.id==='S01')return '木棒 → 嵌石棒，徒手投石换用整形石弹。换代后可继续研究石器与新兵种。';
 const spear=nodeStatus(profile,'S06').state==='learned'?'，石矛 → 磨刃矛':'';
 return '嵌石棒 → 磨石镶棍'+spear+'。换代后可继续研究木作与弓术。';
}

function renderDetail(node,profile,states,ui){
 const status=states.get(node.id);
 const cost=costLabel(node.cost,node.materialCost);
 const available=status.state==='available';
 const advancement=node.id==='S01'||node.id==='N01';
 const confirming=available&&advancement&&ui.confirming===node.id;
 const missingGold=Math.max(0,node.cost-profile.gold);
 const missingMaterials=Math.max(0,(node.materialCost||0)-(profile.materials||0));
 const missing=[missingGold&&missingGold+' 金币',missingMaterials&&missingMaterials+' 营材'].filter(Boolean).join('、');
 const returnButton=ui.history.length?'<button data-growth-back>‹ 返回上一节点</button>':'';
 const equipHint=node.unlockUnit!=null||node.effects?.some(effect=>effect.type==='unitUnlock')?'<p>解锁后可在出征前加入编队。</p>':'';
 const confirm=confirming?`<div class="growth-confirm"><h3>确认换代</h3><p>${eraPreview(node,profile)}</p><p>余额变化　金币 ${profile.gold} → ${profile.gold-node.cost}　营材 ${profile.materials||0} → ${(profile.materials||0)-(node.materialCost||0)}</p></div>`:'';
 let actions='';
 if(available){
  actions=confirming?`<button data-growth-cancel>取消</button><button class="primary" data-growth-buy="${node.id}">确认换代</button>`
   :advancement?`<button class="primary" data-growth-preview="${node.id}">预览换代</button>`
   :`<button class="primary" data-growth-buy="${node.id}">研究 · ${cost}</button>`;
 }
 if(status.state==='unaffordable')actions='<button data-action="levels">出征获取资源</button>';
 const note=status.state==='unaffordable'?`还差 ${missing}。挑战关卡可获得金币，胜利可获得营材。`:
  status.state==='locked'?'点前置节点查看所需研究。':status.state==='learned'?'已研究，战斗效果在下次出征时生效。':'';
 const message=ui.message||note;
 return `<section class="growth-detail" aria-label="节点详情"><div class="growth-detail-body">${returnButton}<div class="growth-detail-head"><span class="eyebrow">${node.id} · ${node.era?eras[node.era]:'旧版研究'}</span><span class="growth-pill ${status.state}">${statusLabels[status.state]}</span></div><h2>${node.name}</h2><p class="growth-effect">${node.trialDescription||node.description}</p>${equipHint}<p class="growth-cost"><b>研究消耗</b> ${cost}</p>${renderRequirements(node,states)}${confirm}</div><div class="growth-actions"><p class="growth-notice${ui.error?' error':''}" role="status" aria-live="polite">${message}</p>${actions}</div></section>`;
}

export function growthMarkup(profile,ui){
 const states=new Map(PROGRESSION_NODES.map(node=>[node.id,nodeStatus(profile,node.id)]));
 if(!ui.page){
  ui.page=states.get('N01').state==='learned'?'N':states.get('S01').state==='learned'?'S':'P';
 }
 const nodes=nodesOn(ui.page);
 if(ui.page!=='training'&&!nodes.some(node=>node.id===ui.selected)){
  ui.selected=(nodes.find(node=>states.get(node.id).state==='available')||nodes[0]).id;
 }
 const learned=CIVILIZATION_NODES.filter(node=>states.get(node.id).state==='learned').length;
 const tabs=[...Object.entries(eras),['legacy','旧版研究'],['training','部队训练']];
 return `<main class="shell growth-shell"><header class="growth-header"><button data-action="home">‹ 营地</button><div><b>军营 / 发展</b><small>文明进度 ${learned}/${CIVILIZATION_NODES.length}</small></div><div class="growth-wallet"><span>金币 <strong>${profile.gold}</strong></span><span>营材 <strong>${profile.materials||0}</strong></span><span>灵材 <strong>${profile.spirit||0}</strong></span></div></header><nav class="growth-tabs" aria-label="发展分类">${tabs.map(([key,label])=>{
  const items=nodesOn(key);
  const count=items.filter(node=>states.get(node.id).state==='learned').length;
  const eraState=key==='P'||(eraUnlock[key]&&states.get(eraUnlock[key]).state==='learned')?'已进入':eras[key]?'待晋升':'';
  return `<button data-growth-page="${key}" aria-pressed="${key===ui.page}"><b>${label}</b>${items.length?`<small>${eraState?eraState+' · ':''}${count}/${items.length}</small>`:''}</button>`;
 }).join('')}</nav>${ui.page==='training'?unitTraining(profile,ui):`<div class="growth-workspace">${renderNodeList(nodes,ui.selected,states,ui.page)}${renderDetail(byId.get(ui.selected),profile,states,ui)}</div>`}</main>`;
}

export function growthPageForNode(id){
 const node=byId.get(id);
 return node && (node.era||'legacy');
}
