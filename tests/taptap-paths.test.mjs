import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const text=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('H5 entry keeps module and CSS URLs inside nested package directory',()=>{
 const html=text('index.html');
 for(const [,ref] of html.matchAll(/(?:href|src)="([^"]+)"/g)){assert.ok(ref.startsWith('./src/'),ref);assert.ok(fs.existsSync(new URL('../'+ref.split('?')[0],import.meta.url)))}
 assert.match(html,/viewport-fit=cover/);
});
test('H5 CSS image URLs resolve relative to CSS and stay in the package',()=>{
 for(const f of ['src/style.css','src/tree.css'])for(const [,ref] of text(f).matchAll(/url\(['"]?([^'"\)]+)/g)){assert.ok(ref.startsWith('../assets/'),ref);assert.ok(fs.existsSync(path.resolve('public',path.dirname(f),ref)),ref)}
});
test('H5 illustrated atlas uses module-relative URL without depending on origin root',()=>{
 assert.match(text('src/tree-art.js'),/new URL\('\.\.\/assets\/tree\/'\+file\+'\.webp',import\.meta\.url\)/);
 assert.equal(new URL('../assets/tree/buildings.webp','https://host.example/packages/version/game/src/tree-art.js').pathname,'/packages/version/game/assets/tree/buildings.webp');
});
