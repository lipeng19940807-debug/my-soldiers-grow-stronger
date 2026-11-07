import test from 'node:test';
import assert from 'node:assert/strict';
import {spiritHealingAmount} from '../src/field-healing.js';
test('spirit medic concentration diminishes within a fixed two second window',()=>{
 const target={};assert.equal(spiritHealingAmount(target,10,100),100);
 assert.equal(spiritHealingAmount(target,10,100),50);
 assert.ok(Math.abs(spiritHealingAmount(target,10.5,100)-100/3)<1e-10);
 assert.equal(spiritHealingAmount(target,11,100),25);
 for(let i=0;i<25;i++)assert.equal(spiritHealingAmount(target,11.9,100),25);
 assert.equal(target.medicWindowUntil,12);
 assert.equal(spiritHealingAmount(target,12,100),100);
 assert.equal(target.medicWindowUntil,14);assert.equal(target.medicHealCount,1);
});
test('healing windows are per target and preserve the nominal amount for a new target',()=>{
 const a={},b={};assert.equal(spiritHealingAmount(a,0,42),42);assert.equal(spiritHealingAmount(a,0,42),21);
 assert.equal(spiritHealingAmount(b,0,84),84);assert.equal(spiritHealingAmount(a,2.0001,42),42);
});

test('zero healing does not consume a window or concentration count',()=>{const target={};assert.equal(spiritHealingAmount(target,0,0),0);assert.deepEqual(target,{});});
