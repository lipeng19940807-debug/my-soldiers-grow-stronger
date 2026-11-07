import {normalizeExpeditionProfile} from './expedition.js';
import {normalizeTree} from './tree-progression.js';
import {unitAvailable} from './game.js';
// Upgrade old schema-1 records without changing their historical progression.
export function normalizeProfile(profile){
 const p=normalizeTree(profile);p.branch??='none';p.upgrades=Array.isArray(p.upgrades)?[...p.upgrades]:[0,0,0];while(p.upgrades.length<5)p.upgrades.push(0);
 const saved=Array.isArray(p.loadout)?p.loadout:[];p.loadout=[...new Set(saved.filter(i=>Number.isInteger(i)&&unitAvailable(p,i)))].slice(0,3);
 if(!p.loadout.length)p.loadout=[0,1,2];
 return normalizeExpeditionProfile(p);
}
