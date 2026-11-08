import {SaveStore as RealSaveStore} from '../../src/save.js';
import {acquireSaveSession} from '../../src/save-session.js';

// Models the Web Locks lifetime, not a localStorage/CAS substitute. Independent
// callers share this manager to model pages on the same origin.
export class FakeLockManager {
 held=new Map();requests=[];
 request(name,options,callback){
  this.requests.push({name,...options});
  if(options.mode!=='exclusive'||options.ifAvailable!==true)throw Error('Unsupported test lock request');
  if(this.held.has(name))return Promise.resolve(callback(null));
  const token={name,mode:'exclusive'};this.held.set(name,token);
  let result;
  try{result=callback(token)}catch(error){this.held.delete(name);return Promise.reject(error)}
  return Promise.resolve(result).finally(()=>{if(this.held.get(name)===token)this.held.delete(name)});
 }
}

export async function createTestSaveStore(prefixes=['test','dadao.save']){
 const locks=new FakeLockManager(),sessions=new Map();
 for(const prefix of prefixes)sessions.set(prefix,await acquireSaveSession(prefix,{locks}));
 return class TestSaveStore extends RealSaveStore {
  static lockManager=locks;
  static sessionFor(prefix){return sessions.get(prefix)}
  constructor(storage,prefix='dadao.save',options={}){
   if(!sessions.has(prefix)&&!options.session)throw Error('Missing test save-session prefix: '+prefix);
   super(storage,prefix,{session:sessions.get(prefix),...options});
  }
 };
}
