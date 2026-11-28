import fs from 'node:fs';
import path from 'node:path';

// Preserve source art and obsolete prototype art in public for local tooling.
const sourceOnly=new Set([
 'battlefield.png','equipment.png','modern-units.png','title-approved.png','units.png',
 'expedition/deploy-bridge.jpg','expedition/world-ground.png','expedition/battle-ground.png',
 'expedition/atlas.png','expedition/resources.png','expedition/terrain-atlas.png',
 'tree/panel.png','tree/paper.png','tree/buildings.png','tree/cultivation.png',
 'tree/technology.png','tree/troops.png','tree/chapter5-atlas.png','tree/chapter6-atlas.png',
]);
const assets=path.resolve('public/assets');
const staging=fs.mkdtempSync('.dist-');
try{
 for(const entry of ['index.html','src']){
  fs.cpSync(entry,path.join(staging,entry),{recursive:true,filter:file=>path.basename(file)!=='.DS_Store'});
 }
 fs.cpSync(assets,path.join(staging,'assets'),{recursive:true,filter:file=>
  path.basename(file)!=='.DS_Store'&&!sourceOnly.has(path.relative(assets,file).split(path.sep).join('/'))
 });
 fs.rmSync('dist',{recursive:true,force:true});
 fs.renameSync(staging,'dist');
}finally{
 fs.rmSync(staging,{recursive:true,force:true});
}
console.log('Built dist — static browser H5, no external runtime dependencies');
