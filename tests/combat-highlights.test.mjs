import test from 'node:test';
import assert from 'node:assert/strict';
import { FieldBattle, HIGHLIGHT_CAP, AUDIO_QUEUE_CAP, CHARGE_BURST_MULTIPLIER } from '../src/field-battle.js';
import { decideTactics } from '../src/field-tactics.js';
import { damageLabel, drawDamageNumbers } from '../src/field-damage.js';
import { drawField } from '../src/expedition-battle-art.js';
import { createFieldCamera } from '../src/field-camera.js';
import { createExpeditionSound, COMBAT_SOUND_CUES, SOUND_CUES } from '../src/expedition-sound.js';

function fakeContext() {
  const calls = [];
  const ctx = new Proxy({
    globalAlpha: 1,
    lineWidth: 1,
    fillStyle: '',
    strokeStyle: '',
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    shadowColor: '',
    shadowOffsetY: 0,
    shadowBlur: 0,
    measureText: text => ({ width: String(text).length * 7 }),
  }, {
    get(target, prop) {
      if (prop in target) return target[prop];
      return (...args) => { calls.push([prop, ...args]); };
    },
    set(target, prop, value) {
      target[prop] = value;
      return true;
    },
  });
  return { ctx, calls };
}

test('completed formation charge grants 1.5x first-hit burst, critical number, and consumes cleanly', () => {
  const b = new FieldBattle({ player: [{ type: 0, count: 3 }], enemy: [{ type: 0, count: 1 }], seed: 17 });
  b.start();
  for (const u of b.units) {
    u.x = u.side ? 660 : 500;
    u.y = 450;
    u.clock = 100;
    if (u.side) u.hp = u.maxHp = 500;
  }
  b.updateTargets();
  decideTactics(b);
  const group = b.units.filter(u => !u.side);
  for (const u of group) Object.assign(u, u.tacticalGoal);
  b.time = 1.1;
  decideTactics(b);
  assert.ok(group.every(u => u.tactic === 'charge' && u.chargeBurst === true));
  assert.ok(b.highlights.some(h => h.kind === 'charge'));
  assert.ok(b.drainAudio().some(e => e.kind === 'charge'));

  const attacker = group[0], target = b.units.find(u => u.side);
  const hpBefore = target.hp;
  b.hit(attacker, target);
  const firstDealt = hpBefore - target.hp;
  assert.ok(Math.abs(firstDealt - attacker.atk * CHARGE_BURST_MULTIPLIER) < 1e-8);
  assert.equal(attacker.chargeBurst, false);
  assert.ok(b.highlights.some(h => h.kind === 'chargeStrike'));
  assert.equal(b.damageNumbers[0].critical, true);
  assert.equal(damageLabel(firstDealt, true).endsWith('!'), true);

  const hpAfterFirst = target.hp;
  b.hit(attacker, target);
  assert.ok(Math.abs((hpAfterFirst - target.hp) - attacker.atk) < 1e-8);
});

test('planted spear interrupts chargeBurst along with charge tactic', () => {
  const b = new FieldBattle({ player: [{ type: 0, count: 1 }], enemy: [{ type: 18, count: 1 }], seed: 7 });
  b.start();
  const [u, t] = b.units;
  Object.assign(u, { x: 620, y: 450, tactic: 'charge', chargeBurst: true });
  Object.assign(t, { x: 640, y: 450, walking: false });
  b.hit(u, t);
  assert.equal(u.tactic, 'advance');
  assert.equal(u.chargeBurst, false);
  assert.ok(u.stagger > 0);
});

test('cover absorption merges coverHit badges and cover destruction emits coverBreak, shake, and shatter audio', () => {
  const b = new FieldBattle({ player: [{ type: 1, count: 1 }], enemy: [{ type: 0, count: 1 }], seed: 9 });
  b.start();
  const [archer, target] = b.units;
  Object.assign(archer, { x: 620, y: 450, atk: 50 });
  Object.assign(target, { x: 470, y: 450, hp: 500, maxHp: 500, guard: 0 });
  b.covers = [{ id: 1, x: 520, y: 450, hp: 30, maxHp: 100, material: 'wood', owner: 1 }];

  b.hit(archer, target);
  assert.equal(b.highlights.filter(h => h.kind === 'coverHit').length, 1);
  assert.ok(b.drainAudio().some(e => e.kind === 'block'));

  b.hit(archer, target);
  assert.equal(b.highlights.filter(h => h.kind === 'coverHit').length, 1, 'repeated cover hits consolidate');
  assert.equal(b.covers[0].hp, 0);
  assert.ok(b.highlights.some(h => h.kind === 'coverBreak'));
  assert.ok(b.shake.time > 0);
  assert.ok(b.drainAudio().some(e => e.kind === 'shatter'));
});

