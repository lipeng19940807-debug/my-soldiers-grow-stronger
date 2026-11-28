import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {fresh} from '../../../src/game.js';
import {normalizeProfile} from '../../../src/profile.js';
import {CAMP,FORTS,beginEncounter,settleEncounter,travelRegion,armySummary} from '../../../src/expedition.js';
import {NORTH,northComplete} from '../../../src/region-north.js';
import {NORTH_DESERT_EXIT} from '../../../src/region-desert.js';
import {PLAYABLE_TREE_NODES} from '../../../src/tree-data.js';
import {transactTree} from '../../../src/tree-progression.js';
import {validate} from '../../../src/save.js';

const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_ENTRY??'/Users/lipeng1/baozi-game/node_modules/playwright/index.mjs'));
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
const base=process.env.QA_URL??'http://127.0.0.1:43967/?test=1';
const bounds=[],errors=[];
let p={...normalizeProfile(fresh()),gold:50000,materials:5000,spirit:5000};
for(const node of PLAYABLE_TREE_NODES){
 const r=transactTree(p,{id:node.id,kind:{B:'build',U:'recruit',T:'research',X:'research'}[node.lane],slot:Object.keys(p.tree.buildings).length});
 assert.ok(r.ok,node.id);p=r.profile;
}
p.expedition.army[0].veteran={wins:99,flawless:4};
p.expedition.player={x:FORTS[0].x,y:FORTS[0].y};
const b=beginEncounter(p,'fort','fort1');
p=settleEncounter(b.profile,{id:b.encounter.id,result:'win',participatingTypes:[0,1,2],survivors:b.encounter.army}).profile;
p.expedition.player={x:CAMP.x,y:CAMP.y};
p.expedition.army[0].deployed=6;
assert.ok(validate(p));

