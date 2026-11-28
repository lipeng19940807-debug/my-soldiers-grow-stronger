import assert from 'node:assert/strict';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {mkdirSync,writeFileSync} from 'node:fs';
import {fresh} from '../../src/game.js';
import {normalizeProfile} from '../../src/profile.js';
import {NORTH,northComplete} from '../../src/region-north.js';
import {DESERT,NORTH_DESERT_EXIT,desertRegionEngine} from '../../src/region-desert.js';
import {FORTS,travelRegion,recruitTraining} from '../../src/expedition.js';
import {PLAYABLE_TREE_NODES} from '../../src/tree-data.js';
import {transactTree} from '../../src/tree-progression.js';
import {validate} from '../../src/save.js';

const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_ENTRY??'/Users/lipeng1/baozi-game/node_modules/playwright/index.mjs'));
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
const evidenceRoot=process.env.QA_EVIDENCE_DIR?pathToFileURL(process.env.QA_EVIDENCE_DIR+'/'):new URL('./',import.meta.url);
const output=new URL('./browser/',evidenceRoot);
mkdirSync(output,{recursive:true});
const browserEvidence=[],errors=[];
const entry=process.env.DESERT_BROWSER_URL??'http://127.0.0.1:43924/?test=1';
const point=({x,y})=>({x,y});
const shellVisible=page=>page.locator('.exp-wallet');
function apply(result){assert.ok(result.ok,result.message||result.reason);return result.profile;}
function northProfile(won){
 const p={...normalizeProfile(fresh()),gold:12000,materials:2400,spirit:1300};
 p.expedition.forts=FORTS.map(fort=>fort.id);p.expedition.player=point(FORTS.at(-1));
 const q=apply(travelRegion(p,'north'));
 if(won)q.expedition.north=northComplete(q.expedition.north,'fort',NORTH.boss.id);
 q.expedition.north.player=point(NORTH_DESERT_EXIT);
 return q;
}
function treeProfile(){
 let p={...normalizeProfile(fresh()),gold:12000,materials:2400,spirit:1300};
 for(const node of PLAYABLE_TREE_NODES.filter(n=>n.id!=='B24'&&n.id!=='U24')){
  p=apply(transactTree(p,{id:node.id,kind:{B:'build',U:'recruit',T:'research',X:'research'}[node.lane],slot:Object.keys(p.tree.buildings).length}));
 }
 return p;
}
function desertProfile(place){
 let p=apply(travelRegion(northProfile(true),'desert'));
 if(place==='battle'){
  p.tree=treeProfile().tree;
  p=apply(transactTree(p,{id:'B24',kind:'build',slot:23}));
  p=apply(transactTree(p,{id:'U24',kind:'recruit'}));
  p.expedition.food=460;
  for(let type=34;type<=37;type++)p=apply(recruitTraining(p,type,24));
 }
 const state=p.expedition.regions.desert;
 if(place==='exit'){state.player=point(DESERT.exit);return p;}
 // Separate authored UI fixtures for a large, explored map and for the beacon.
 const west=DESERT.outposts[0];
 const revealed=desertRegionEngine.complete(state,'fort',west.id);
 p.expedition.regions.desert=place==='beacon'?state:revealed;
 const convoy=revealed.patrols.find(row=>row.id==='desert-convoy');
 if(place==='convoy'){
  const leg=DESERT.patrolOrigins.find(origin=>origin.id===convoy.id).route[1];
  Object.assign(convoy,point(leg),{routeIndex:1});
 }
 p.expedition.regions.desert.player=point(place==='beacon'?west:{x:convoy.x+75,y:convoy.y+3});
 if(place==='battle'){
  p.expedition.regions.desert.explored=Array.from({length:198},(_,i)=>i);
  p.expedition.regions.desert.player=point(DESERT.boss);
 }
 return p;
}
async function open(profile,viewport){
 assert.ok(validate(profile),'valid isolated browser fixture');
 const context=await browser.newContext({viewport,hasTouch:true,deviceScaleFactor:1});
 const page=await context.newPage();
 page.on('pageerror',error=>errors.push(error.message));
 page.on('response',response=>{if(response.status()>=400)errors.push(response.status()+' '+response.url());});
 await page.addInitScript(data=>{
  const prefix='dadao.regions.test.save';
  if(!localStorage.getItem(prefix+'.head')){
   localStorage.setItem(prefix+'.slot0',JSON.stringify(data));
   localStorage.setItem(prefix+'.head','0');
  }
 },profile);
 await page.goto(entry);
 await page.locator('[aria-label="开始游戏"]').tap();
 return {page,context};
}
async function snapshot(page,file){
 await page.screenshot({path:fileURLToPath(new URL(file+'.png',output))});
}
async function clipCheck(locator,viewport){
 const box=await locator.boundingBox();assert.ok(box);
 assert.ok(box.width>0&&box.height>=44&&box.x>=0&&box.y>=0&&
  box.x+box.width<=viewport.width+.01&&box.y+box.height<=viewport.height+.01,JSON.stringify(box));
 return {height:Math.round(box.height),width:Math.round(box.width)};
}
async function currentProfile(page){
 return page.evaluate(()=>{
  const prefix='dadao.regions.test.save';
  return JSON.parse(localStorage.getItem(prefix+'.slot'+localStorage.getItem(prefix+'.head')));
 });
}
async function searchTree(page,id){
 await page.locator('.tree-dock [data-tree-action=search]').tap();
 const search=page.getByRole('textbox',{name:'查找节点'});
 await search.fill(id);await search.press('Enter');
 assert.equal(await page.locator('.tree-node.selected').getAttribute('data-node'),id);
}
async function joystickSmoke(page,context,viewport){
 const joystick=page.locator('.exp-joystick'),knob=joystick.locator('span');
 const box=await joystick.boundingBox();
 const first={x:Math.round(box.x+box.width/2),y:Math.round(box.y+box.height/2),id:1};
 const moved={...first,x:first.x+20};
 const other={x:Math.round(viewport.width*.65),y:Math.round(viewport.height*.4),id:2};
 const client=await context.newCDPSession(page);
 const dispatch=(type,touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints});
 await dispatch('touchStart',[first]);
 await dispatch('touchMove',[moved]);
 const active=await knob.evaluate(node=>node.style.transform);
 assert.match(active,/translate\((?!0px,)/);
 await dispatch('touchStart',[moved,other]);
 assert.equal(await knob.evaluate(node=>node.style.transform),active);
 await dispatch('touchCancel',[]);
 assert.equal(await knob.evaluate(node=>node.style.transform),'');
 await client.detach();
}
async function checkMap(viewport){
 const width=viewport.width;
 let session=await open(northProfile(false),viewport);
 let page=session.page;
 await page.locator('.exp-nav [data-exp=regions]').tap();
 assert.ok(await page.locator('[data-region=desert]').isDisabled());
 await clipCheck(page.locator('[data-exp=region-travel-close]'),viewport);
 await page.locator('[data-exp=region-travel-close]').tap();
 await session.context.close();

 session=await open(northProfile(true),viewport);page=session.page;
 await page.locator('.exp-nav [data-exp=regions]').tap();
 const route=page.locator('[data-region=desert]');
 const travelTarget=await clipCheck(route,viewport);
 assert.equal(await route.innerText(),'穿过入口');
 await snapshot(page,'travel-'+width);
 await route.tap();
 assert.match(await shellVisible(page).innerText(),/赤沙焦土/);
 assert.equal((await currentProfile(page)).expedition.currentRegion,'desert');
 const canvas=page.locator('.exp-world');
 const blocked=await canvas.evaluate(e=>!e.dispatchEvent(new Event('contextmenu',{bubbles:true,cancelable:true})));
 assert.ok(blocked);
 await joystickSmoke(page,session.context,viewport);
 await session.context.close();

 session=await open(desertProfile('beacon'),viewport);page=session.page;
 await page.locator('#exp-near [data-exp=interact]').tap();
 assert.match(await page.locator('.exp-regional-event').innerText(),/砂脊烽火台.*永久揭开周边迷雾/s);
 const repair=page.locator('[data-choice=repair]');
 await clipCheck(repair,viewport);
 await snapshot(page,'beacon-'+width);
 await repair.tap();
 const lit=(await currentProfile(page)).expedition.regions.desert;
 assert.ok(lit.outposts.includes(DESERT.outposts[0].id));
 assert.ok(lit.explored.length>35);
 await session.context.close();

 session=await open(desertProfile('convoy'),viewport);page=session.page;
 await page.locator('[data-exp=pause]').tap();
 const convoy=page.locator('#exp-near [data-exp=interact]');
 assert.match(await convoy.innerText(),/赤沙辎重队/);
 const convoyTarget=await clipCheck(convoy,viewport);
 await page.waitForFunction(async()=>{
  const asset=await import('/src/expedition-assets.js');
  return !!asset.asset('expedition/desert-world.jpg')&&!!asset.asset('expedition/desert-convoy.png')&&!!asset.asset('expedition/desert-beacon.png');
 });
 await snapshot(page,'desert-map-'+width);
 await convoy.tap();
 await page.locator('[data-exp=start-battle]').waitFor();
 assert.equal((await currentProfile(page)).expedition.pendingEncounter.targetId,'desert-convoy');
 await session.context.close();

 session=await open(desertProfile('battle'),viewport);page=session.page;
 await page.locator('[data-exp=pause]').tap();
 await page.locator('#exp-near [data-exp=interact]').tap();
 const start=page.locator('[data-exp=start-battle]');
 await start.waitFor();
 await clipCheck(start,viewport);
 assert.ok(await page.locator('.exp-war-power strong').evaluateAll(values=>values.every(value=>
  value.getBoundingClientRect().right<=value.closest('.exp-power-card').getBoundingClientRect().right)));
 assert.match(await page.locator('.exp-war-title').innerText(),/赤沙天关.*流沙与工事/s);
 await page.waitForFunction(async()=>{
  const {asset}=await import('/src/expedition-assets.js');
  return !!asset('expedition/desert-citadel.jpg');
 });
 await snapshot(page,'desert-citadel-'+width);
 await session.context.close();

 session=await open(desertProfile('exit'),viewport);page=session.page;
 await page.locator('.exp-nav [data-exp=regions]').tap();
 assert.match(await shellVisible(page).innerText(),/北境驿路/);
 const restored=await currentProfile(page);
 assert.ok(restored.expedition.regions.desert);
 await session.context.close();
 return {viewport,travelTarget,convoyTarget,beaconLit:true,returned:true,contextMenuPrevented:true,multiTouchCancelled:true};
}
async function checkTree(viewport){
 const {page,context}=await open(treeProfile(),viewport);
 await page.locator('.exp-nav [data-exp=growth]').tap();
 await searchTree(page,'U21');
 assert.equal(await page.locator('.tree-detail h2').innerText(),'线膛兵');
 const resonance=page.locator('.tree-resonance summary');
 await resonance.tap();
 assert.match(await page.locator('.tree-synergies').innerText(),/雷火破垒/);
 assert.match(await page.locator('.tree-synergies').innerText(),/战旗齐射/);
 await resonance.tap();
 await page.waitForFunction(()=>{
  const c=document.querySelector('.tree-detail [data-tree-art=U21]');
  return c?.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v>0);
 });
 await snapshot(page,'tree-'+viewport.width);
 await searchTree(page,'B24');
 await page.locator('[data-tree-action=preview]').tap();
 const plot=page.locator('[data-plot="23"]');
 await plot.tap();
 await clipCheck(page.locator('[data-tree-action=confirm]'),viewport);
 await page.locator('[data-tree-action=confirm]').tap();
 assert.equal((await currentProfile(page)).tree.buildings.B24,23);
 await page.locator('.tree-dock [data-tree-action=more]').tap();
 await page.locator('[data-tree-action=camp]').tap();
 assert.match(await page.locator('.tree-modal h2').innerText(),/24\/24/);
 await snapshot(page,'slots-'+viewport.width);
 await page.locator('[data-tree-action=cancel]').tap();
 await page.locator('[data-tree-action=home]').tap();
 await page.locator('.exp-nav [data-exp=camp]').tap();
 const camp=page.locator('[data-camp-era=rifle]');
 assert.match(await camp.innerText(),/线膛旗阵营/);
 await camp.locator('img').evaluate(img=>img.decode());
 await page.waitForFunction(()=>document.querySelector('.exp-toast')?.textContent==='');
 await snapshot(page,'camp-'+viewport.width);
 await context.close();
 return {view:'tree',viewport,savedBuilding:'B24',plot:24};
}
try{
 for(const [width,height] of [[667,375],[844,390],[1280,720]]){
  const viewport={width,height};
  browserEvidence.push(await checkMap(viewport),await checkTree(viewport));
 }
 assert.deepEqual(errors,[]);
}finally{
 await browser.close();
 writeFileSync(new URL('./browser.json',evidenceRoot),JSON.stringify({browserEvidence,errors},null,2)+'\n');
}
