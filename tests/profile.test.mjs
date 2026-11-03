import test from 'node:test';import assert from 'node:assert/strict';import {fresh} from '../src/game.js';import {normalizeProfile} from '../src/profile.js';
test('legacy imports restore default loadout and safe upgrade slots',()=>{let old=fresh();delete old.branch;delete old.loadout;let p=normalizeProfile(old);assert.deepEqual(p.loadout,[0,1,2]);assert.equal(p.upgrades.length,5);assert.equal(p.branch,'none');assert.equal(old.loadout,undefined)});
test('loadout normalization removes duplicates and locked units',()=>{let p=fresh();p.loadout=[4,0,0,-1];let n=normalizeProfile(p);assert.deepEqual(n.loadout,[0])});

test('empty invalid loadout returns default',()=>{let p=fresh();p.loadout=[4,-1];assert.deepEqual(normalizeProfile(p).loadout,[0,1,2])});
