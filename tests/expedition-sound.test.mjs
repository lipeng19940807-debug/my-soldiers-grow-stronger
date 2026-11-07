import test from 'node:test';
import assert from 'node:assert/strict';
import { createExpeditionSound, ExpeditionSound, SOUND_CUES, SOUND_LIMITS, SOUND_STORAGE_KEY } from '../src/expedition-sound.js';

const pointer = () => ({ type: 'pointerdown', isTrusted: true });
const flush = async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); };
class Target {
  constructor() { this.listeners = new Map(); this.hidden = false; this.visibilityState = 'visible'; }
  addEventListener(type, callback, options) {
    const entries = this.listeners.get(type) ?? [];
    entries.push({ callback, capture: options === true || options?.capture === true });
    this.listeners.set(type, entries);
  }
  removeEventListener(type, callback, options) {
    const capture = options === true || options?.capture === true;
    this.listeners.set(type, (this.listeners.get(type) ?? []).filter(entry => entry.callback !== callback || entry.capture !== capture));
  }
  emit(type, data = {}) { for (const { callback } of this.listeners.get(type) ?? []) callback({ type, ...data }); }
  get listenerCount() { return [...this.listeners.values()].reduce((sum, entries) => sum + entries.length, 0); }
}
class Param {
  constructor() { this.calls = []; }
  setValueAtTime(value, time) { this.calls.push(['set', value, time]); }
  linearRampToValueAtTime(value, time) { this.calls.push(['linear', value, time]); }
  exponentialRampToValueAtTime(value, time) { this.calls.push(['exponential', value, time]); }
}
class Gain {
  constructor() { this.gain = new Param(); this.connections = []; this.disconnected = false; }
  connect(target) { this.connections.push(target); }
  disconnect() { this.disconnected = true; this.connections = []; }
}
class Oscillator {
  constructor() { this.frequency = new Param(); this.connections = []; this.stops = []; this.onended = null; this.disconnected = false; }
  connect(target) { this.connections.push(target); }
  disconnect() { this.disconnected = true; this.connections = []; }
  start(time) { this.started = time; }
  stop(time) { this.stops.push(time); }
  finish() { this.onended?.(); }
}
class Context {
  constructor() { this.state = 'suspended'; this.currentTime = 5; this.destination = {}; this.gains = []; this.oscillators = []; this.resumes = 0; this.suspends = 0; this.closes = 0; }
  createGain() { const gain = new Gain(); this.gains.push(gain); return gain; }
  createOscillator() { const oscillator = new Oscillator(); this.oscillators.push(oscillator); return oscillator; }
  resume() { this.resumes++; this.state = 'running'; return Promise.resolve(); }
  suspend() { this.suspends++; this.state = 'suspended'; return Promise.resolve(); }
  close() { this.closes++; this.state = 'closed'; return Promise.resolve(); }
  finish() { for (const oscillator of this.oscillators) oscillator.finish(); }
}
function fixture(overrides = {}) {
  const document = new Target(), lifecycleTarget = new Target(), context = new Context();
  const values = new Map(), reads = [], writes = [];
  let now = 0, creations = 0;
  const storage = { getItem: key => { reads.push(key); return values.get(key); }, setItem: (key, value) => { writes.push([key, value]); values.set(key, value); } };
  const sound = createExpeditionSound({ document, lifecycleTarget, storage, now: () => now, audioContextFactory: () => { creations++; return context; }, ...overrides });
  return { sound, document, lifecycleTarget, context, values, reads, writes, advance: (ms = 1000) => { now += ms; }, get creations() { return creations; } };
}
function assertReleased(context, { master = false } = {}) {
  assert.ok(context.oscillators.every(node => node.disconnected && node.onended === null));
  assert.ok(context.gains.slice(master ? 0 : 1).every(node => node.disconnected));
}

test('construction and play are silent until the first genuine pointerdown', async () => {
  const f = fixture();
  assert.ok(f.sound instanceof ExpeditionSound);
  assert.equal(f.creations, 0);
  assert.equal(f.sound.play('click'), false);
  for (const event of [undefined, {}, { type: 'pointerdown', isTrusted: false }, { type: 'click', isTrusted: true }, { type: 'keydown', isTrusted: true }]) assert.equal(await f.sound.unlock(event), false);
  f.document.emit('pointerdown', { isTrusted: false });
  assert.equal(f.creations, 0);
  f.document.emit('pointerdown', { isTrusted: true });
  assert.equal(f.creations, 1);
  assert.equal(f.context.resumes, 1, 'resume occurs in the original event stack');
  await flush();
  assert.equal(f.sound.unlocked, true);
  assert.equal(f.sound.play('click'), true);
  f.sound.dispose();
});

