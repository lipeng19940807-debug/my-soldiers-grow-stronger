import {importRegionProfile} from './region-save-migration.js';
import {validate} from './save.js';
import {normalizeProfile} from './profile.js';
// Caller must obtain explicit confirmation. Keep one verified pre-restore
// snapshot, separate from the rotating journal, before changing the local head.
export function restoreWithBackup(store,current,incoming){
 if(!validate(current)||!validate(incoming))throw Error('存档格式无效，未恢复');
 store.assertCurrent();
 const raw=JSON.stringify(current),key=store.prefix+'.before-cloud-restore';
 store.assertWritable();
 store.storage.setItem(key,raw);
 if(store.read('.before-cloud-restore')!==raw)throw Error('恢复前本地备份未写入，未覆盖当前进度');
 const candidate=normalizeProfile(structuredClone(incoming));
 candidate.revision=Math.max(candidate.revision,current.revision);
 const restored=importRegionProfile(store,candidate,{normalize:normalizeProfile,validate});if(!restored.ok)throw restored.error;
 return restored.profile;
}
export function readRestoreBackup(store){
 let p;try{p=JSON.parse(store.read('.before-cloud-restore'))}catch{}
 return validate(p)?p:null;
}
