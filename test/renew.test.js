// An open app moves to a new version by itself, but never while something is being measured.
import test from 'node:test';
import assert from 'node:assert/strict';
import { keepNew } from '../src/renew.js';

function phone({ controller = null, idle = true, update = async () => {} } = {}) {
  const sw = new EventTarget(), page = new EventTarget(), p = { sw, page, idle, reloads: 0, checks: 0 };
  Object.assign(sw, { controller, register: async (file) => { p.file = file; return { update: () => { p.checks++; return update(); } }; } });
  page.hidden = false;
  p.arrive = (name) => { sw.controller = name; sw.dispatchEvent(new Event('controllerchange')); };
  p.look = async (hidden) => { page.hidden = hidden; page.dispatchEvent(new Event('visibilitychange')); await new Promise(setImmediate); };
  p.changed = keepNew({ sw, page, idle: (back) => p.idle === true || (p.idle === 'back' && back), reload: () => { p.reloads++; } });
  return p;
}

test('NFR-004: a new version is shown at once when nothing is being measured', () => {
  const p = phone({ controller: 'old' });
  assert.equal(p.file, 'sw.js'); p.arrive('new'); assert.equal(p.reloads, 1);
});
test('NFR-004: the very first visit is not loaded twice, but the next version is noticed', () => {
  const p = phone();
  p.arrive('first'); assert.equal(p.reloads, 0);
  p.arrive('second'); assert.equal(p.reloads, 1);
});
test('NFR-004: a measurement is never thrown away for a new version; it waits until the app is free', () => {
  const p = phone({ controller: 'old', idle: false });
  p.arrive('new'); p.changed(); assert.equal(p.reloads, 0);
  p.idle = true; p.changed(); assert.equal(p.reloads, 1);
  p.changed(); assert.equal(p.reloads, 1); // once is enough
});
test('NFR-004: on the camera a new version waits until the person has been away and comes back', async () => {
  const p = phone({ controller: 'old', idle: 'back' });
  p.arrive('new'); p.changed(); assert.equal(p.reloads, 0);
  await p.look(true); assert.equal(p.reloads, 0); await p.look(false); assert.equal(p.reloads, 1);
});
test('NFR-004: without a new version nothing is loaded again', async () => {
  const p = phone({ controller: 'old' });
  p.changed(); await p.look(true); await p.look(false); assert.equal(p.reloads, 0);
});
test('NFR-004: an app that stayed open asks for a new version when the person comes back to it', async () => {
  const p = phone({ controller: 'old' });
  await p.look(true); assert.equal(p.checks, 0);
  await p.look(false); assert.equal(p.checks, 1);
  await p.look(false); assert.equal(p.checks, 2);
});
test('NFR-004: no connection, and a browser without this feature, do no harm', async () => {
  const p = phone({ controller: 'old', update: async () => { throw new TypeError('no connection'); } });
  await p.look(true); await p.look(false); assert.equal(p.checks, 1); assert.equal(p.reloads, 0);
  const page = new EventTarget(), changed = keepNew({ sw: undefined, page, idle: () => true, reload: () => assert.fail('loaded again') });
  changed(); page.dispatchEvent(new Event('visibilitychange'));
});