test('all nine bounded cues use soft finite envelopes, no samples or repeating audio', async () => {
  assert.deepEqual(SOUND_CUES, ['click', 'confirm', 'reward', 'error', 'battleStart', 'win', 'loss', 'heal', 'rally']);
  const f = fixture();
  await f.sound.unlock(pointer());
  assert.deepEqual(f.context.gains[0].gain.calls, [['set', SOUND_LIMITS.volume, 5]]);
  assert.ok(SOUND_LIMITS.volume <= 0.2);
  for (const cue of SOUND_CUES) {
    const before = f.context.oscillators.length;
    assert.equal(f.sound.play(cue), true, cue);
    const voices = f.context.oscillators.slice(before);
    assert.ok(voices.length >= 1 && voices.length <= 4);
    for (const voice of voices) {
      assert.ok(['sine', 'triangle'].includes(voice.type));
      assert.ok(Number.isFinite(voice.started));
      assert.equal(voice.stops.length, 1);
      assert.ok(voice.stops[0] > voice.started && voice.stops[0] - voice.started < 0.5);
      const envelope = voice.connections[0].gain.calls;
      assert.equal(envelope[0][1], 0);
      assert.equal(envelope.at(-1)[1], 0);
      assert.ok(envelope.every(([, value, time]) => Number.isFinite(value) && Number.isFinite(time)));
    }
    f.context.finish();
    assertReleased(f.context);
    f.advance();
  }
  assert.equal(f.sound.play('unknown'), false);
  assert.equal(f.sound.play('toString'), false);
  f.sound.dispose();
});

test('muted settings never create audio; enabling requires a later real gesture', async () => {
  const writes = [];
  const f = fixture({ storage: { getItem: key => key === SOUND_STORAGE_KEY ? 'off' : null, setItem: (...args) => writes.push(args) } });
  assert.equal(f.sound.enabled, false);
  assert.equal(await f.sound.unlock(pointer()), false);
  assert.equal(f.sound.play('reward'), false);
  assert.equal(f.creations, 0);
  assert.equal(f.sound.setEnabled(true), true);
  assert.equal(f.sound.play('click'), false);
  assert.equal(await f.sound.unlock(pointer()), true);
  assert.equal(f.sound.play('reward'), true);
  assert.equal(f.sound.setEnabled(false), false);
  assert.equal(f.sound.unlocked, false);
  assert.equal(f.sound.play('reward'), false);
  assertReleased(f.context);
  assert.equal(f.context.suspends, 1);
  assert.deepEqual(writes, [[SOUND_STORAGE_KEY, 'on'], [SOUND_STORAGE_KEY, 'off']]);
  f.sound.dispose();
});

test('only the independent sound setting is accessed, not profile or game save keys', () => {
  const f = fixture();
  f.sound.setEnabled(false);
  f.sound.setEnabled(true);
  assert.deepEqual(f.reads, [SOUND_STORAGE_KEY]);
  assert.deepEqual(f.writes, [[SOUND_STORAGE_KEY, 'off'], [SOUND_STORAGE_KEY, 'on']]);
  f.sound.dispose();
});

test('blocked storage does not throw and mute continues to work in memory', async () => {
  const storage = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('quota'); } };
  const f = fixture({ storage });
  assert.equal(await f.sound.unlock(pointer()), true);
  assert.equal(f.sound.play('heal'), true);
  assert.doesNotThrow(() => f.sound.setEnabled(false));
  assert.equal(f.sound.enabled, false);
  assert.equal(f.sound.play('heal'), false);
  assertReleased(f.context);
  assert.doesNotThrow(() => f.sound.dispose());
});

test('missing browser APIs or unsupported contexts are safe and remain silent', async () => {
  for (const factory of [null, () => null, () => { throw new Error('unsupported'); }]) {
    const f = fixture({ audioContextFactory: factory, document: null, eventTarget: null, lifecycleTarget: null, storage: null });
    assert.equal(await f.sound.unlock(pointer()), false);
    assert.equal(await f.sound.unlock(pointer()), false);
    assert.equal(f.sound.play('click'), false);
    assert.doesNotThrow(() => f.sound.dispose());
  }
  const sound = createExpeditionSound({ document: null, eventTarget: null, lifecycleTarget: null, storage: null });
  assert.equal(await sound.unlock(pointer()), false, 'default factory is also safe in Node without WebAudio');
  sound.dispose();
});

test('context setup failure closes partially initialized audio and cannot leak nodes', async () => {
  const context = new Context();
  context.destination = null;
  context.createGain = function () { const gain = new Gain(); this.gains.push(gain); gain.connect = () => { throw new Error('connect failed'); }; return gain; };
  const f = fixture({ audioContextFactory: () => context });
  assert.equal(await f.sound.unlock(pointer()), false);
  assert.equal(context.closes, 1);
  assertReleased(context, { master: true });
  assert.equal(f.sound.play('click'), false);
  f.sound.dispose();
  assert.equal(context.closes, 1);
});

