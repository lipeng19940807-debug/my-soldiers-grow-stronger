import {frontierIntel} from './frontier-intel.js';
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button=(label,action,extra='')=>`<button data-exp="${action}" ${extra}>${label}</button>`;
const terrainName={plain:'河谷平原',forest:'林地掩护',bridge:'石桥争夺'};
function battleIntelMarkup(battle,encounter){
 if(!encounter?.enemyCount)return '';
 const intel=frontierIntel(battle.profile,encounter,{playerRows:battle.original[0]});
 return `<details class="exp-battle-intel"><summary>敌军情报 · ${intel.enemy.total} 人 · ${intel.enemy.roster.length} 种兵<span>查看编成与提示</span></summary><div class="exp-battle-intel-body"><h2>敌军编成</h2><ul class="exp-intel-roster">${intel.enemy.roster.map(r=>`<li><div><b>${escape(r.name)}</b><strong>${r.count} 人</strong><small>${r.level}级</small></div><p>${escape(r.ability)}</p></li>`).join('')}</ul><p class="exp-intel-own">我军：前排 ${intel.player.roles.frontline} · 远程 ${intel.player.roles.ranged} · 治疗 ${intel.player.roles.healing}</p>${intel.facts.slice(0,2).map(f=>`<article class="exp-intel-fact"><b>${escape(f.title)}</b><p>${escape(f.fact)}</p><small>${escape(f.advice)}</small></article>`).join('')}<p class="exp-intel-note">${escape(intel.notes[0])}</p></div></details>`;
}
export function battleMarkup({battle,mode=battle.phase,paused=false,initialRatio=1,encounter={}}){
 const deploy=mode==='deploy',s=battle.summary(),title=encounter?.name||(encounter?.kind==='fort'?'据点攻坚':encounter?.kind==='frontier'?'山口边境':'野外遭遇');
 return `<section class="exp-battle-scene ${deploy?'is-deploy':'is-combat'}" aria-label="${deploy?'战前布阵':'交战中'}">
 <canvas class="exp-field" aria-label="${deploy?'点击蓝色虚线区域放置'+(battle.coverMaterial()==='stone'?'低石墙':'木掩体'):'点击战场设置我军集结点'}"></canvas>
 <nav class="exp-war-camera" aria-label="战场镜头"><button data-camera="out" aria-label="缩小战场">−</button><output data-camera-label>1.0×</output><button data-camera="in" aria-label="放大战场">＋</button><button data-camera="reset">全景</button></nav>
 <header class="exp-war-title"><span class="exp-war-seal">${deploy?'阵':'战'}</span><div><h1>${deploy?'战前布阵':paused?'战斗暂停':'两军交锋'}</h1><p>${escape(encounter.region==='north'&&battle.terrain==='plain'?'北境平原':terrainName[battle.terrain])} · ${escape(title)}${encounter?.difficulty?' · 敌军 '+encounter.difficulty+'级':''}</p></div></header>
 <div class="exp-war-score" aria-live="off"><span id="exp-battle-count">我军 ${s.active[0]} / 后备 ${s.reserve[0]}　敌军 ${s.active[1]} / 后备 ${s.reserve[1]}</span><span id="exp-battle-time">${deploy?`掩体 ${battle.covers.length}/3`:'0 秒'}</span></div>
 ${deploy?battleIntelMarkup(battle,encounter):''}
 <div class="exp-war-flags" aria-hidden="true"><span>我 军</span><span>敌 军</span></div>
 <footer class="exp-war-command"><div class="exp-war-instruction"><b>${deploy?'① 双方各最多500人　② 蓝区放掩体　③ 开战':'轻点集结 · 拖动镜头 · 双指或滚轮缩放'}</b><span>${deploy?(battle.coverMaterial()==='stone'?'低石墙 336 耐久':'木掩体 260 耐久')+' · 最多 3 处，调整首发保留掩体。':'阵亡后由后备自动补入，后备耗尽不再增援。'}</span></div>
 <div class="exp-war-controls">${deploy?`<div class="exp-war-ratios" role="group" aria-label="首发比例">${[50,75,100].map(r=>button(r===100?'最大首发':`首发 ${r}%`,`ratio-${r}`,`aria-pressed="${Math.round(initialRatio*100)===r}" title="按我军最多500人的首发额度调整，敌军不受影响；保留已放置掩体"`)).join('')}</div>${button('撤销掩体','undo-cover',`class="exp-war-undo" ${battle.covers.length?'':'disabled'}`)}<div class="exp-war-spacer"></div>${button('撤退','retreat','class="exp-war-retreat"')}${button('开始战斗','start-battle','class="exp-primary exp-war-start"')}`:`<div class="exp-war-skill"><div>${button('鼓舞','skill-rally',`aria-label="鼓舞：全军攻击与速度提升 7 秒，冷却 22 秒"`)}<small>强化 7 秒 · 冷却 22 秒</small></div><div>${button('治疗','skill-heal',`aria-label="治疗：恢复全军百分之二十二生命，冷却 ${battle.skillCooldown('heal')} 秒"`)}<small>恢复 22% · 冷却 ${battle.skillCooldown('heal')} 秒</small></div></div><div class="exp-war-loss">阵亡 <strong data-battle-dead>${s.dead[0]}</strong><small>本战初始 ${s.initial[0]} 人</small></div><div class="exp-war-spacer"></div>${button(paused?'继续战斗':'暂停','pause')}${button('撤退','retreat','class="exp-war-retreat"')}`}</div>
 </footer>${paused&&!deploy?'<div class="exp-war-paused" role="status">已暂停 · 点击「继续战斗」恢复</div>':''}</section>`;
}
/** Optional live HUD helper; safe alongside the existing count/time updater. */
export function updateBattleHud(root,battle,{mode=battle.phase,paused=false}={}){
 const s=battle.summary(),set=(selector,value)=>{const el=root.querySelector(selector);if(el&&el.textContent!==value)el.textContent=value};
 set('#exp-battle-count',`我军 ${s.active[0]} / 后备 ${s.reserve[0]}　敌军 ${s.active[1]} / 后备 ${s.reserve[1]}`);
 set('#exp-battle-time',mode==='deploy'?`掩体 ${battle.covers.length}/3`:`${Math.floor(s.time)} 秒`);set('[data-battle-dead]',String(s.dead[0]));
 const undo=root.querySelector('[data-exp="undo-cover"]');if(undo)undo.disabled=!battle.covers.length;
 for(const [kind,name]of [['rally','鼓舞'],['heal','治疗']]){const el=root.querySelector(`[data-exp="skill-${kind}"]`);if(el){const remaining=Math.ceil(battle.cooldowns[kind]);el.disabled=remaining>0||paused;el.textContent=name+(remaining?` · ${remaining}s`:'');el.style.setProperty('--cooldown',`${battle.cooldowns[kind]/battle.skillCooldown(kind)*100}%`)}}
}
