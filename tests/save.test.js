const { test } = require('node:test');
const assert = require('node:assert/strict');
const { runInNewContext } = require('node:vm');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

function setup() {
  const db = new Map([['jimi-note', '个人便签'], ['foreign', '其他数据']]);
  const localStorage = {
    getItem(k) { return db.get(k) ?? null; },
    setItem(k, v) { db.set(k, String(v)); },
    removeItem(k) { db.delete(k); },
  };
  const ctx = { localStorage, window: {}, addEventListener() {}, setInterval() {} };
  for (const name of ['things', 'care', 'save']) {
    runInNewContext(readFileSync(join(__dirname, '../pet/' + name + '.js'), 'utf8'), ctx);
  }
  const care = () => ctx.window.createCare(() => {});
  return {db, localStorage, care, save:ctx.window.JimiSave};
}

test('养成、家具、位置和专注跨端保持，便签和站点数据留在原处', () => {
  const from = setup(), to = setup();
  const c = from.care();
  c.on('pat'); c.netFish(); c.get('ball', 8);
  from.db.set('jimi-home', JSON.stringify({sound:true, on:{ball:true}, at:{ball:.36}}));
  from.db.set('jimi-spot', JSON.stringify({x:.23, up:92}));
  from.db.set('jimi-focus', '1800000000000');
  const raw = from.save.dump();
  assert.doesNotMatch(raw, /个人便签|其他数据|jimi-note|foreign/);
  const data = to.save.parse(raw);
  data.care.unexpected = true;
  data.care.keep = ['leaf','leaf','unknown'];
  data.home.extra = 'unknown';
  to.save.restore(data);
  const loaded = to.care();
  assert.equal(loaded.now.fish, 0);
  assert.equal(loaded.remaining().pat, 0);
  assert.equal(loaded.remaining().pond, 2);
  const copy = JSON.parse(to.save.dump());
  assert.deepEqual(copy.care.keep, ['leaf']);
  assert.equal(copy.care.unexpected, undefined);
  assert.deepEqual(copy.home, {sound:true, on:{ball:true}, at:{ball:.36}});
  assert.deepEqual(copy.spot, {x:.23, up:92});
  assert.equal(copy.focus, 1800000000000);
  assert.equal(to.db.get('jimi-note'), '个人便签');
});

test('未吃到的食物跨端只退款一次', () => {
  const source = setup(), dest = setup();
  source.care().order(3);
  dest.save.restore(dest.save.parse(source.save.dump()));
  assert.equal(dest.care().now.fish,5);
  assert.equal(dest.care().now.fish,5);
});

test('拒绝损坏、超长、版本过新和越界的存档', () => {
  const {db, care, save} = setup();
  care();
  const before = new Map(db), original = JSON.parse(save.dump());
  for (const text of ['a'.repeat(65537), '{}', '{oops',
      JSON.stringify({...original,version:2}),
      JSON.stringify({...original,spot:{x:2,up:10}}),
      JSON.stringify({...original,care:{...original.care,fish:-7}}),
      JSON.stringify({...original,care:{...original.care,bond:'0'}})]) {
    assert.throws(() => save.restore(save.parse(text)));
    assert.deepEqual(db, before);
  }
});

test('写入途中失败时恢复旧存档', () => {
  const {db, localStorage, care, save} = setup();
  care();
  const before = new Map(db), data = save.parse(save.dump());
  data.care.fish = 123;
  let writes = 0;
  const set = localStorage.setItem;
  localStorage.setItem = (k,v) => {
    if (++writes === 3) throw new Error('quota');
    set(k,v);
  };
  assert.throws(() => save.restore(data), /quota/);
  assert.deepEqual(db, before);
});
