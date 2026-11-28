import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {fresh} from '../../../src/game.js';
import {normalizeProfile} from '../../../src/profile.js';
import {FORTS,CAMP,beginEncounter,settleEncounter} from '../../../src/expedition.js';
import {PLAYABLE_TREE_NODES} from '../../../src/tree-data.js';
import {transactTree,treeHas} from '../../../src/tree-progression.js';
import {validate} from '../../../src/save.js';

const before=process.argv.includes('--before');
const dir=new URL(before?'./before/':'./after/',import.meta.url);
mkdirSync(dir,{recursive:true});
const base=process.env.UI_GAME_URL||'http://127.0.0.1:'+(before?'44184':'44183')+'/?test';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_ENTRY||'/Users/lipeng1/baozi-game/node_modules/playwright/index.mjs'));
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
const results=[],errors=[],measurements=[];
const ok=r=>{assert.ok(r.ok,r.message||r.reason);return r.profile;};
function withResearch(p,all){
 const progress={...p,gold:99999,materials:99999,spirit:99999};
 let current=progress;
 for(const node of PLAYABLE_TREE_NODES){
  if(!all&&node.chapter>=4||treeHas(current,node.id))continue;
  current=ok(transactTree(current,{id:node.id,kind:{T:'research',X:'research',B:'build',U:'recruit'}[node.lane],slot:Object.keys(current.tree.buildings).length}));
 }
 return current;
}
const field=JSON.parse(readFileSync(new URL('../../command-battle/东路军寨战中指挥测试档.json',import.meta.url)));
field.tree=withResearch(normalizeProfile(fresh()),true).tree;
const prepared=withResearch(normalizeProfile(fresh()),false);
Object.assign(prepared.expedition.player,FORTS[0]);
for(const type of [0,1,2]){
 prepared.expedition.army[type].battleXp=30;
 prepared.expedition.army[type].veteran={wins:25,flawless:3};
}
const pending=ok(beginEncounter(prepared,'fort','fort1'));
const enc=pending.expedition.pendingEncounter;
const report=ok(settleEncounter(pending,{id:enc.id,result:'win',survivors:enc.army,participatingTypes:[0,1,2],
 tactics:{controlledObjectives:2,zeroLossSquads:[0,1,2,3,4,5,6,7,8]}}));
