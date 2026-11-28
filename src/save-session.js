// localStorage has atomic individual writes, but no compare-and-swap or
// transaction spanning the journal. Keep one browser-managed writer for the
// entire page session, including migration, restore, staging and finalization.
// A suspended writer keeps its lock. A terminated page cannot resume writing.
// Shared localStorage always uses a native lock. The LAN preview uses a
// different journal in top-level, tab-scoped sessionStorage.
const sessions=new WeakMap();
export const LAN_PREVIEW_SAVE_PREFIX='dadao.regions.lan-preview.save';
const problem=(code,message)=>Object.assign(new Error(message),{code});
const unavailable=()=>problem('save-lock-unavailable','此浏览器不支持安全存档锁，请使用支持 Web Locks 的浏览器；原存档未改动');
const busy=()=>problem('save-lock-busy','其他页面正在使用此存档，请关闭其他游戏页面后刷新');
const released=()=>problem('save-session-released','存档会话已关闭，请刷新页面重新获取安全存档锁');

function stateFor(session,prefix){
 const state=session&&sessions.get(session);
 if(!state)throw unavailable();
 if(state.prefix!==prefix)throw problem('save-lock-mismatch','存档锁与当前存档不匹配，未写入进度');
 if(!state.held||state.closing)throw released();
 if(state.writing)throw problem('save-operation-busy','其他存档操作正在进行，请稍后重试');
 return state;
}
function finishRelease(state){
 if(state.closing&&!state.writing&&state.held){state.held=false;state.releaseNative()}
}
export function assertSaveSession(session,prefix){stateFor(session,prefix)}
// Internal synchronous write boundary. Reject same-session reentrancy as well
// as other pages. Releasing during a write does not let a successor start until
// the complete journal operation (including finalization) has exited.
export function runSaveOperation(session,prefix,operation){
 const state=stateFor(session,prefix);state.writing=true;
 try{return operation()}finally{state.writing=false;finishRelease(state)}
}

function registerSession(state){
 const session=Object.freeze({
  prefix:state.prefix,
  get active(){return state.held&&!state.closing},
  assertActive(expectedPrefix=state.prefix){assertSaveSession(session,expectedPrefix)},
  release(){state.closing=true;finishRelease(state)},
 });
 sessions.set(session,state);
 return session;
}

export function createLanPreviewSession(){
 return registerSession({
  prefix:LAN_PREVIEW_SAVE_PREFIX,held:true,closing:false,writing:false,releaseNative(){},
 });
}

export function acquireSaveSession(prefix,{locks=globalThis.navigator?.locks,timeoutMs=5000}={}){
 if(typeof prefix!=='string'||!prefix)return Promise.reject(problem('save-lock-mismatch','存档命名空间无效'));
 if(typeof locks?.request!=='function')return Promise.reject(unavailable());
 return new Promise((resolve,reject)=>{
  let state,settled=false;
  const finishFailure=error=>{if(!settled){settled=true;clearTimeout(timer);reject(error)}};
  const timer=setTimeout(()=>finishFailure(problem('save-lock-timeout','安全存档锁未响应，请关闭其他游戏页面后刷新；原存档未改动')),Number.isFinite(timeoutMs)&&timeoutMs>0?timeoutMs:5000);
  try{
   const pending=locks.request('dadao:save-writer:'+prefix,{mode:'exclusive',ifAvailable:true},lock=>{
    // A delayed grant after timeout must be returned immediately. It cannot
    // revive a page that has already entered its export-only failure state.
    if(settled)return;
    if(!lock){finishFailure(busy());return}
    let releaseNative;
    const held=new Promise(done=>{releaseNative=done});
    state={prefix,held:true,closing:false,writing:false,releaseNative};
    const session=registerSession(state);
    settled=true;clearTimeout(timer);resolve(session);return held;
   });
   // Unexpected lock-manager failure/loss also invalidates the capability.
   Promise.resolve(pending).then(()=>{
    if(state){state.held=false;state.closing=true}else finishFailure(unavailable());
   },()=>{
    if(state){state.held=false;state.closing=true}finishFailure(unavailable());
   });
  }catch{
   if(state){state.held=false;state.closing=true}finishFailure(unavailable());
  }
 });
}
