// Platform adapter contract. No real ad provider, credentials, or completed-ad simulation.
export const AD_NODES=Object.freeze([{id:'elite-squad',name:'精锐编制',status:'coming-soon'},{id:'tactical-specialization',name:'战术专精',status:'coming-soon'}]);
export async function requestAdUnlock(nodeId){if(!AD_NODES.some(n=>n.id===nodeId))throw Error('Unknown node');return {unlocked:false,reason:'ads-not-integrated'};}
export function cloudCapability(){return {available:false,reason:'browser-local-mvp',message:'普通浏览器本地版本，尚未接入账号或云同步'};}
