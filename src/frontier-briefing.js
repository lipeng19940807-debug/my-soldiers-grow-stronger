import {frontierIntel} from './frontier-intel.js';
import {FRONTIER,frontierStatus} from './expedition.js';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const roles={frontline:'前排',ranged:'远程',healing:'治疗'};
const roster=(rows,enemy=false)=>rows.map(r=>`<li><canvas data-intel-portrait="${r.type}" aria-hidden="true" class="${enemy?'enemy-portrait':''}"></canvas><div><b>${esc(r.name)} <strong>${r.count}</strong></b><small>${r.level}级 · ${roles[r.role]}</small>${enemy?`<span>${esc(r.ability)}</span>`:''}</div></li>`).join('');
export function frontierBriefingMarkup(profile,encounter,repeatTier=1){
 const intel=frontierIntel(profile,{...encounter,kind:'frontier'}),available=Math.min(8,encounter.wins||0),selected=Math.max(1,Math.min(available||1,repeatTier));
 const previous=available?frontierStatus(profile,{repeat:true,tier:selected}):null;
 return `<div class="exp-modal-back frontier-briefing-back"><section class="frontier-briefing" role="dialog" aria-modal="true" aria-labelledby="frontier-title">
 <header><small>山口前线 · 出征情报 · 上下滑动查看</small><h2 id="frontier-title">${esc(encounter.name)}</h2><button class="frontier-close" data-exp="event-choice" data-choice="leave" aria-label="关闭出征情报">×</button></header>
 <div class="frontier-columns"><section class="frontier-enemy"><h3>敌军编成</h3><div class="frontier-totals"><b>${intel.enemy.total} 人</b><b>${encounter.difficulty} 级</b><b>${{forest:'林地',bridge:'石桥',plain:'平原'}[encounter.terrain]||'战场'}</b></div><ul class="frontier-roster">${roster(intel.enemy.roster,true)}</ul>${intel.newEnemyTypes.length?`<small class="frontier-new">本阶新增：${intel.newEnemyTypes.map(r=>esc(r.name)).join('、')}</small>`:''}</section>
 <section class="frontier-player"><h3>我军准备</h3><div class="frontier-totals"><b>出征 ${intel.player.total} 人</b><small>前排 ${intel.player.roles.frontline} · 远程 ${intel.player.roles.ranged} · 治疗 ${intel.player.roles.healing}</small></div><ul class="frontier-roster frontier-player-roster">${roster(intel.player.roster)||'<li>还没有编入出征士兵</li>'}</ul><div class="frontier-advice">${intel.facts.slice(0,2).map(f=>`<article><b>${esc(f.title)}</b><p>${esc(f.fact)} ${esc(f.advice)}</p></article>`).join('')||'<article><b>检查布阵与技能</b><p>人数和等级不能保证获胜。结合敌军编成调整首发，并在战斗中使用鼓舞与治疗。</p></article>'}</div></section></div>
 <div class="frontier-rules"><span>阵亡扣库存，不自动补满</span><span>每方最多500在场，其余有限后备</span><span>治疗不复活；灵医连续受疗递减</span></div>
 <p class="frontier-rewards">基础战利品：<b>${encounter.loot.gold} 金 · ${encounter.loot.food} 粮</b> · ${encounter.loot.materials} 营材 · ${encounter.loot.spirit} 灵材<br><small>胜利开放等级上限 ${encounter.nextLevelCap}；研究增量与库存上限以实际结算为准。</small></p>
 ${available?`<div class="frontier-repeat"><label>恢复兵力可重战 <select data-frontier-tier aria-label="选择已胜战场">${Array.from({length:available},(_,i)=>`<option value="${i+1}" ${i+1===selected?'selected':''}>${i+1}阶 · ${FRONTIER[i].enemyCount}人</option>`).join('')}</select></label><span>${previous.difficulty}级敌军 · 基础 ${previous.loot.gold}金 / ${previous.loot.food}粮 · 不升阶</span><button data-exp="event-choice" data-choice="repeat">重战 ${selected} 阶</button></div>`:''}
 <footer><button data-exp="event-choice" data-choice="leave">暂时绕行</button><button class="frontier-prepare" data-exp="frontier-prepare">整编军队</button><button class="exp-primary" data-exp="event-choice" data-choice="fight" ${intel.player.total?'':'disabled'}>前往布阵 · ${encounter.tier}阶</button></footer><small class="frontier-footnote">${esc(intel.levelComparisonNote)}</small>
 </section></div>`;
}