test('resume rejection is caught, queues no sound, and retries only on a new gesture', async () => {
  const context = new Context();
  context.resume = function () { this.resumes++; return Promise.reject(new Error('NotAllowedError')); };
  const f = fixture({ audioContextFactory: () => context });
  assert.equal(await f.sound.unlock(pointer()), false);
  assert.equal(f.sound.unlocked, false);
  assert.equal(f.sound.play('reward'), false);
  assert.equal(context.oscillators.length, 0);
  context.resume = Context.prototype.resume;
  assert.equal(await f.sound.unlock({ type: 'pointerdown', isTrusted: false }), false);
  assert.equal(context.resumes, 1);
  assert.equal(await f.sound.unlock(pointer()), true);
  assert.equal(context.resumes, 2);
  assert.equal(context.oscillators.length, 0, 'no old events replay after recovery');
  f.sound.dispose();
});

test('synchronous resume failure is also silent', async () => {
  const context = new Context();
  context.resume = () => { throw new Error('synchronous failure'); };
  const f = fixture({ audioContextFactory: () => context });
  assert.equal(await f.sound.unlock(pointer()), false);
  assert.equal(f.sound.play('error'), false);
  f.sound.dispose();
});

test('concurrent gestures share one resume without creating extra contexts', async () => {
  let resolve;
  const context = new Context();
  context.resume = function () { this.resumes++; return new Promise(done => { resolve = () => { this.state = 'running'; done(); }; }); };
  const f = fixture({ audioContextFactory: () => context });
  const first = f.sound.unlock(pointer()), second = f.sound.unlock(pointer());
  assert.equal(first, second);
  assert.equal(context.resumes, 1);
  assert.equal(f.sound.play('click'), false);
  resolve();
  assert.equal(await first, true);
  assert.equal(await second, true);
  f.sound.dispose();
});

test('same-cue and global cooldowns prevent rapid click and mixed-event bursts', async () => {
  const f = fixture();
  await f.sound.unlock(pointer());
  assert.equal(f.sound.play('click'), true);
  assert.equal(f.sound.play('click'), false);
  assert.equal(f.sound.play('confirm'), false);
  f.context.finish();
  f.advance(59);
  assert.equal(f.sound.play('confirm'), false);
  f.advance(1);
  assert.equal(f.sound.play('confirm'), true);
  f.context.finish();
  f.advance(60);
  assert.equal(f.sound.play('confirm'), false, 'cue-specific cooldown outlasts global cooldown');
  assert.equal(f.sound.play('click'), true);
  f.sound.dispose();
});

test('at most three concurrent cues are retained and ended cues release their slot', async () => {
  const f = fixture();
  await f.sound.unlock(pointer());
  assert.equal(f.sound.play('click'), true);
  f.advance(60);
  assert.equal(f.sound.play('confirm'), true);
  f.advance(60);
  assert.equal(f.sound.play('error'), true);
  f.advance(60);
  assert.equal(f.sound.play('rally'), false);
  assert.equal(f.context.oscillators.length, 5);
  f.context.oscillators[0].finish();
  assert.equal(f.sound.play('rally'), true);
  f.sound.dispose();
  assertReleased(f.context, { master: true });
});

test('eight-voice cap rejects whole cues rather than partially scheduling melodies', async () => {
  const f = fixture();
  await f.sound.unlock(pointer());
  assert.equal(f.sound.play('win'), true);
  f.advance(60);
  assert.equal(f.sound.play('loss'), true);
  f.advance(60);
  assert.equal(f.sound.play('heal'), false);
  assert.equal(f.context.oscillators.length, 7);
  assert.equal(f.sound.play('click'), true);
  assert.equal(f.context.oscillators.length, SOUND_LIMITS.maxVoices);
  f.sound.stop();
  assertReleased(f.context);
  assert.equal(f.sound.enabled, true);
  assert.equal(f.sound.unlocked, true);
  f.advance(1000);
  assert.equal(f.sound.play('win'), true);
  f.sound.dispose();
});

test('hidden pages stop all scheduled notes and wait for a new visible pointer gesture', async () => {
  const f = fixture();
  await f.sound.unlock(pointer());
  assert.equal(f.sound.play('win'), true);
  f.document.hidden = true;
  f.document.visibilityState = 'hidden';
  f.document.emit('visibilitychange');
  assertReleased(f.context);
  assert.ok(f.context.oscillators.every(voice => voice.stops.at(-1) === undefined), 'pending notes are stopped immediately');
  assert.equal(f.sound.unlocked, false);
  assert.equal(f.sound.enabled, true);
  assert.equal(await f.sound.unlock(pointer()), false);
  f.document.hidden = false;
  f.document.visibilityState = 'visible';
  f.document.emit('visibilitychange');
  f.advance(1000);
  assert.equal(f.sound.play('click'), false);
  assert.equal(await f.sound.unlock(pointer()), true);
  assert.equal(f.sound.play('click'), true);
  f.lifecycleTarget.emit('pagehide');
  assert.equal(f.sound.unlocked, false);
  assertReleased(f.context);
  f.sound.dispose();
});