report.expedition.player={x:CAMP.x,y:CAMP.y};
async function open(profile,viewport){
 assert.ok(validate(profile),'valid browser fixture');
 const context=await browser.newContext({viewport,hasTouch:true,deviceScaleFactor:1});
 const page=await context.newPage();
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
 await page.addInitScript(profile=>{
  localStorage.setItem('dadao.regions.test.save.slot0',JSON.stringify(profile));
  localStorage.setItem('dadao.regions.test.save.head','0');
 },profile);
 await page.goto(base);await page.locator('[aria-label="开始游戏"]').tap();
 return page;
}
async function inspect(page,view,selectors){
 const items=await page.evaluate(selectors=>selectors.flatMap(selector=>[...document.querySelectorAll(selector)].map((el,index)=>{
  const r=el.getBoundingClientRect();
  const x=r.x+r.width/2,y=r.y+r.height/2,hit=document.elementFromPoint(x,y);
  return {selector,index,x:r.x,y:r.y,w:r.width,h:r.height,hit:el.contains(hit),fits:el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1};
 })),selectors);
 assert.ok(items.length>=selectors.length,view+' selectors');
 const viewport=page.viewportSize();
 for(const item of items){
  assert.ok(item.w&&item.h&&item.x>=0&&item.y>=0&&item.x+item.w<=viewport.width+.1&&item.y+item.h<=viewport.height+.1,view+' offscreen '+JSON.stringify(item));
  assert.ok(item.hit,view+' occluded '+JSON.stringify(item));
  assert.ok(item.fits,view+' overflowing '+JSON.stringify(item));
 }
 for(let i=0;i<items.length;i++)for(const b of items.slice(i+1)){
  const a=items[i];
  assert.ok(a.x+a.w<=b.x+.1||b.x+b.w<=a.x+.1||a.y+a.h<=b.y+.1||b.y+b.h<=a.y+.1,view+' intersection '+a.selector+' / '+b.selector);
 }
 results.push({view,viewport,items});
}
const save=(page,name)=>page.screenshot({path:fileURLToPath(new URL(name+'-'+page.viewportSize().width+'.png',dir))});
try{
 for(const viewport of [{width:667,height:375},{width:844,height:390},{width:1280,height:720}]){
  const page=await open(field,viewport),start=page.locator('[data-exp=start-battle]');
  await start.waitFor();
  await page.waitForFunction(async()=>!!(await import('./src/expedition-assets.js')).asset('expedition/region-east-camp.jpg'));
  if(!before){
   await inspect(page,'deploy',['[data-exp=formation-auto]','[data-exp=formation-clear]','[data-exp=formation-cover]','[data-exp=retreat]','[data-exp=start-battle]','.exp-deploy-synergies summary','.exp-battle-intel summary']);
   const disclosure=page.locator('.exp-deploy-synergies summary');await disclosure.tap();
   assert.equal(await page.locator('.exp-synergy-list p').count(),6);await disclosure.tap();
   const canvas=await page.locator('.exp-field').elementHandle();
   await page.locator('[data-exp=formation-auto]').tap();
   assert.ok(await canvas.evaluate(c=>c.isConnected),'formation retains canvas');
  }
  await save(page,'deploy');
  await start.tap();
  await page.locator('[data-exp=command-select]').first().tap();
  if(!before){
   await inspect(page,'combat',['[data-exp=command-all]','[data-exp=command-reset]','[data-exp=command-assault]','[data-exp=command-toggle]','[data-exp=skill-rally]','[data-exp=skill-heal]','[data-camera-map]','[data-exp=battle-speed]','[data-exp=pause]','[data-exp=retreat]']);
   const footer=await page.locator('.exp-war-command').boundingBox(),toast=await page.locator('.exp-toast').boundingBox();
   assert.ok(footer.height<=86,JSON.stringify(footer));assert.ok(toast&&Math.abs(footer.y-toast.y-toast.height-8)<1);
   measurements.push({viewport,commandHeight:footer.height,toastGap:footer.y-toast.y-toast.height});
   const toggle=page.locator('[data-exp=command-toggle]');await toggle.tap();
   assert.ok(await page.locator('.exp-command-row').isHidden());await page.locator('[data-exp=pause]').tap();
   assert.ok(await page.locator('.exp-command-row').isHidden());await page.locator('[data-exp=pause]').tap();
   await toggle.tap();assert.ok(await page.locator('.exp-command-row').isVisible());
   await page.locator('[data-exp=command-all]').tap();
  }
  await save(page,'combat');await page.context().close();
  const summary=await open(report,viewport);
  await summary.locator('.exp-nav [data-exp=camp]').tap();
  await summary.locator('[data-exp=last-report]').tap();
  await summary.locator('.exp-report-upgrade').waitFor();
  await summary.waitForFunction(()=>document.querySelector('.exp-toast')?.textContent==='');
  if(!before){
   if(process.env.QA_DEBUG)console.log(await summary.evaluate(()=>[...document.querySelectorAll('.exp-report,.exp-report-body,.exp-report-body>*,.exp-report-actions,.exp-report-highlights>*')].map(el=>[el.className,el.clientHeight,el.scrollHeight,el.getBoundingClientRect().y,getComputedStyle(el).display])),viewport);
   await inspect(summary,'report',['.exp-report-actions summary','.exp-report-actions button','.exp-report-body .exp-report-honors article','.exp-report-body .exp-report-honors p','.exp-report-upgrade','.exp-report-veterans','[data-exp=research-target]']);
   const body=await summary.locator('.exp-report-body').evaluate(e=>({viewportHeight:e.clientHeight,contentHeight:e.scrollHeight}));
   assert.ok(body.contentHeight<=body.viewportHeight+1);measurements.at(-1).report=body;
   await summary.locator('.exp-report-details summary').tap();
   await summary.getByText('逐兵种战损',{exact:false}).first().waitFor();await summary.locator('.exp-report-details summary').tap();
  }
  await save(summary,'report');await summary.context().close();
 }
 assert.deepEqual(errors,[]);
 if(!before)writeFileSync(new URL('./layout.json',import.meta.url),JSON.stringify({measurements,results,errors},null,2)+'\n');
}finally{await browser.close();}
