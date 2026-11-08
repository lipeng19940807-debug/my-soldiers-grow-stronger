import {ExpeditionCloudSave,CLOUD_SAVE_NOTICE} from './expedition-cloud-save.js';

function snapshotTime(value){if(value===undefined||value===null||value==='')return '时间未提供';const n=Number(value),date=Number.isFinite(n)?new Date(n<1e12?n*1000:n):new Date(value);return Number.isFinite(date.getTime())?date.toLocaleString('zh-CN',{hour12:false}):'时间未提供';}

/** No local writes: restore must preserve a recoverable local copy before committing,
 * and return true/{ok:true} only after the commit is verified. Call cleanup on close.
 * client is an optional contract-test seam; production uses the TapTap adapter. */
export function mountCloudSavePanel(container,{getProfile,restore,client=new ExpeditionCloudSave()}={}){
 const doc=container.ownerDocument;
 let alive=true,busy=false,preview=null,archives=[],confirmCancel=null;
 const listeners=[];
 function el(tag,text,parent=root){const node=doc.createElement(tag);if(text!==undefined)node.textContent=text;parent.appendChild(node);return node;}
 const root=doc.createElement('section');root.className='expedition-cloud-panel';container.appendChild(root);
 el('h3','TapTap 手动云快照');
 const capability=client.capability();
 el('p',capability.message);
 el('p','普通 Chrome / 网页预览通常没有 TapTap 宿主接口，不能据此验证云存档。设备本地保存和导出备份仍可使用。');
 el('p',CLOUD_SAVE_NOTICE);
 const status=el('p','尚未请求云端。');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const upload=el('button','创建手动云快照'),list=el('button','读取云快照列表');
 const selector=el('select');selector.setAttribute('aria-label','选择要预览的云快照');
 const placeholder=el('option','请先读取列表并选择快照',selector);placeholder.value='';selector.value='';
 const read=el('button','下载并校验所选快照');
 const details=el('p','尚未选择云快照，本地进度不会被自动替换。');
 const restoreButton=el('button','恢复已预览的云快照');
 const confirmation=el('div');confirmation.setAttribute('aria-label','云存档操作确认');confirmation.hidden=true;
 const message=el('p','',confirmation),yes=el('button','',confirmation),no=el('button','取消',confirmation);
 for(const button of [upload,list,read,restoreButton,yes,no])button.type='button';
 function on(node,event,fn){node.addEventListener(event,fn);listeners.push(()=>node.removeEventListener(event,fn));}
 function selected(){return archives[Number(selector.value)]&&selector.value!==''?archives[Number(selector.value)]:null;}
 function refresh(){if(!alive)return;upload.disabled=busy||!capability.available;list.disabled=busy||!capability.available;selector.disabled=busy||!archives.length;read.disabled=busy||!selected();restoreButton.disabled=busy||!preview||typeof restore!=='function';root.setAttribute('aria-busy',String(busy));}
 function say(text){if(alive)status.textContent=text;}
 function ask(text,label){if(!alive)return Promise.resolve(false);message.textContent=text;yes.textContent=label;confirmation.hidden=false;return new Promise(resolve=>{let ended=false;const finish=value=>{if(ended)return;ended=true;yes.removeEventListener('click',accept);no.removeEventListener('click',cancel);confirmation.hidden=true;confirmCancel=null;resolve(alive&&value);};const accept=()=>finish(true),cancel=()=>finish(false);yes.addEventListener('click',accept);no.addEventListener('click',cancel);confirmCancel=cancel;});}
 async function work(wait,fn){if(!alive||busy)return;busy=true;say(wait);refresh();try{await fn();}catch(error){const trustedCodes=['unavailable','busy','cooldown','invalid','invalid-list','quota','host-error','uncertain','timeout','too-large','verification'];say(trustedCodes.includes(error?.code)?String(error.message):'操作未完成，请检查本地备份和云端状态；没有确认成功，请勿盲目重试。');}finally{busy=false;refresh();}}
 on(upload,'click',()=>work('正在读取云档列表，上传前会请你确认……',async()=>{
  const result=await client.createSnapshot(getProfile(),{confirm:async info=>{say('等待确认；取消不会上传。');const approved=await ask(info.notice+'\n本次快照修订号：'+info.revision+'。已有云档：'+info.existingCount+'。','确认上传新快照');if(approved)say('正在上传并下载核验，请勿重复操作。关闭面板不会撤销已发出的上传。');return approved;}});
  if(!alive)return;
  say(result?.status==='verified'?'云快照已创建，并已下载核验成功。本地进度保持不变。':result?.status==='cancelled'?'已取消上传，本地与云端进度均未替换。':'云端结果尚未确认，请检查快照列表，勿重复上传。');
 }));
 on(list,'click',()=>work('正在读取云快照列表……',async()=>{
  preview=null;archives=[];details.textContent='尚未选择云快照，本地进度不会被自动替换。';
  selector.replaceChildren(placeholder);selector.value='';
  const result=await client.listSnapshots();if(!alive)return;archives=result;
  archives.forEach((archive,index)=>{const option=el('option','快照 '+(index+1)+' · '+snapshotTime(archive.modifiedTime),selector);option.value=String(index);});
  say(archives.length?'已读取 '+archives.length+' 份云快照，请明确选择一份后下载预览。':'当前账号没有本游戏的云快照，本地进度保持不变。');
 }));
 on(selector,'change',()=>{if(!alive||busy)return;preview=null;details.textContent='请选择下载并校验；切换快照后必须重新预览。';say(selected()?'已选择快照，尚未下载或恢复。':'未选择快照。');refresh();});
 on(read,'click',()=>{const archive=selected();if(!archive)return;return work('正在下载并校验所选云快照……',async()=>{
  preview=null;const result=await client.readSnapshot(archive);if(!alive)return;preview=result;
  const p=result.profile;details.textContent='所选快照：'+String(archive.name)+'\n格式版本：'+p.schema+'；修订号：'+p.revision+'\n金币：'+p.gold+'；经验：'+p.xp+'；材料：'+(p.materials??0)+'；灵力：'+(p.spirit??0)+'；粮食：'+(p.expedition?.food??0)+'；远征天数：'+(p.expedition?.day??'未开启');
  say('下载与格式校验通过，仅供预览，尚未替换本地进度。');
 });});
 on(restoreButton,'click',()=>{if(!preview||typeof restore!=='function')return;return work('等待恢复确认……',async()=>{
  const chosen=preview;const approved=await ask('确认使用刚预览的云快照（修订号 '+chosen.profile.revision+'）替换当前本地进度？恢复流程必须先保留可恢复的本地副本，备份失败时不得继续。','确认备份本地并恢复');
  if(!approved){say('已取消恢复，本地进度未替换。');return;}
  if(!alive)return;say('正在保留本地副本并恢复，请勿关闭或重复操作……');
  const result=await restore(structuredClone(chosen.profile));if(!alive)return;
  if(result===true||result?.ok===true){preview=null;say('恢复已完成，本地原进度副本由恢复流程保留。');}else say('恢复未确认成功，请检查本地备份和保存状态；不会自动重试。');
 });});
 refresh();
 return ()=>{if(!alive)return;alive=false;confirmCancel?.();listeners.forEach(remove=>remove());root.remove();preview=null;archives=[];};
}