test('a page hidden before unlock never constructs audio', async () => {
  const f = fixture();
  f.document.hidden = true;
  assert.equal(await f.sound.unlock(pointer()), false);
  assert.equal(f.creations, 0);
  f.sound.dispose();
});

test('hide or mute while resume is pending cannot unlock or replay delayed sounds', async () => {
  for (const action of ['hide', 'mute']) {
    let resolve;
    const context = new Context();
    context.resume = function () { return new Promise(done => { resolve = () => { this.state = 'running'; done(); }; }); };
    const f = fixture({ audioContextFactory: () => context });
    const pending = f.sound.unlock(pointer());
    if (action === 'hide') { f.document.hidden = true; f.document.emit('visibilitychange'); }
    else f.sound.setEnabled(false);
    resolve();
    assert.equal(await pending, false, action);
    assert.equal(f.sound.unlocked, false);
    assert.equal(context.state, 'suspended');
    assert.equal(context.oscillators.length, 0);
    f.sound.dispose();
  }
});

test('suspend and close rejections cannot throw or leave playable voices', async () => {
  const f = fixture();
  await f.sound.unlock(pointer());
  f.sound.play('reward');
  f.context.suspend = () => Promise.reject(new Error('suspend denied'));
  f.context.close = () => Promise.reject(new Error('close denied'));
  assert.doesNotThrow(() => f.sound.setEnabled(false));
  assert.equal(f.sound.play('click'), false);
  assert.doesNotThrow(() => f.sound.dispose());
  await flush();
  assertReleased(f.context, { master: true });
});

test('partial voice construction and scheduling failures release every allocated node', async () => {
  for (const failure of ['gain', 'start']) {
    const f = fixture();
    await f.sound.unlock(pointer());
    if (failure === 'gain') {
      const createGain = f.context.createGain.bind(f.context);
      f.context.createGain = () => {
        if (f.context.oscillators.length === 2) throw new Error('gain failed');
        return createGain();
      };
    } else {
      const createOscillator = f.context.createOscillator.bind(f.context);
      f.context.createOscillator = () => {
        const node = createOscillator();
        if (f.context.oscillators.length === 2) node.start = () => { throw new Error('start failed'); };
        return node;
      };
    }
    assert.equal(f.sound.play('reward'), false, failure);
    assertReleased(f.context);
    assert.equal(f.sound.play('click'), true, 'failure does not consume throttle or cue slots');
    f.sound.dispose();
    assertReleased(f.context, { master: true });
  }
});

test('dispose is idempotent, unregisters listeners and permanently silences the instance', async () => {
  const f = fixture();
  assert.equal(f.document.listenerCount, 2);
  assert.equal(f.lifecycleTarget.listenerCount, 1);
  await f.sound.unlock(pointer());
  f.sound.play('win');
  f.sound.dispose();
  f.sound.dispose();
  assert.equal(f.document.listenerCount, 0);
  assert.equal(f.lifecycleTarget.listenerCount, 0);
  assert.equal(f.context.closes, 1);
  assertReleased(f.context, { master: true });
  assert.equal(f.sound.unlocked, false);
  assert.equal(await f.sound.unlock(pointer()), false);
  assert.equal(f.sound.play('reward'), false);
  f.document.emit('pointerdown', { isTrusted: true });
  f.sound.setEnabled(false);
  assert.equal(f.context.resumes, 1);
  assert.deepEqual(f.writes, [], 'disposed instances do not write settings');
});

test('dispose during pending resume cannot resurrect a context or allocate sound nodes', async () => {
  let resolve;
  const context = new Context();
  context.resume = () => new Promise(done => { resolve = done; });
  const f = fixture({ audioContextFactory: () => context });
  const pending = f.sound.unlock(pointer());
  f.sound.dispose();
  resolve();
  assert.equal(await pending, false);
  assert.equal(context.closes, 1);
  assert.equal(context.oscillators.length, 0);
  assertReleased(context, { master: true });
  assert.equal(f.sound.play('click'), false);
});

test('external audio suspension never creates sound until a fresh gesture resumes it', async () => {
  const f = fixture();
  await f.sound.unlock(pointer());
  f.context.state = 'suspended';
  assert.equal(f.sound.unlocked, false);
  assert.equal(f.sound.play('click'), false);
  assert.equal(await f.sound.unlock(pointer()), true);
  assert.equal(f.sound.play('click'), true);
  f.sound.dispose();
});
