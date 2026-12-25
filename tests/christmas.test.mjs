import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { loginPage } from '../deploy/auth-pages.mjs';
import { christmasBanner } from '../lib/christmas.mjs';

function runtime({ stored = {}, reduced = false, blocked = false } = {}) {
  const storage = new Map(Object.entries(stored)), events = {}, root = { dataset: {} };
  class Element {
    constructor(kind) { this.kind = kind; this.attributes = {}; }
    closest() { return this; }
    hasAttribute(name) { return name === 'data-holiday-' + this.kind; }
    setAttribute(name, value) { this.attributes[name] = value; }
  }
  const theme = new Element('theme'), motion = new Element('motion');
  const media = { matches: reduced, addEventListener: (name, callback) => { events.media = callback; } };
  const document = { documentElement: root, hidden: false, querySelectorAll: selector => selector.includes('theme') ? [theme] : [motion], addEventListener: (name, callback) => { events[name] = callback; } };
  const window = { matchMedia: () => media, addEventListener: (name, callback) => { events[name] = callback; } };
  const localStorage = { getItem: key => { if (blocked) throw new Error('denied'); return storage.get(key) ?? null; }, setItem: (key, value) => { if (blocked) throw new Error('denied'); storage.set(key, value); } };
  runInNewContext(readFileSync(new URL('../public/christmas.js', import.meta.url), 'utf8'), { document, window, localStorage, Element });
  return { root, theme, motion, media, document, storage, events, click: target => events.click({ target }) };
}
test('Christmas switches persist locally, respond to other tabs, and never change backend preferences', () => {
  const r = runtime(); assert.equal(r.root.dataset.christmas, 'on');
  r.click(r.motion); assert.equal(r.root.dataset.christmasMotion, 'off');
  r.click(r.theme); assert.equal(r.root.dataset.christmas, 'off'); assert.equal(r.motion.hidden, true);
  const restored = runtime({ stored: Object.fromEntries(r.storage) }); assert.equal(restored.root.dataset.christmas, 'off');
  r.storage.set('sma-center:christmas:enabled', 'on'); r.events.storage({ key: 'sma-center:christmas:enabled' }); assert.equal(r.root.dataset.christmas, 'on');
  assert.deepEqual([...r.storage.keys()].sort(), ['sma-center:christmas:enabled', 'sma-center:christmas:motion']);
});
test('reduced motion takes priority, hidden tabs pause decoration and blocked storage is harmless', () => {
  const r = runtime({ reduced: true, blocked: true });
  assert.equal(r.root.dataset.christmasMotion, 'off'); assert.equal(r.motion.disabled, true);
  r.media.matches = false; r.events.media(); assert.equal(r.root.dataset.christmasMotion, 'on');
  r.document.hidden = true; r.events.visibilitychange(); assert.equal(r.root.dataset.christmasPaused, 'true');
  assert.doesNotThrow(() => r.click(r.theme)); assert.equal(r.root.dataset.christmas, 'off');
});
test('native Christmas login retains escaped form errors and exact SSO continuation', () => {
  const next = '/oidc/authorize?client_id=test&state=fixture';
  const html = loginPage('<invalid>', next);
  assert(html.includes('&lt;invalid&gt;')); assert(!html.includes('<invalid>'));
  assert(html.includes('action="/login?next=' + encodeURIComponent(next) + '"'));
  assert(html.includes('name="code"')); assert(html.includes('/christmas.js')); assert(html.includes('/christmas.css'));
  assert(html.includes('data-holiday-theme')); assert(html.includes('aria-hidden="true"'));
  assert(christmasBanner().includes('圣诞节快乐'));
});
