import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {LAN_PREVIEW_SAVE_PREFIX} from '../../src/save-session.js';

const lanUrl=process.env.LAN_PREVIEW_URL;
assert.ok(lanUrl,'Set LAN_PREVIEW_URL to the HTTP LAN address with ?test=1');
const {chromium,webkit}=await import(pathToFileURL(process.env.PLAYWRIGHT_ENTRY??'/Users/lipeng1/baozi-game/node_modules/playwright/index.mjs'));

const title=page=>page.getByRole('button',{name:'开始游戏'});
const readSave=page=>page.evaluate(prefix=>{
 const head=sessionStorage.getItem(prefix+'.head');
 return JSON.parse(sessionStorage.getItem(prefix+'.slot'+head));
},LAN_PREVIEW_SAVE_PREFIX);
const sharedSaves=page=>page.evaluate(()=>Object.fromEntries(
 Object.keys(localStorage).filter(key=>key.startsWith('dadao.')).map(key=>[key,localStorage.getItem(key)]),
));

async function check(browser){
 const context=await browser.newContext({viewport:{width:844,height:390},hasTouch:true});
 await context.addInitScript(()=>{
  localStorage.setItem('dadao.regions.save.head','original-production-head');
  localStorage.setItem('dadao.regions.test.save.head','original-test-head');
 });
 const page=await context.newPage();
 const errors=[];
 page.on('pageerror',error=>errors.push(String(error)));
 await page.goto(lanUrl);
 assert.equal(await page.evaluate(()=>isSecureContext),false);
 assert.equal(await page.evaluate(()=>typeof navigator.locks),'undefined');
 await title(page).waitFor();
 const shared=await sharedSaves(page);
 const initial=await readSave(page);
 await title(page).tap();
 const world=page.locator('.exp-world');
 await world.waitFor();
 await page.locator('.exp-nav [data-exp=army]').tap();
 await page.locator('[data-exp=recruit-quantity][data-count="1"]').tap();
 await page.locator('[data-exp=train-batch]').tap();
 const trained=await readSave(page);
 assert.equal(trained.expedition.army[0].trained,initial.expedition.army[0].trained+1);
 assert.ok(trained.gold<initial.gold);
 await page.reload();
 await title(page).waitFor();
 assert.deepEqual(await readSave(page),trained);
 await page.getByRole('button',{name:'设置与存档'}).tap();
 assert.match(await page.locator('.settings').innerText(),/进度随当前标签页保留/);
 assert.ok(await page.getByRole('button',{name:'导出存档',exact:true}).isVisible());

 const otherTab=await context.newPage();
 await otherTab.goto(lanUrl);
 await title(otherTab).waitFor();
 const otherSave=await readSave(otherTab);
 assert.equal(otherSave.expedition.army[0].trained,initial.expedition.army[0].trained);
 assert.equal(otherSave.gold,initial.gold);
 assert.deepEqual(await readSave(page),trained);
 assert.deepEqual(await sharedSaves(page),shared);

 const ordinaryUrl=new URL(lanUrl);
 ordinaryUrl.searchParams.delete('test');
 await otherTab.goto(ordinaryUrl.href);
 await otherTab.locator('#boot-error').waitFor();
 assert.match(await otherTab.locator('#boot-error').innerText(),/Web Locks/);
 assert.deepEqual(await sharedSaves(otherTab),shared);
 assert.deepEqual(errors,[]);
 await context.close();
}

for(const [engine,options] of [
 [chromium,{executablePath:process.env.CHROME_BIN??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'}],
 [webkit,{}],
]){
 const browser=await engine.launch(options);
 try{
  await check(browser);
  console.log(engine.name()+': game entry, recruitment, reload, tab isolation, normal save protection');
 }finally{await browser.close()}
}
