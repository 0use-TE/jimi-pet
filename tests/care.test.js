// node --test tests/care.test.js  使用独立内存存档和可推进的本地时钟。
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { runInNewContext } = require('node:vm');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const script = readFileSync(join(__dirname, '../pet/care.js'), 'utf8');
function fixture(seed) {
  let t = new Date(2026, 11, 25, 12).getTime();
  let saved = seed ? JSON.stringify({ full: 60, mood: 70, t, ...seed }) : null;
  const ctx = {
    window: {}, addEventListener() {}, setInterval() {},
    localStorage: {
      getItem(k) { assert.equal(k, 'jimi-care'); return saved; },
      setItem(k, value) { assert.equal(k, 'jimi-care'); saved = value; },
    },
  };
  runInNewContext(script, ctx);
  return {
    load: () => ctx.window.createCare(() => {}, () => t),
    read: () => JSON.parse(saved),
    advance(ms) { t += ms; },
  };
}

test('首次摸头和完整陪玩发鱼，普通的扑跳不发鱼', () => {
  const f = fixture(), c = f.load();
  assert.equal(c.now.fish, 5);
  c.on('pat'); c.on('pat'); c.on('play');
  assert.equal(c.now.fish, 6);
  c.on('teased');
  assert.equal(c.now.fish, 8);
  assert.equal(c.get('ball', 8), true);
  assert.equal(c.now.fish, 0);
  c.on('teased'); c.on('teased');
  assert.equal(c.now.fish, 2);
  const reopened = f.load();
  reopened.on('pat'); reopened.on('teased');
  assert.equal(reopened.now.fish, 2);
  assert.equal(reopened.now.own.ball, 1);
});

test('跨日重置捞鱼、摸头和陪玩次数，保留原来的连签与历史余额', () => {
  const f = fixture(), c = f.load();
  assert.deepEqual([c.netFish(), c.netFish(), c.netFish(), c.netFish()], [2, 2, 2, 0]);
  c.on('pat'); c.on('teased'); c.on('teased');
  assert.equal(c.now.fish, 16);
  const reopened = f.load();
  assert.equal(reopened.netFish(), 0);
  f.advance(24*3600000);
  assert.equal(reopened.remaining().pond, 3);
  reopened.on('pat');
  assert.equal(reopened.remaining().tease, 2);
  assert.equal(reopened.netFish(), 2);
  assert.equal(reopened.gift().n, 6);
  assert.equal(reopened.gift(), null);
  assert.equal(f.read().fish, 25);
  assert.deepEqual(f.read().bonus, {pat: 1, tease: 0, pond: 1});
});

test('抓老鼠保底、单局和每日上限', () => {
  const f = fixture(), c = f.load();
  assert.deepEqual([0,1,2,4,8,10,8].map(n => c.prize(n).fish), [0,1,1,1,2,1,0]);
  assert.equal(f.load().prize(5).fish, 0);
  f.advance(24*3600000);
  assert.equal(c.prize(30).fish, 3);
  assert.equal(c.remaining().hunt, 3);
});

test('旧档兼容，拒绝透支和重复下单，刷新只退未吃的一份', () => {
  const f = fixture({fish: 17, fur: 2, own: {bed: 1}, keep: ['stone'], bond: 55});
  let c = f.load();
  assert.equal(c.order(18), false);
  assert.equal(c.order(-1), false);
  assert.equal(c.order(3), true);
  assert.equal(c.order(3), false);
  assert.equal(c.now.fish, 14);
  c = f.load();
  assert.equal(c.now.fish, 17);
  assert.equal(c.order(3), true);
  c.on('eat', { gain: {full: 60, mood: 12, bond: 4} });
  c = f.load();
  assert.equal(c.now.fish, 14);
  assert.equal(c.now.full, 100);
  assert.equal(c.now.mood, 82);
  assert.equal(c.now.bond, 59);
  assert.equal(c.now.own.bed, 1);
  assert.deepEqual(f.read().keep, ['stone']);
  assert.equal(c.swap(), true);
  assert.equal(c.now.fish, 15);
});

test('毛团、兑换和空钱包保底继续生效', () => {
  const f = fixture({fish: 0, bond: 18}), c = f.load();
  assert.equal(c.gift(), null);
  f.advance(600000);
  assert.equal(c.gift().why, 'found');
  for (let i=0; i<32; i++) { f.advance(1500); c.on('pat'); }
  assert.equal(c.now.fish, 2);
  assert.equal(c.now.fur, 6);
  assert.equal(c.remaining().fur, 0);
  for (let i=0; i<3; i++) assert.equal(c.swap(), true);
  assert.equal(c.swap(), false);
  assert.equal(c.now.fish, 5);
});