async function check(page,view,selectors){
 const entries=await page.evaluate(selectors=>selectors.flatMap(sel=>[...document.querySelectorAll(sel)].filter(el=>el.checkVisibility()).map(el=>{
  const rect=el.getBoundingClientRect(),hit=document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2);
  let ancestor=el.parentElement,clipped=false;
  while(ancestor){
   const parent=ancestor.getBoundingClientRect(),css=getComputedStyle(ancestor);
   const clipsX=/auto|hidden|scroll|clip/.test(css.overflowX),clipsY=/auto|hidden|scroll|clip/.test(css.overflowY);
   if((clipsX&&(rect.x<parent.x-.9||rect.right>parent.right+.9))||(clipsY&&(rect.y<parent.y-.9||rect.bottom>parent.bottom+.9)))clipped=true;
   ancestor=ancestor.parentElement;
  }
  return {sel,text:el.textContent.trim().slice(0,20),x:Math.round(rect.x),y:Math.round(rect.y),w:Math.round(rect.width),h:Math.round(rect.height),
   visible:rect.width>0&&rect.height>0&&rect.x>=0&&rect.y>=0&&rect.right<=innerWidth+.1&&rect.bottom<=innerHeight+.1,
   clipped,hit:hit===el||el.contains(hit),fits:el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1};
 })),selectors);
 for(const row of entries)assert.ok(row.visible&&!row.clipped&&row.hit&&row.fits,view+' '+JSON.stringify(row));
 bounds.push({view,viewport:page.viewportSize(),entries});
}
try{
 for(const [width,height] of [[667,375],[844,390],[1280,720]]){
  const context=await browser.newContext({viewport:{width,height},hasTouch:true});
  await context.addInitScript(p=>{
   const key='dadao.regions.test.save';
   if(!localStorage.getItem(key+'.head')){
    localStorage.setItem(key+'.head','0');localStorage.setItem(key+'.slot0',JSON.stringify(p));
   }
  },p);
  const page=await context.newPage();
  page.on('pageerror',err=>errors.push(String(err)));
  await page.goto(base);
  const action=k=>page.locator('[data-exp="'+k+'"]').first();
  const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dadao.regions.test.save.slot'+localStorage.getItem('dadao.regions.test.save.head'))));
  await page.locator('[aria-label="开始游戏"]').tap();
  await action('army').tap();await page.waitForTimeout(300);
  await page.locator('.ac-medals summary').tap();
  await page.locator('.ac-medals[open]').waitFor();
  await page.locator('.ac-medals summary').tap();
  await check(page,'army',['.ac-head button','.ac-stats span','.ac-roster>button','.ac-adjust button','.ac-muster>button','.ac-amount button','.ac-count-select','.ac-growth button','.ac-footer']);
  await page.screenshot({path:fileURLToPath(new URL('after/army-'+width+'.png',import.meta.url))});
  await page.locator('[data-exp=recruit-quantity][data-count="10"]').tap();
  await action('train-batch').tap();
  assert.equal((await read()).expedition.army[0].trained,p.expedition.army[0].trained+10);
  await action('unit-upgrade').tap();assert.equal((await read()).expedition.army[0].level,p.expedition.army[0].level+1);
  await action('skill-upgrade').tap();assert.equal((await read()).expedition.army[0].skill,p.expedition.army[0].skill+1);
  await action('formation-one-sub').tap();
  await action('map').tap();await action('camp').tap();
  await page.locator('.ac-camp-art img').evaluate(img=>img.decode());
  await page.waitForFunction(()=>!document.querySelector('.exp-toast')?.textContent);
  await check(page,'camp',['.ac-head button','.ac-clock','.ac-production button','.ac-production article>div:nth-child(2)','.ac-camp-hero button']);
  await page.screenshot({path:fileURLToPath(new URL('after/camp-'+width+'.png',import.meta.url))});
  await action('build-farm').tap();assert.equal((await read()).expedition.production.farm,p.expedition.production.farm+1);
  await action('build-shop').tap();assert.equal((await read()).expedition.production.shop,p.expedition.production.shop+1);
  await action('last-report').tap();await page.locator('.exp-report').waitFor();
  await context.close();
 }
 const north=structuredClone(p);
 north.expedition.forts=FORTS.map(f=>f.id);north.expedition.player={x:FORTS[2].x,y:FORTS[2].y};
 const n=travelRegion(north,'north');assert.ok(n.ok);
 const supplyProfiles=[n.profile];
 const cleared=structuredClone(n.profile);
 cleared.expedition.north=northComplete(cleared.expedition.north,'fort',NORTH.boss.id);
 cleared.expedition.north.player={x:NORTH_DESERT_EXIT.x,y:NORTH_DESERT_EXIT.y};
 const d=travelRegion(cleared,'desert');assert.ok(d.ok);supplyProfiles.push(d.profile);
 for(const regionProfile of supplyProfiles){
  for(const r of Object.values(regionProfile.expedition.army))Object.assign(r,{trained:0,merc:0,deployed:0});
  assert.ok(validate(regionProfile));
  const page=await browser.newPage({viewport:{width:667,height:375},hasTouch:true});
  await page.addInitScript(p=>{
   localStorage.setItem('dadao.regions.test.save.head','0');
   localStorage.setItem('dadao.regions.test.save.slot0',JSON.stringify(p));
  },regionProfile);
  await page.goto(base);await page.locator('[aria-label="开始游戏"]').tap();
  await page.locator('.exp-nav [data-exp=camp]').tap();
  await page.locator('.ac-production').waitFor();
  assert.equal(await page.locator('[data-exp=build-farm]').count(),0);
  await page.locator('[data-exp=relief]').tap();
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('dadao.regions.test.save.slot'+localStorage.getItem('dadao.regions.test.save.head'))));
  assert.equal(armySummary(saved).total,18);
  await page.locator('[data-exp=regions]').tap();
  await page.locator('[data-exp=region-travel-close]').waitFor();
  await page.close();
 }
 assert.deepEqual(errors,[]);
 fs.writeFileSync(new URL('layout.json',import.meta.url),JSON.stringify({bounds,errors},null,2)+'\n');
}finally{await browser.close()}
