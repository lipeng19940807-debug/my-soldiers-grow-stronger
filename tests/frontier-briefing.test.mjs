import test from 'node:test';import assert from 'node:assert/strict';
import {fresh} from '../src/game.js';
import {normalizeExpeditionProfile,frontierStatus,FORTS,encounterArmy} from '../src/expedition.js';
import {frontierBriefingMarkup} from '../src/frontier-briefing.js';
const ready=()=>{const p=normalizeExpeditionProfile(fresh());p.expedition.forts=FORTS.map(f=>f.id);p.expedition.frontierWins=5;return p};
test('briefing lists the actual tier six composition and actionable preparation',()=>{const p=ready(),e=frontierStatus(p),html=frontierBriefingMarkup(p,e);for(const row of encounterArmy(e))assert.ok(html.includes(`<strong>${row.count}</strong>`));assert.match(html,/800 人/);assert.match(html,/34 级/);assert.match(html,/data-exp="frontier-prepare"/);assert.match(html,/上下滑动查看/);assert.match(html,/前往布阵 · 6阶/);assert.match(html,/基础战利品/);assert.match(html,/不代表战力或胜率/)});
test('repeat action labels the chosen cleared tier and does not confuse next-tier rewards',()=>{const p=ready(),html=frontierBriefingMarkup(p,frontierStatus(p),2);assert.match(html,/重战 2 阶/);assert.match(html,/6级敌军 · 基础 1680金/);assert.match(html,/前往布阵 · 6阶/);assert.match(html,/不升阶/)});
test('briefing escapes names and disables battle when no units are deployed',()=>{const p=ready();for(const a of Object.values(p.expedition.army))a.deployed=0;const e={...frontierStatus(p),name:'<script>bad</script>'},html=frontierBriefingMarkup(p,e);assert.ok(!html.includes('<script>'));assert.match(html,/&lt;script&gt;/);assert.match(html,/data-choice="fight" disabled/);assert.match(html,/出征 0 人/)});

test('completed region allows honest replays without an invented next-stage button',()=>{
 const p=normalizeExpeditionProfile(fresh());p.expedition.forts=FORTS.map(f=>f.id);p.expedition.frontierWins=8;
 const html=frontierBriefingMarkup(p,frontierStatus(p));assert.match(html,/河谷远征已完成/);assert.match(html,/没有下一张地图/);assert.doesNotMatch(html,/data-choice="fight"/);assert.match(html,/重战 1 阶/);
});
