import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../src/tree-ui.js',import.meta.url),'utf8');
// Source contracts protect the dual-mode labels and routing without a browser dependency.
test('expedition tree links return to map and route army management through deploy',()=>{
 assert.ok(source.includes("pr.expedition?'返回地图':'返回营地'"));
 assert.ok(source.includes("pr.expedition?'军队整编':'编队出征'"));
 assert.match(source,/data-tree-action="deploy" class="tree-primary">前往军队训练/);
 assert.ok(source.includes("else if(a==='deploy')onDeploy()"));
});
test('unlocked expedition units show training permission instead of the legacy three-slot equip',()=>{
 assert.match(source,/done&&unit\?\(pr\.expedition\?'<p>训练许可已解锁/);
 assert.ok(source.includes('解锁不会增加士兵数量，请前往军队按人训练。'));
 assert.ok(source.includes("if(b.dataset.equip!==undefined){if(!p().expedition)apply('equip',+b.dataset.equip);return}"));
 assert.ok(source.includes("pr.expedition?'按人数训练 · 有限库存':unit.cost+' 战斗补给'"));
 assert.ok(source.includes('本次仅解锁训练许可，不赠送士兵。'));
});
test('legacy mode retains its flow while expedition presents node-specific supported effects',()=>{
 assert.ok(source.includes('首次招募后可编入队伍，战斗中按补给花费部署。'));
 assert.ok(source.includes('data-equip="${i}"'));
 assert.ok(source.includes('基础训练加成已接入远征。'));
 assert.ok(source.includes('pr.expedition?expeditionNodeEffect(n):n.effect'));
 assert.ok(source.includes('上述远征效果与训练前置已生效。'));
 assert.ok(source.includes("p().expedition?'旧版细分战术尚未全部承接，请以新军队卡的已接入效果为准。':'原有效果继续生效。'"));
});
test('confirmation repeats expedition effect rather than legacy promise',()=>{assert.ok(source.includes('<p>${pr.expedition?expeditionNodeEffect(n):n.effect}</p><p>消耗'));});
