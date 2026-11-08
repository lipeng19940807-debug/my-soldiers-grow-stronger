import test from 'node:test';
import assert from 'node:assert/strict';
import {patrolPose,drawPatrol} from '../src/map-patrol-art.js';
test('patrol heading and mode follow actual motion and remain stable on pause',()=>{
 let p=patrolPose(null,{x:0,y:0},0);assert.equal(p.mode,'patrol');
 p=patrolPose(p,{x:2.8,y:0},.1);assert.equal(p.moving,true);assert.equal(p.mode,'patrol');assert.equal(p.heading,Math.PI/2);
 p=patrolPose(p,{x:10.8,y:0},.2);assert.equal(p.mode,'chase');
 const paused=patrolPose(p,{x:10.8,y:0},.3);assert.equal(paused.moving,false);assert.equal(paused.heading,p.heading);assert.equal(paused.mode,'chase');
 assert.equal(patrolPose(paused,{x:0,y:0,mode:'return'},.4).mode,'return');
 assert.equal(patrolPose(p,{x:1000,y:0},.21).moving,false);
});
test('render uses image and explicit enemy label without changing entity',()=>{
 globalThis.Image=class{complete=true;naturalWidth=256};
 const calls=[];const c=new Proxy({measureText:s=>({width:s.length*7})},{get:(t,k)=>k in t?t[k]:(...a)=>calls.push([k,...a])});
 const e={id:'p1',x:20,y:30,mode:'chase'},before=JSON.stringify(e);drawPatrol(c,e,1,'north');
 assert.equal(JSON.stringify(e),before);assert.equal(calls.filter(x=>x[0]==='drawImage').length,1);assert.ok(calls.some(x=>x[0]==='fillText'&&x[1]==='敌军 · 追击'));
});
