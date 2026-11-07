import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const version=JSON.parse(fs.readFileSync('package.json')).version;
const output=path.resolve('../releases');
const buildId=process.env.BUILD_ID||'qa3';
if(!/^[a-z0-9-]+$/.test(buildId))throw Error('Invalid build ID');
const folder=path.join(output,'soldiers-'+version+'-h5-'+buildId);
if(fs.existsSync(folder))throw Error('Output exists; retain it and choose a new candidate instead of overwriting.');
fs.mkdirSync(folder,{recursive:true});
fs.cpSync('dist',path.join(folder,'game'),{recursive:true});
const files=[];
function walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory())walk(p);else files.push(p)}}
walk(path.join(folder,'game'));
for(const f of files){if(/\.(html|css|js)$/.test(f)&&/(?:["']\/(?:src|assets)\/)/.test(fs.readFileSync(f,'utf8')))throw Error('Root-relative runtime asset: '+f)}
const name='my-soldiers-grow-stronger-'+version+'-taptap-h5-'+buildId+'.zip';
const archive=path.join(output,name);
if(fs.existsSync(archive))throw Error('Archive exists; do not overwrite a release.');
const zipped=spawnSync('zip',['-q','-r','-X',archive,'game'],{cwd:folder,stdio:'inherit'});if(zipped.status!==0)throw Error('ZIP failed');
const manifest={version,channel:'TapTap H5 self-test',orientation:'landscape',appId:1038654,sourceCommit:spawnSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).stdout.trim(),archive,bytes:fs.statSync(archive).size,sha256:createHash('sha256').update(fs.readFileSync(archive)).digest('hex'),files:files.map(f=>({file:path.relative(folder,f),bytes:fs.statSync(f).size,sha256:createHash('sha256').update(fs.readFileSync(f)).digest('hex')}))};
fs.writeFileSync(path.join(output,'manifest-'+version+'-'+buildId+'.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify({archive,bytes:manifest.bytes,sha256:manifest.sha256,files:files.length}));