test('squad wipe triggers squadWipe highlight, squadLoss indicator, and shake without mutating camera', () => {
  const b = new FieldBattle({ player: [{ type: 0, count: 4 }], enemy: [{ type: 0, count: 3 }], scenicField: true, seed: 11 });
  b.start();
  b.units.forEach(u => { u.squad = 0; });
  b.step(1 / 60);
  for (const enemy of b.units.filter(u => u.side === 1)) enemy.hp = 0;
  b.step(1 / 60);

  assert.ok(b.highlights.some(h => h.kind === 'squadWipe' && h.side === 1));
  assert.ok(b.highlights.some(h => h.kind === 'death'));
  assert.equal(b.squadLoss.get('1:0')?.delta, 3);
  assert.ok(b.shake.time > 0);
  assert.ok(b.drainAudio().some(e => e.kind === 'shatter'));

  const camera = createFieldCamera(b, 1.5);
  const camBefore = { ...camera };
  const { ctx } = fakeContext();
  const prevImage = globalThis.Image, prevDoc = globalThis.document;
  globalThis.Image = class { constructor() { this.complete = false; this.naturalWidth = 0; } };
  globalThis.document = { createElement: () => ({ width: 40, height: 48, getContext: () => fakeContext().ctx }) };
  try {
    const canvas = { clientWidth: 960, clientHeight: 540, width: 0, height: 0, getContext: () => ctx };
    drawField(canvas, b, camera, null);
    assert.deepEqual(camera, camBefore, 'screen shake must stay presentation-only');
  } finally {
    if (prevImage === undefined) delete globalThis.Image; else globalThis.Image = prevImage;
    if (prevDoc === undefined) delete globalThis.document; else globalThis.document = prevDoc;
  }
  drawDamageNumbers(ctx, [{ id: 1, x: 500, y: 450, side: 1, amount: 88, critical: true, life: 0.9, duration: 1.05 }], { ox: 0, oy: 0, scaleX: 1, scaleY: 1 }, { ox: 0, oy: 0, fieldWidth: 1600, fieldHeight: 900, scaleX: 0.6, scaleY: 0.6 }, 1.5);
});

test('highlights and audio queues remain bounded under dense 600v600 combat', () => {
  const b = new FieldBattle({
    player: [{ type: 0, count: 300 }, { type: 1, count: 300 }],
    enemy: [{ type: 0, count: 300 }, { type: 1, count: 300 }],
    playerCap: 600,
    enemyCap: 600,
    scenicField: true,
    seed: 19,
  });
  b.start();
  for (let i = 0; i < 60 && !b.result; i++) {
    b.step(1 / 60);
    assert.ok(b.highlights.length <= HIGHLIGHT_CAP);
    assert.ok(b.effects.length <= 75);
    assert.ok(b.audioQueue.length <= AUDIO_QUEUE_CAP);
  }
});

test('playCombat supports all six combat cues with cooldown throttling and preserves legacy SOUND_CUES', async () => {
  assert.deepEqual(SOUND_CUES, ['click', 'confirm', 'reward', 'error', 'battleStart', 'win', 'loss', 'heal', 'rally']);
  assert.deepEqual(COMBAT_SOUND_CUES, ['clash', 'volley', 'block', 'blast', 'charge', 'shatter']);

  let now = 0;
  class Param {
    setValueAtTime() {}
    linearRampToValueAtTime() {}
    exponentialRampToValueAtTime() {}
  }
  class Gain {
    constructor() { this.gain = new Param(); this.disconnected = false; }
    connect() {}
    disconnect() { this.disconnected = true; }
  }
  class Osc {
    constructor() { this.frequency = new Param(); this.onended = null; this.disconnected = false; }
    connect() {}
    disconnect() { this.disconnected = true; }
    start() {}
    stop() {}
    finish() { this.onended?.(); }
  }
  const oscs = [];
  const context = {
    state: 'suspended',
    currentTime: 2,
    destination: {},
    createGain: () => new Gain(),
    createOscillator: () => { const o = new Osc(); oscs.push(o); return o; },
    resume() { this.state = 'running'; return Promise.resolve(); },
    suspend() { this.state = 'suspended'; return Promise.resolve(); },
    close() { this.state = 'closed'; return Promise.resolve(); },
  };
  const sound = createExpeditionSound({
    document: { hidden: false, visibilityState: 'visible', addEventListener() {}, removeEventListener() {} },
    lifecycleTarget: { addEventListener() {}, removeEventListener() {} },
    storage: null,
    now: () => now,
    audioContextFactory: () => context,
  });

  assert.equal(sound.playCombat('clash'), false, 'silent before unlock');
  await sound.unlock({ type: 'pointerdown', isTrusted: true });

  for (const kind of COMBAT_SOUND_CUES) {
    assert.equal(sound.playCombat(kind, 0.9), true, kind);
    assert.equal(sound.playCombat(kind, 0.9), false, `${kind} throttled within cooldown`);
    for (const o of oscs) o.finish();
    now += 600;
  }
  assert.equal(sound.playCombat('unknown'), false);
  sound.dispose();
});
