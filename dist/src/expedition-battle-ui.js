import {fieldHomeZoom,isDesertField} from './field-geometry.js';
import {activeExpeditionSynergies} from './expedition-synergies.js';
import {objectiveCaptureSeconds,objectiveControlRadius} from './field-objectives.js';
import {commandBar,updateCommandBar} from './expedition-command-ui.js';
import {formationBoardMarkup,formationCommandMarkup,formationPlacementLabel} from './expedition-formation-ui.js';
import {estimateFormationPower,liveBattlePower} from './field-power.js';
import {frontierIntel,visibleIntelFacts} from './frontier-intel.js';
import {FORTS,FRONTIER} from './expedition.js';
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button=(label,action,extra='')=>`<button data-exp="${action}" ${extra}>${label}</button>`;
const siteNames={'east-camp':'东路军寨地形','north-pass':'峡谷双桥','north-citadel':'瓮城双门','desert-approach':'赤沙流沙','desert-citadel':'流沙与工事'};
const terrainName={plain:'河谷平原',forest:'林地掩护',bridge:'石桥争夺'};
const combatCounts=s=>`我 ${s.active[0]} (+${s.reserve[0]}) · 敌 ${s.active[1]} (+${s.reserve[1]})`;
const fmtPower=n=>Math.max(0,Math.round(n||0)).toLocaleString('zh-CN');
function powerPanelMarkup(battle,deploy,formation){
 const data=deploy&&formation?estimateFormationPower(battle,formation.slots):liveBattlePower(battle);
 const pPct=Math.round(data.player.ratio*100),ePct=Math.round(data.enemy.ratio*100);
 return `<div class="exp-war-power ${deploy?'is-estimate':'is-live'}" aria-label="双方战力对比">
 <div class="exp-power-card is-player" data-power-side="player"><div><span>我军战力</span><strong data-power-val="player">${fmtPower(data.player.power)}</strong></div><div class="exp-power-sub"><em data-power-count="player">${data.player.count} 人</em>${deploy?'<small>首发预估</small>':`<i class="exp-power-bar"><b data-power-bar="player" style="width:${pPct}%"></b></i>`}</div></div>
 <div class="exp-power-card is-enemy" data-power-side="enemy"><div><span>敌军战力</span><strong data-power-val="enemy">${fmtPower(data.enemy.power)}</strong></div><div class="exp-power-sub"><em data-power-count="enemy">${data.enemy.count} 人</em>${deploy?'<small>首发预估</small>':`<i class="exp-power-bar"><b data-power-bar="enemy" style="width:${ePct}%"></b></i>`}</div></div>
 </div>`;
}
function battleTitle(encounter){
 if(encounter.name)return encounter.name;
 if(encounter.kind==='fort')return FORTS.find(fort=>fort.id===encounter.targetId)?.name??'据点攻坚';
 if(encounter.kind==='frontier'){
  const tier=FRONTIER.findIndex(field=>field.difficulty===encounter.difficulty)+1;
  return tier?'山口边境 '+tier+' 阶':'山口边境';
 }
 return '野外遭遇';
}
function battleIntelMarkup(battle,encounter,compact=false){
 if(!encounter?.enemyCount)return '';
 const intel=frontierIntel(battle.profile,encounter,{playerRows:battle.original[0]});
 return `<details class="exp-battle-intel"><summary>${compact?`敌军情报<span class="exp-intel-total"> · ${intel.enemy.total} 人</span>`:`敌军情报 · ${intel.enemy.total} 人 · ${intel.enemy.roster.length} 种兵<span>查看编成与提示</span>`}</summary><div class="exp-battle-intel-body"><h2>敌军编成</h2><ul class="exp-intel-roster">${intel.enemy.roster.map(r=>`<li><div><b>${escape(r.name)}</b><strong>${r.count} 人</strong><small>${r.level}级</small></div><p>${escape(r.ability)}</p></li>`).join('')}</ul><p class="exp-intel-own">我军：前排 ${intel.player.roles.frontline} · 远程 ${intel.player.roles.ranged} · 治疗 ${intel.player.roles.healing}</p>${visibleIntelFacts(intel.facts).map(f=>`<article class="exp-intel-fact"><b>${escape(f.title)}</b><p>${escape(f.fact)}</p><small>${escape(f.advice)}</small></article>`).join('')}<p class="exp-intel-note">旗圈内连续保持人数优势可夺点，我军需 ${objectiveCaptureSeconds(battle,0)} 秒。控制区半径 ${objectiveControlRadius(battle,0)}，我军远程射程 +${battle.fieldGrowth?.controlRange?18:12}%，驻守承伤 −10%。</p>${isDesertField(battle)?'<p class="exp-intel-note">赤色流沙带会拖慢双方行军，冲锋受影响更大。可沿坚地调兵。</p>':''}${battle.covers.some(c=>c.preset)?'<p class="exp-intel-note">红旗工事保护守军，浅金旗掩体双方可用。石槌可近身拆障，爆破与投弹可破坏预设工事。</p>':''}<p class="exp-intel-note">${escape(intel.notes[0])}</p></div></details>`;
}
export function battleMarkup({battle,mode=battle.phase,paused=false,initialRatio=1,battleSpeed=1,encounter={},formation=null,squadsCollapsed=false}){
 const scenic=battle.scenicField,wide=battle.wideField;
 const deploy=mode==='deploy',draft=deploy&&formation,s=battle.summary(),title=battleTitle(encounter??{});
 const synergies=deploy?activeExpeditionSynergies(battle.profile):[];
 const terrain=siteNames[battle.site]||(encounter.region==='north'&&battle.terrain==='plain'?'北境平原':terrainName[battle.terrain]);
 const subtitle=[terrain?.startsWith(title)?'':terrain,encounter.difficulty?encounter.difficulty+'级':''].filter(Boolean).join(' · ');
 const rallyCooldown=battle.skillCooldown('rally');
 return `<section class="exp-battle-scene ${deploy?'is-deploy':'is-combat'} ${draft?'has-formation':''} ${scenic?'is-scenic':''} ${wide?'is-wide-field':''} ${synergies.length?'has-synergies':''}" aria-label="${deploy?'战前布阵':'交战中'}">
 <canvas class="exp-field" aria-label="${draft&&!draft.cover?'战前布阵地形':deploy?'点击蓝色虚线区域放置'+(battle.coverMaterial()==='stone'?'低石墙':'木掩体'):'点地调遣小队，点友队护卫，拖动或双指缩放镜头'}"></canvas>
 ${draft?formationBoardMarkup(battle,draft):''}
 <div class="exp-hud-head">
 ${draft?'':`<nav class="exp-war-camera" aria-label="战场镜头"><button data-camera="out" aria-label="缩小战场">−</button><output data-camera-label>${fieldHomeZoom(battle).toFixed(1)}×</output><button data-camera="in" aria-label="放大战场">＋</button><button data-camera="reset">${wide?'全图':'全景'}</button></nav>`}
 <header class="exp-war-title"><span class="exp-war-seal">${deploy?'阵':'战'}</span><div><h1>${escape(title)}${!deploy&&paused?' · 已暂停':''}</h1><p>${escape(subtitle)}</p></div></header>
 ${scenic?powerPanelMarkup(battle,deploy,formation):''}
 <div class="exp-war-score" aria-live="off"><span id="exp-battle-count">${draft?formationPlacementLabel(battle,draft):combatCounts(s)}</span><span id="exp-battle-time">${deploy?`掩体 ${battle.deployedCoverCount}/3`:'0 秒'}</span>
 ${synergies.length?`<details class="exp-deploy-synergies"><summary aria-label="已激活共鸣">共鸣 ${synergies.length} ▾</summary><div class="exp-synergy-list">
  ${synergies.map(entry=>`<p><b>${entry.name}</b>${entry.effect}</p>`).join('')}
 </div></details>`:''}</div>
 ${deploy?battleIntelMarkup(battle,encounter,scenic):''}</div>
 ${draft?formationCommandMarkup(battle,draft,button):`<footer class="exp-war-command">${deploy?'':commandBar(battle,squadsCollapsed)}<div class="exp-war-instruction"><b>${deploy?`双方各最多 ${Math.max(battle.playerCap,battle.enemyCap)} 人 · 蓝区放掩体`:'轻点集结 · 拖动镜头 · 双指或滚轮缩放'}</b><span>${deploy?(battle.coverMaterial()==='stone'?'低石墙 336 耐久':'木掩体 260 耐久')+' · 最多 3 处，调整首发保留掩体。':'阵亡后由后备自动补入，后备耗尽不再增援。'}</span></div>
 <div class="exp-war-controls">${deploy?`<div class="exp-war-ratios" role="group" aria-label="首发比例">${[50,75,100].map(r=>button(r===100?'最大首发':`首发 ${r}%`,`ratio-${r}`,`aria-pressed="${Math.round(initialRatio*100)===r}" title="按我军首发额度调整，保留已放置掩体"`)).join('')}</div>${button('撤销掩体','undo-cover',`class="exp-war-undo" ${battle.deployedCoverCount?'':'disabled'}`)}<div class="exp-war-spacer"></div>${button('撤退','retreat','class="exp-war-retreat"')}${button('开始战斗','start-battle','class="exp-primary exp-war-start"')}`:`${battle.deployedTypes?.length?button(squadsCollapsed?'小队 ▴':'小队 ▾','command-toggle',`aria-controls="exp-command-row" aria-expanded="${!squadsCollapsed}"`):''}<div class="exp-war-skill"><div>${button('鼓舞','skill-rally',`aria-label="鼓舞：清除阵线动摇，全军攻击与速度提升 7 秒${battle.fieldGrowth?.rallyWard?'，附带 2.5 秒护气':''}，冷却 ${rallyCooldown} 秒"`)}<small>强化 7 秒 · 冷却 ${rallyCooldown} 秒</small></div><div>${button('治疗','skill-heal',`aria-label="治疗：恢复全军百分之二十二生命${battle.fieldGrowth?.healWard?'，清除硬直并附带 1.5 秒护气':''}，冷却 ${battle.skillCooldown('heal')} 秒"`)}<small>恢复 22% · 冷却 ${battle.skillCooldown('heal')} 秒</small></div></div><div class="exp-war-loss">阵亡 <strong data-battle-dead>${s.dead[0]}</strong><small>本战初始 ${s.initial[0]} 人</small></div>${wide?`<button type="button" class="exp-war-map" data-camera-map aria-label="战术小地图，点击定位镜头" title="点地图定位镜头"><canvas aria-hidden="true" data-field-map></canvas></button>`:'<div class="exp-war-spacer"></div>'}${button(`战速 <span data-battle-speed>${battleSpeed}×</span>`,'battle-speed','class="exp-war-speed" title="点击切换战斗速度"')}${button(paused?'继续战斗':'暂停','pause')}${button('撤退','retreat','class="exp-war-retreat"')}`}</div>
 </footer>`}${paused&&!deploy?'<div class="exp-war-paused" role="status">已暂停 · 点击「继续战斗」恢复</div>':''}</section>`;
}
/** Optional live HUD helper; safe alongside the existing count/time updater. */
 export function updateBattleHud(root,battle,{mode=battle.phase,paused=false,formation=null,selected=null}={}){
 if(mode==='battle')updateCommandBar(root,battle,selected,paused);
 const s=battle.summary(),set=(selector,value)=>{const el=root.querySelector(selector);if(el&&el.textContent!==value)el.textContent=value};
 if(!(mode==='deploy'&&formation))set('#exp-battle-count',combatCounts(s));
 set('#exp-battle-time',mode==='deploy'?`掩体 ${battle.deployedCoverCount}/3`:`${Math.floor(s.time)} 秒`);set('[data-battle-dead]',String(s.dead[0]));
 const power=mode==='deploy'&&formation?estimateFormationPower(battle,formation.slots):liveBattlePower(battle);
 for(const side of ['player','enemy']){
  set(`[data-power-val="${side}"]`,fmtPower(power[side].power));
  set(`[data-power-count="${side}"]`,`${power[side].count} 人`);
  const bar=root.querySelector(`[data-power-bar="${side}"]`);
  if(bar)bar.style.width=`${Math.round(power[side].ratio*100)}%`;
 }
 const undo=root.querySelector('[data-exp="undo-cover"]');if(undo)undo.disabled=!battle.deployedCoverCount;
 for(const [kind,name]of [['rally','鼓舞'],['heal','治疗']]){const el=root.querySelector(`[data-exp="skill-${kind}"]`);if(el){const remaining=Math.ceil(battle.cooldowns[kind]);el.disabled=remaining>0||paused;el.textContent=name+(remaining?` · ${remaining}s`:'');el.style.setProperty('--cooldown',`${battle.cooldowns[kind]/battle.skillCooldown(kind)*100}%`)}}
}
