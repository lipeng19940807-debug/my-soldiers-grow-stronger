import assert from 'node:assert/strict';
import {writeFileSync,mkdirSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {fresh} from '../../src/game.js';
import {normalizeProfile} from '../../src/profile.js';
import {CAMP,FORTS,beginEncounter,settleEncounter} from '../../src/expedition.js';
import {TREE_BY_ID} from '../../src/tree-data.js';
import {transactTree,treeHas} from '../../src/tree-progression.js';
import {validate} from '../../src/save.js';

const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_ENTRY??'/Users/lipeng1/baozi-game/node_modules/playwright/index.mjs'));
const base=process.env.MIDGAME_BROWSER_URL??'http://127.0.0.1:43923/?test=1';
const output=new URL('./browser/',import.meta.url);
mkdirSync(output,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
const snapshots=[],errors=[];
const fixtures={};
let profile={...normalizeProfile(fresh()),gold:50000,materials:50000,spirit:50000};
fixtures.wood=structuredClone(profile);
function pursue(id){
 if(treeHas(profile,id))return;
 const node=TREE_BY_ID.get(id);
 for(const previous of [...node.requires,...node.built])pursue(previous);
 const result=transactTree(profile,{id,kind:{B:'build',U:'recruit',T:'research',X:'research'}[node.lane],slot:Object.keys(profile.tree.buildings).length});
 assert.ok(result.ok,id);
 profile=result.profile;
}
for(const [key,id,building] of [['stone','T07','B05'],['bronze','T13','B09'],['iron','T19','B13'],['fire','T26','B17']]){
 pursue(id);
 pursue(building);
 fixtures[key]=structuredClone(profile);
}
pursue('X25');
profile.expedition.army[0].veteran={wins:99,flawless:4};
profile.expedition.player={x:FORTS[0].x,y:FORTS[0].y};
const started=beginEncounter(profile,'fort','fort1');
assert.ok(started.ok);
const settled=settleEncounter(started.profile,{id:started.encounter.id,result:'win',participatingTypes:[0,1,2],
 survivors:started.encounter.army,tactics:{controlledObjectives:1,zeroLossSquads:[0]}});
assert.ok(settled.ok);
fixtures.research=settled.profile;
fixtures.research.expedition.player={x:CAMP.x,y:CAMP.y};
fixtures.frontier=structuredClone(fixtures.research);
fixtures.frontier.expedition.player={x:FORTS[2].x,y:FORTS[2].y};
fixtures.frontier.expedition.forts=FORTS.map(fort=>fort.id);
fixtures.frontier.expedition.frontierWins=7;

async function open(key,viewport){
 const fixture=fixtures[key];
 assert.ok(validate(fixture),key+' valid isolated fixture');
 const context=await browser.newContext({viewport,hasTouch:true,deviceScaleFactor:1});
 const page=await context.newPage();
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(r.status()>=400&&r.request().resourceType()!=='document')errors.push(r.status()+' '+r.url());});
 await page.addInitScript(fixture=>{
  const prefix='dadao.regions.test.save';
  if(!localStorage.getItem(prefix+'.head')){
   localStorage.setItem(prefix+'.slot0',JSON.stringify(fixture));
   localStorage.setItem(prefix+'.head','0');
  }
 },fixture);
 await page.goto(base);
 await page.locator('[aria-label="开始游戏"]').tap();
 return {page,context};
}
async function size(locator){
 const {width,height}=await locator.boundingBox();
 return [Math.round(width),Math.round(height)];
}
async function save(page,name){
 await page.screenshot({path:fileURLToPath(new URL(name+'.png',output))});
}
async function campChecks(key,viewport){
 const {page,context}=await open(key,viewport);
 await page.locator('.exp-nav [data-exp=camp]').tap();
 const card=page.locator('[data-camp-era='+key+']');
 assert.equal(await card.count(),1);
 await page.waitForFunction(()=>document.querySelector('.exp-toast')?.textContent==='');
 const img=card.locator('img');
 await img.evaluate(node=>node.decode());
 assert.equal(await img.evaluate(node=>!node.dispatchEvent(new Event('contextmenu',{bubbles:true,cancelable:true}))),true);
 const buttons=card.locator('.exp-camp-era-actions button');
 for(const button of await buttons.all()){
  assert.equal(await button.evaluate(node=>node.getBoundingClientRect().height>=44),true);
  await button.click({trial:true});
 }
 snapshots.push({view:'camp',key,viewport,image:await size(img),actions:await size(buttons.first()),buildings:await card.locator('.exp-camp-buildings').innerText()});
 await save(page,'camp-'+key+'-'+viewport.width);
 await context.close();
}
try{
 await Promise.all(['wood','stone','bronze','iron','fire'].map(key=>campChecks(key,{width:844,height:390})));
 for(const viewport of [{width:667,height:375},{width:844,height:390},{width:1280,height:720}]){
  if(viewport.width!==844)await campChecks('fire',viewport);
  const {page,context}=await open('research',viewport);
  await page.locator('.exp-nav [data-exp=army]').tap();
  assert.deepEqual(await page.locator('.exp-veteran-progress [data-medal]').allTextContents(),['百战','精锐']);
  await save(page,'army-'+viewport.width);
  await page.locator('.exp-panel-head [data-exp=map]').tap();
  await page.locator('.exp-nav [data-exp=camp]').tap();
  await page.locator('[data-exp=last-report]').tap();
  assert.equal(await page.locator('.exp-report-veterans [data-medal]').count(),2);
  await page.waitForFunction(()=>document.querySelector('.exp-toast')?.textContent==='');
  const research=page.locator('[data-exp=research-target]');
  assert.equal(await research.getAttribute('data-node'),'X26');
  await research.scrollIntoViewIfNeeded();
  await save(page,'report-'+viewport.width);
  await research.tap();
  assert.equal(await page.locator('.tree-detail h2').innerText(),'固丹');
  assert.equal(await page.locator('.tree-node.selected').getAttribute('data-node'),'X26');
  assert.match(await page.locator('.tree-research-target').innerText(),/灵息装药/);
  await save(page,'tree-'+viewport.width);
  await page.getByRole('button',{name:'返回战报'}).tap();
  assert.equal(await page.locator('.exp-report-veterans [data-medal]').count(),2);
  await page.locator('[data-exp=research-target]').tap();
  await page.locator('[data-tree-action=preview]').tap();
  await page.locator('[data-tree-action=confirm]').tap();
  assert.match(await page.locator('.tree-status').innerText(),/固丹.*进度已保存/);
  await page.getByRole('button',{name:'返回战报'}).tap();
  assert.doesNotMatch(await page.locator('.exp-report-research').innerText(),/灵息装药/);
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('dadao.regions.test.save.slot'+localStorage.getItem('dadao.regions.test.save.head'))));
  assert.ok(saved.tree.learned.includes('X26'));
  assert.deepEqual(saved.expedition.army[0].veteran,{wins:100,flawless:5});
  snapshots.push({view:'army-report-tree',viewport,initialTarget:'X26',visited:true,returned:true,afterResearch:await page.locator('.exp-report-research').innerText(),
   retainedMedals:saved.expedition.army[0].veteran});
  await context.close();
 }
 const {page,context}=await open('frontier',{width:667,height:375});
 await page.locator('[data-exp=interact]').tap();
 assert.match(await page.locator('.frontier-enemy').innerText(),/火药金丹关/);
 for(const title of ['利用手铳换弹空当','投弹可越过低掩体','看到焰符落点就移位','金丹可挡首轮重击'])
  assert.ok((await page.locator('.frontier-advice').innerText()).includes(title),title);
 await save(page,'frontier-667');
 await page.locator('[data-choice=fight]').tap();
 await page.locator('.exp-battle-intel summary').tap();
 assert.match(await page.locator('.exp-battle-intel-body').innerText(),/焰符师/);
 snapshots.push({view:'frontier',viewport:{width:667,height:375},present:true});
 await context.close();
 assert.deepEqual(errors,[]);
}finally{
 await browser.close();
 writeFileSync(new URL('./browser.json',import.meta.url),JSON.stringify({snapshots,errors},null,2)+'\n');
}
