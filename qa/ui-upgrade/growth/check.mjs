import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {fresh} from '../../../src/game.js';
import {normalizeProfile} from '../../../src/profile.js';
import {PLAYABLE_TREE_NODES} from '../../../src/tree-data.js';
import {transactTree} from '../../../src/tree-progression.js';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_ENTRY??'/Users/lipeng1/baozi-game/node_modules/playwright/index.mjs'));
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
const base=process.env.UI_URL??'http://localhost:47391/?test=1';
const root=new URL('./',import.meta.url),observations=[],errors=[];
let profile={...normalizeProfile(fresh()),gold:12000,materials:2400,spirit:1300};
for(const node of PLAYABLE_TREE_NODES.filter(n=>!['B24','U24'].includes(n.id))){
 const r=transactTree(profile,{id:node.id,kind:{B:'build',U:'recruit',T:'research',X:'research'}[node.lane],slot:Object.keys(profile.tree.buildings).length});
 assert.ok(r.ok);profile=r.profile;
}
const checkControls=async locator=>{
 const failures=await locator.evaluateAll(elements=>elements.filter(el=>{
  const r=el.getBoundingClientRect(),style=getComputedStyle(el);
  if(style.visibility==='hidden'||!r.width||!r.height)return false;
  const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
  return r.x<-.1||r.y<-.1||r.right>innerWidth+.1||r.bottom>innerHeight+.1||
   r.height<43.99||!el.contains(hit)||el.scrollWidth>el.clientWidth+1;
 }).map(el=>el.textContent.trim()));
 assert.deepEqual(failures,[]);
};
try{
 for(const [width,height] of [[667,375],[844,390],[1280,720]]){
  const ctx=await browser.newContext({viewport:{width,height},hasTouch:true});
  const page=await ctx.newPage();page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(p=>{localStorage.setItem('dadao.regions.test.save.slot0',JSON.stringify(p));localStorage.setItem('dadao.regions.test.save.head','0');},profile);
  await page.goto(base);await page.locator('[aria-label="开始游戏"]').tap();await page.locator('.exp-nav [data-exp=growth]').tap();
  const act=name=>page.locator('[data-tree-action="'+name+'"]').filter({visible:true}).first();
  const search=async id=>{await page.locator('.tree-dock [data-tree-action=search]').tap();const input=page.locator('.tree-search input');await input.fill(id);await input.press('Enter');assert.equal(await page.locator('.tree-node.selected').getAttribute('data-node'),id);};
  const treeShot=name=>page.screenshot({path:fileURLToPath(new URL('browser/'+name+'-'+width+'.png',root))});
  await page.locator('.tree-header select').selectOption('5');
  await page.locator('[data-lane=U]').tap();await search('U21');
  await checkControls(page.locator('.tree-header>button,.tree-header summary,.tree-header select,.tree-dock button,.tree-lanes button,.tree-detail-action button'));
  const geometry=await page.evaluate(()=>{
   const box=s=>document.querySelector(s).getBoundingClientRect(),rail=box('.tree-lanes'),map=box('.tree-map'),drawer=box('.tree-detail');
   return {railWidth:rail.width,railRight:rail.right,mapLeft:map.left,mapRight:map.right,drawerLeft:drawer.left,headerHeight:box('.tree-header').height};
  });assert.ok(geometry.railRight<=geometry.mapLeft+.01&&geometry.mapRight<=geometry.drawerLeft+.01);
  await page.waitForFunction(()=>{const c=document.querySelector('.tree-detail-art');return c?.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v);});
  await treeShot('tree');
  await page.locator('.tree-resonance summary').tap();
  await checkControls(page.locator('.tree-synergies button'));await page.locator('.tree-synergies button').last().tap();
  assert.equal(await page.locator('.tree-resonance').getAttribute('open'),null);
  await act('zoomin').tap();assert.equal(await page.locator('.tree-camera output').innerText(),'120%');
  const center=await page.locator('.tree-map').boundingBox();
  const cdp=await ctx.newCDPSession(page);
  const xy={x:Math.round(center.x+center.width/2),y:Math.round(center.y+center.height/2)};
  const sendTouch=(type,offset)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:offset?[
   {id:1,x:xy.x-offset,y:xy.y},{id:2,x:xy.x+offset,y:xy.y},
  ]:[]});
  await sendTouch('touchStart',24);await sendTouch('touchMove',32);await sendTouch('touchEnd');
  assert.notEqual(await page.locator('.tree-camera output').innerText(),'120%');
  await cdp.detach();
  const oldTransform=await page.locator('.tree-world').evaluate(el=>el.style.transform);
  await page.mouse.move(center.x+30,center.y+22);await page.mouse.down();await page.mouse.move(center.x+80,center.y+54,{steps:6});await page.mouse.up();
  assert.notEqual(await page.locator('.tree-world').evaluate(el=>el.style.transform),oldTransform);
  await search('B24');await act('preview').tap();await checkControls(page.locator('[data-plot],.tree-modal-close,.tree-modal>.tree-primary'));
  await page.locator('[data-plot="23"]').tap();await act('confirm').tap();
  await page.locator('.tree-dock [data-tree-action=plots]').tap();await page.waitForSelector('.tree-modal h2');
  assert.match(await page.locator('.tree-modal h2').innerText(),/24\/24/);
  const grid=await page.locator('.tree-plots button').evaluateAll(els=>({columns:new Set(els.map(el=>el.offsetLeft)).size,rows:new Set(els.map(el=>el.offsetTop)).size,count:els.length,scrolled:document.querySelector('.tree-modal').scrollHeight>document.querySelector('.tree-modal').clientHeight}));
  assert.deepEqual(grid,{columns:6,rows:4,count:24,scrolled:false});await checkControls(page.locator('.tree-plots button,.tree-modal-close'));await treeShot('slots');
  await page.locator('.tree-plots button').last().tap();assert.equal(await page.locator('.tree-node.selected').getAttribute('data-node'),'B24');
  await act('home').tap();await page.locator('.exp-nav').waitFor();
  await page.locator('.exp-nav [data-exp=camp]').tap();
  await page.locator('[data-exp=growth-plots]').tap();
  assert.match(await page.locator('.tree-modal h2').innerText(),/24\/24/);
  await page.locator('.tree-modal-close').tap();await act('home').tap();
  await page.locator('[data-exp=growth-plots]').waitFor();
  observations.push({width,height,campShortcutRoundtrip:true,...geometry,...grid,pinch:true,drag:true,synergyJump:true,purchasedPlot:24});await ctx.close();
 }
 assert.deepEqual(errors,[]);
 fs.writeFileSync(new URL('checks.json',root),JSON.stringify({observations,errors},null,2)+'\n');
}finally{await browser.close();}
