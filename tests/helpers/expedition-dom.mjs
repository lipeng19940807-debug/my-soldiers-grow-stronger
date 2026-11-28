// Deterministic DOM/RAF fixture for the actual expedition UI and game modules.
// This checks event/lifecycle contracts, not browser layout or physical devices.
const voidTags=new Set(['input','img','br','hr','meta','link','source','wbr']);
const decode=s=>s.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&');
class Events {
 events=new Map();
 addEventListener(type,fn){if(!this.events.has(type))this.events.set(type,new Set());this.events.get(type).add(fn)}
 removeEventListener(type,fn){this.events.get(type)?.delete(fn)}
 dispatchEvent(event){event.target??=this;event.type??='click';event.preventDefault??=()=>{};event.stopPropagation??=()=>{event.stopped=true};for(const fn of [...(this.events.get(event.type)||[])])fn(event);return true}
 listenerCount(type){return this.events.get(type)?.size||0}
}
class Element extends Events {
 constructor(tag,doc){super();this.tagName=tag.toLowerCase();this.ownerDocument=doc;this.children=[];this.dataset={};this.attrs={};this.style={setProperty(key,value){this[key]=value}};this.value='';this.disabled=false;this.parentNode=null;this._text='';this.rect={left:0,top:0,width:844,height:390};this.draws=0;this.context=null}
 get isConnected(){return this===this.ownerDocument.root||!!this.parentNode?.isConnected}
 get clientWidth(){return this.rect.width}get clientHeight(){return this.rect.height}
 get className(){return this.attrs.class||''}set className(v){this.setAttribute('class',v)}
 setAttribute(name,value){this.attrs[name]=String(value);if(name.startsWith('data-'))this.dataset[name.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=String(value);if(name==='disabled')this.disabled=true;if(name==='value')this.value=String(value)}
 getAttribute(name){return this.attrs[name]??null}
 get textContent(){return this._text+this.children.map(n=>n.textContent).join('')}
 set textContent(value){this.replaceChildren();this._text=String(value)}
 get innerHTML(){return this._html||''}
 set innerHTML(html){this.replaceChildren();this._html=html;const stack=[this];for(const token of String(html).match(/<[^>]*>|[^<]+/g)||[]){if(token.startsWith('</')){stack.pop();continue}if(token.startsWith('<')){const match=/^<([\w-]+)([\s\S]*?)\/?\s*>$/.exec(token);if(!match)continue;const [,tag,rest]=match,node=this.ownerDocument.createElement(tag);for(const a of rest.matchAll(/([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g))node.setAttribute(a[1],decode(a[2]??a[3]??a[4]??''));stack.at(-1).append(node);if(!voidTags.has(tag)&&!token.endsWith('/>'))stack.push(node)}else stack.at(-1)._text+=decode(token)}}
 append(...nodes){for(const node of nodes){node.parentNode=this;this.children.push(node)}}
 appendChild(node){this.append(node);return node}
 replaceChildren(...nodes){for(const c of this.children)c.parentNode=null;this.children=[];this._text='';this.append(...nodes)}
 replaceWith(node){const parent=this.parentNode;if(!parent)return;node.remove();parent.children[parent.children.indexOf(this)]=node;node.parentNode=parent;this.parentNode=null}
 remove(){if(this.parentNode){this.parentNode.children=this.parentNode.children.filter(n=>n!==this);this.parentNode=null}}
 matches(selector){const attr=selector.match(/\[([^=\]]+)(?:=["']?([^\]"']+)["']?)?\]/);if(attr&&(!Object.hasOwn(this.attrs,attr[1])||(attr[2]!==undefined&&this.attrs[attr[1]]!==attr[2])))return false;const rest=selector.replace(/\[[^\]]+\]/g,'');const id=rest.match(/#([\w-]+)/)?.[1];if(id&&this.attrs.id!==id)return false;const classes=[...rest.matchAll(/\.([\w-]+)/g)].map(m=>m[1]);if(classes.some(c=>!this.className.split(/\s+/).includes(c)))return false;const tag=rest.match(/^[\w-]+/)?.[0];return !tag||this.tagName===tag}
 all(){return this.children.flatMap(n=>[n,...n.all()])}
 querySelectorAll(selector){return this.all().filter(n=>selector.split(',').some(s=>n.matches(s.trim())))}
 querySelector(selector){return this.querySelectorAll(selector)[0]||null}
 closest(selector){return this.matches(selector)?this:this.parentNode?.closest(selector)||null}
 getBoundingClientRect(){return {...this.rect,right:this.rect.left+this.rect.width,bottom:this.rect.top+this.rect.height}}
 setPointerCapture(id){if(this.ownerDocument.captureError)throw Error('Inactive pointer');this.ownerDocument.captures.set(id,this)}
 hasPointerCapture(id){return this.ownerDocument.captures.get(id)===this}
 releasePointerCapture(id){if(this.hasPointerCapture(id)){this.ownerDocument.captures.delete(id);this.dispatchEvent({type:'lostpointercapture',pointerId:id})}}
 fire(type='click',extra={}){if(this.disabled&&type==='click')return;const e={type,target:this,...extra};const path=[];for(let n=this;n;n=n.parentNode)path.push(n);for(const n of path){n.dispatchEvent(e);if(e.stopped)break}return e}
 click(){this.fire('click')}
 getContext(){if(this.context)return this.context;const node=this;this.context=new Proxy({measureText:text=>({width:String(text).length*8}),createRadialGradient:()=>({addColorStop(){}}),createLinearGradient:()=>({addColorStop(){}})},{get(target,key){return key in target?target[key]:(...args)=>{if(node.ownerDocument.paintError){const error=node.ownerDocument.paintError;node.ownerDocument.paintError=null;throw error}node.draws++}},set(target,key,value){target[key]=value;return true}});return this.context}
}
export function expeditionDOM(){
 const frames=new Map(),errors=[],old=new Map();let nextFrame=0,now=1000;
 const doc=new Events();Object.assign(doc,{hidden:false,captures:new Map(),captureError:false,paintError:null,createElement:tag=>new Element(tag,doc)});doc.root=doc.createElement('main');const app=doc.createElement('div');doc.root.append(app);doc.querySelector=s=>doc.root.querySelector(s);doc.querySelectorAll=s=>doc.root.querySelectorAll(s);
 const win=new Events();
 const install=(name,value)=>{old.set(name,Object.getOwnPropertyDescriptor(globalThis,name));Object.defineProperty(globalThis,name,{configurable:true,writable:true,value})};
 install('document',doc);install('window',win);install('Element',Element);install('devicePixelRatio',1);install('Image',class{complete=true;naturalWidth=900;naturalHeight=600});install('performance',{now:()=>now});install('requestAnimationFrame',fn=>{const id=++nextFrame;frames.set(id,fn);return id});install('cancelAnimationFrame',id=>frames.delete(id));
 const frame=(ms=1000/60)=>{now+=ms;const batch=[...frames];frames.clear();for(const [,fn]of batch){try{fn(now)}catch(error){errors.push(error)}}};
 return {app,doc,win,errors,frames,frame,advance(n=1,ms=1000/60){for(let i=0;i<n;i++)frame(ms)},find:selector=>app.querySelector(selector),click(action){const el=app.querySelector(`[data-exp="${action}"]`);if(!el)throw Error('Missing action '+action);el.click();return el},endDetachedCapture(id){const target=doc.captures.get(id);doc.captures.delete(id);(target?.isConnected?target:doc).dispatchEvent({type:'lostpointercapture',pointerId:id})},restore(){for(const [name,descriptor]of old)if(descriptor)Object.defineProperty(globalThis,name,descriptor);else delete globalThis[name]}};
}
