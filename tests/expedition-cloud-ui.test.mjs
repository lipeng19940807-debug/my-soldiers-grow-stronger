import test from 'node:test';
import assert from 'node:assert/strict';
import {mountCloudSavePanel} from '../src/expedition-cloud-ui.js';
// Dependency-free DOM contract fixture, not a browser/layout/device test.
class Node {
 constructor(tag,doc){this.tagName=tag;this.ownerDocument=doc;this.children=[];this.events=new Map();this.textContent='';this.disabled=false;this.hidden=false;this.value='';this.attrs={};}
 appendChild(n){n.parent=this;this.children.push(n);return n;}
 replaceChildren(...nodes){this.children=[];nodes.forEach(n=>this.appendChild(n));}
 remove(){if(this.parent)this.parent.children=this.parent.children.filter(n=>n!==this);}
 setAttribute(k,v){this.attrs[k]=v;}
 addEventListener(e,fn){if(!this.events.has(e))this.events.set(e,new Set());this.events.get(e).add(fn);}
 removeEventListener(e,fn){this.events.get(e)?.delete(fn);}
 fire(e='click'){if(this.disabled)return;for(const fn of [...(this.events.get(e)||[])])fn({target:this});}
 all(){return [this,...this.children.flatMap(n=>n.all())];}
 set innerHTML(_){throw Error('Unsafe HTML sink');}
}
const tick=()=>new Promise(r=>setTimeout(r,0));
function setup(overrides={},restoreResult=true){
 const doc={createElement:tag=>new Node(tag,doc)},container=new Node('div',doc),calls=[];
 const profile={schema:1,revision:9,gold:80,xp:12,expedition:{food:20,day:3}};
 const archive={name:'<img src=x onerror=alert(1)>',uuid:'u',fileId:'f'};
 const client={capability:()=>({available:true,message:'宿主接口可用'}),async createSnapshot(p,{confirm}){calls.push('list-before-upload');if(!await confirm({notice:'上传至 TapTap，不覆盖旧档',revision:p.revision,existingCount:1}))return {status:'cancelled'};calls.push('upload');return {status:'verified'};},async listSnapshots(){calls.push('list');return [archive];},async readSnapshot(){calls.push('read');return {profile,createdAt:100};},...overrides};
 const cleanup=mountCloudSavePanel(container,{getProfile:()=>profile,client,restore:async p=>{calls.push('restore');assert.notEqual(p,profile);if(restoreResult instanceof Error)throw restoreResult;return restoreResult;}});
 const find=text=>container.all().find(n=>n.tagName==='button'&&n.textContent===text);
 const status=()=>container.all().find(n=>n.attrs.role==='status').textContent;
 return {container,client,cleanup,calls,find,status,select:()=>container.all().find(n=>n.tagName==='select')};
}
async function choose(s){s.find('读取云快照列表').fire();await tick();assert.equal(s.select().value,'');s.select().value='0';s.select().fire('change');s.find('下载并校验所选快照').fire();await tick();}
test('unsupported Chrome-like host disables cloud controls, explains local alternatives',()=>{const s=setup({capability:()=>({available:false,message:'当前环境不支持 TapTap 云存档'})});assert.ok(s.find('创建手动云快照').disabled);assert.ok(s.find('读取云快照列表').disabled);assert.match(s.container.all().map(n=>n.textContent).join(' '),/Chrome.*本地保存/);s.cleanup();assert.equal(s.container.children.length,0);});
test('upload waits for notice confirmation; cancellation does not upload',async()=>{const s=setup();s.find('创建手动云快照').fire();await tick();assert.deepEqual(s.calls,['list-before-upload']);assert.match(s.status(),/等待确认/);assert.ok(s.find('读取云快照列表').disabled);s.find('取消').fire();await tick();assert.deepEqual(s.calls,['list-before-upload']);assert.match(s.status(),/已取消上传/);});
test('only verified upload result claims success; buttons recover afterward',async()=>{const s=setup();s.find('创建手动云快照').fire();await tick();s.find('确认上传新快照').fire();await tick();assert.deepEqual(s.calls,['list-before-upload','upload']);assert.match(s.status(),/核验成功/);assert.equal(s.find('创建手动云快照').disabled,false);const u=setup({async createSnapshot(){return {status:'pending'};}});u.find('创建手动云快照').fire();await tick();assert.match(u.status(),/尚未确认/);assert.doesNotMatch(u.status(),/成功/);});
test('explicit selection, preview, and second confirmation precede local restore',async()=>{const s=setup();await choose(s);assert.deepEqual(s.calls,['list','read']);assert.match(s.container.all().map(n=>n.textContent).join(' '),/格式版本：1；修订号：9/);assert.ok(s.container.all().some(n=>n.textContent.includes('<img')));assert.equal(s.container.all().some(n=>n.tagName==='img'),false);s.find('恢复已预览的云快照').fire();await tick();assert.deepEqual(s.calls,['list','read']);s.find('确认备份本地并恢复').fire();await tick();assert.deepEqual(s.calls,['list','read','restore']);assert.match(s.status(),/恢复已完成/);assert.ok(s.find('恢复已预览的云快照').disabled);});
test('switching selected archive invalidates preview; cancelling restore preserves local progress',async()=>{const s=setup();await choose(s);s.find('恢复已预览的云快照').fire();await tick();s.find('取消').fire();await tick();assert.equal(s.calls.includes('restore'),false);s.select().value='';s.select().fire('change');assert.ok(s.find('恢复已预览的云快照').disabled);});
test('cleanup cancels unconfirmed upload and restore',async()=>{const s=setup();s.find('创建手动云快照').fire();await tick();const yes=s.find('确认上传新快照');s.cleanup();yes.fire();await tick();assert.equal(s.calls.includes('upload'),false);const r=setup();await choose(r);r.find('恢复已预览的云快照').fire();await tick();const accept=r.find('确认备份本地并恢复');r.cleanup();accept.fire();await tick();assert.equal(r.calls.includes('restore'),false);});
test('late downloads after cleanup never restore or repopulate a panel',async()=>{let resolve;const s=setup({readSnapshot:()=>new Promise(r=>resolve=r)});s.find('读取云快照列表').fire();await tick();s.select().value='0';s.select().fire('change');s.find('下载并校验所选快照').fire();await tick();s.cleanup();resolve({profile:{schema:1,revision:2,gold:3,xp:4}});await tick();assert.equal(s.container.children.length,0);assert.equal(s.calls.includes('restore'),false);});
test('download failure leaves restore disabled and reports a safe error',async()=>{const s=setup({readSnapshot:async()=>{throw Error('secret token');}});await choose(s);assert.ok(s.find('恢复已预览的云快照').disabled);assert.match(s.status(),/操作未完成/);assert.doesNotMatch(s.status(),/secret/);assert.equal(s.find('读取云快照列表').disabled,false);});
test('repeated clicks while busy only start one operation',async()=>{const s=setup();s.find('创建手动云快照').fire();s.find('创建手动云快照').fire();await tick();s.find('确认上传新快照').fire();s.find('确认上传新快照').fire();await tick();assert.equal(s.calls.filter(x=>x==='upload').length,1);});

test('restore must explicitly report success; false and thrown results never claim completion',async()=>{for(const result of [false,undefined,new Error('private local error')]){const s=setup({},result===undefined?null:result);await choose(s);s.find('恢复已预览的云快照').fire();await tick();s.find('确认备份本地并恢复').fire();await tick();assert.equal(s.calls.filter(x=>x==='restore').length,1);assert.doesNotMatch(s.status(),/恢复已完成|private/);assert.equal(s.find('读取云快照列表').disabled,false);}});

test('snapshot choices show readable timestamps instead of generated storage keys',async()=>{const s=setup({async listSnapshots(){return [{uuid:'a',fileId:'b',name:'soldiers_snapshot_opaque',modifiedTime:1700000000000},{uuid:'c',fileId:'d',name:'soldiers_snapshot_opaque2'}]}});s.find('读取云快照列表').fire();await tick();const options=s.container.all().filter(n=>n.tagName==='option').map(n=>n.textContent);assert.ok(options.some(t=>/快照 1.*2023/.test(t)));assert.ok(options.some(t=>/快照 2.*时间未提供/.test(t)));assert.equal(options.some(t=>t.includes('opaque')),false)});
