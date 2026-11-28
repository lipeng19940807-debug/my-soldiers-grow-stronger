import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {fresh} from '../../../src/game.js';
import {normalizeProfile} from '../../../src/profile.js';
import {FORTS,travelRegion} from '../../../src/expedition.js';
import {NORTH,northComplete} from '../../../src/region-north.js';
import {DESERT,NORTH_DESERT_EXIT,desertRegionEngine} from '../../../src/region-desert.js';

const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_ENTRY??'/Users/lipeng1/baozi-game/node_modules/playwright/index.mjs'));
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
const dir=fileURLToPath(new URL('./',import.meta.url));
const entry=process.env.UI_URL??'http://127.0.0.1:43958/?test=1';
function profile(atBeacon){
 const p=normalizeProfile(fresh());
 p.gold=12000;
 p.expedition.forts=FORTS.map(f=>f.id);
 p.expedition.player={...FORTS.at(-1)};
 const north=travelRegion(p,'north').profile;
 north.expedition.north=northComplete(north.expedition.north,'fort',NORTH.boss.id);
 north.expedition.north.player={...NORTH_DESERT_EXIT};
 const q=travelRegion(north,'desert').profile;
 const west=DESERT.outposts[0];
 if(atBeacon)q.expedition.regions.desert.player={x:west.x,y:west.y};
 else{
  const state=desertRegionEngine.complete(q.expedition.regions.desert,'fort',west.id);
  const convoy=state.patrols.find(row=>row.id==='desert-convoy');
  const leg=DESERT.patrolOrigins.find(row=>row.id===convoy.id).route[1];
  Object.assign(convoy,{x:leg.x,y:leg.y,routeIndex:1});
  state.player={x:convoy.x+75,y:convoy.y+3};
  q.expedition.regions.desert=state;
 }
 return q;
}
const rows=[],errors=[];
async function open(viewport,beacon=false){
 const ctx=await browser.newContext({viewport,hasTouch:true});
 const page=await ctx.newPage();
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(p=>{
  const prefix='dadao.regions.test.save';
  if(!localStorage.getItem(prefix+'.head')){
   localStorage.setItem(prefix+'.head','0');
   localStorage.setItem(prefix+'.slot0',JSON.stringify(p));
  }
 },profile(beacon));
 await page.goto(entry);
 await page.locator('[data-action=home]').tap();
 await page.locator('[data-exp=pause]').tap();
 return {page,ctx};
}
async function geometry(page,selectors){
 return page.evaluate(selectors=>{
  const overlaps=[],clipped=[],unreachable=[];
  const rects=selectors.flatMap(selector=>[...document.querySelectorAll(selector)].map(el=>{
   const r=el.getBoundingClientRect();
   if(!r.width||!r.height||r.left<0||r.top<0||r.right>innerWidth+.5||r.bottom>innerHeight+.5||el.scrollWidth>el.clientWidth+1)clipped.push(selector);
   if(!el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))unreachable.push(selector);
   return {selector,x:r.x,y:r.y,r:r.right,b:r.bottom,area:r.width*r.height};
  }));
  for(const [i,a] of rects.entries())for(const b of rects.slice(i+1)){
   if(Math.min(a.r,b.r)-Math.max(a.x,b.x)>1&&Math.min(a.b,b.b)-Math.max(a.y,b.y)>1)overlaps.push([a.selector,b.selector]);
  }
  const free=1-rects.reduce((n,r)=>n+r.area,0)/(innerWidth*innerHeight);
  return {overlaps,clipped,unreachable,free,infoHeight:document.querySelector('.exp-map-info').offsetHeight};
 },selectors);
}
try{
 for(const [width,height] of [[667,375],[844,390],[1280,720]]){
  const {page,ctx}=await open({width,height});
  const loc=key=>page.locator(key);
  await loc('#exp-near button').waitFor();
  const measures=await geometry(page,['.exp-wallet','.map-goal summary','.map-controls>button','.map-tools summary','.exp-joystick','.exp-nav','#exp-near button']);
  assert.deepEqual(measures.overlaps,[],JSON.stringify(measures));
  assert.deepEqual(measures.clipped,[],JSON.stringify(measures));
  assert.deepEqual(measures.unreachable,[],JSON.stringify(measures));
  assert.ok(measures.free>=.82&&measures.infoHeight<=76,JSON.stringify(measures));
  assert.equal(await loc('.exp-nav button').count(),4);
  await page.screenshot({path:dir+'world-'+width+'.png'});
  await loc('.map-goal summary').tap();assert.ok(await loc('#exp-goal-detail').isVisible());
  await loc('.map-goal summary').tap();
  await loc('[data-exp=clock-help]').tap();assert.ok(await loc('[data-exp=confirm-end-day]').isVisible());
  await loc('[data-exp=clock-close]').tap();
  await loc('[data-exp=region-menu]').tap();await loc('[data-exp=region-travel-close]').tap();
  await loc('.map-tools summary').tap();assert.ok(await loc('#exp-save').isVisible());
  await loc('[data-exp=settings]').tap();assert.ok(await loc('[data-action=export]').isVisible());
  await ctx.close();
  const second=await open({width,height},true);
  await second.page.locator('#exp-near button').tap();
  await second.page.locator('.exp-regional-event').waitFor();
  await second.page.screenshot({path:dir+'event-'+width+'.png'});
  await second.page.locator('[data-exp=event-close]').tap();
  assert.equal(await second.page.locator('.exp-regional-event').count(),0);
  await second.ctx.close();
  rows.push({width,height,...measures});
 }
 assert.deepEqual(errors,[]);
 fs.writeFileSync(dir+'layout.json',JSON.stringify({rows,errors},null,2)+'\n');
}finally{await browser.close()}
