import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LEVELS, createState, dispatchBus, undo, restart, getHint, solveLevel,
  validateLevel, serializeState, deserializeState, sanitizeProgress,
  accessibleBusIds, starsFor, coinsFor, levelParams,
} from '../assets/scripts/core/GameCore.ts';

test('50 关全部生成且通过结构+求解器验证', () => {
  assert.equal(LEVELS.length, 50);
  for (const level of LEVELS) assert.deepEqual(validateLevel(level), [], `level ${level.id}`);
});

test('难度递进：车辆数与颜色数随关卡增加，停车位收紧', () => {
  assert.ok(levelParams(50).buses > levelParams(1).buses);
  assert.ok(levelParams(50).colors > levelParams(1).colors);
  assert.ok(levelParams(50).parking <= levelParams(1).parking);
  assert.equal(LEVELS[49].buses.length, 16);
});

test('每关按求解器路径调度都能通关（提示即最优解第一步）', () => {
  for (const level of LEVELS) {
    const path = solveLevel(level);
    assert.ok(path, `level ${level.id} solvable`);
    const s = createState(level);
    for (const id of path) assert.equal(dispatchBus(s, id).ok, true, `level ${level.id} dispatch ${id}`);
    assert.equal(s.status, 'won', `level ${level.id} won`);
    assert.equal(s.queue.length, 0);
    assert.equal(s.boarded, level.passengers.length);
  }
});

test('跟随提示逐步操作 50 关全部通关', () => {
  for (const level of LEVELS) {
    const s = createState(level);
    let guard = 0;
    while (s.status === 'playing' && guard++ < 100) {
      const hint = getHint(s);
      assert.ok(hint, `level ${level.id} hint exists`);
      dispatchBus(s, hint);
    }
    assert.equal(s.status, 'won', `level ${level.id}`);
  }
});

test('只有车道最前面的车可调度，被挡住的车点击无效且不改状态', () => {
  const level = LEVELS[9];
  const s = createState(level);
  const blocked = s.laneQueues.find((q) => q.length > 1)?.[1];
  assert.ok(blocked);
  const before = JSON.stringify(serializeState(s));
  const r = dispatchBus(s, blocked);
  assert.equal(r.ok, false);
  assert.equal(JSON.stringify(serializeState(s)), before);
});

test('停车位满时不能再调度', () => {
  const level = { ...LEVELS[0], maxParking: 1 };
  const s = createState(level);
  const first = accessibleBusIds(s)[0];
  assert.equal(dispatchBus(s, first).ok, true);
  if (s.status === 'playing' && s.parked.length >= 1) {
    const next = accessibleBusIds(s)[0];
    if (next) assert.equal(dispatchBus(s, next).ok, false);
  }
});

test('错误调度会真实失败：存在堵死停车位的走法（后段关卡）', () => {
  // 在第 30 关穷举搜索一条失败路径，证明失败机制存在
  const level = LEVELS[29];
  let found = false;
  const seen = new Set();
  const dfs = (s, depth) => {
    if (found || depth > 20) return;
    if (s.status === 'failed') { found = true; return; }
    if (s.status !== 'playing') return;
    const key = `${s.queue.length}|${s.laneQueues.map((q) => q.length)}|${s.parked.map((x) => `${x.color}:${x.remaining}`).sort()}`;
    if (seen.has(key)) return;
    seen.add(key);
    for (const id of accessibleBusIds(s)) {
      const copy = deserializeState(level, serializeState(s));
      dispatchBus(copy, id);
      dfs(copy, depth + 1);
    }
  };
  dfs(createState(level), 0);
  assert.equal(found, true);
});

test('失败状态下不能继续调度，也不能靠错误操作通关', () => {
  const level = LEVELS[29];
  // 贪心乱点：优先点与队首不同色的车，尽量堵死
  const s = createState(level);
  let guard = 0;
  while (s.status === 'playing' && guard++ < 50) {
    const head = s.queue[0];
    const options = accessibleBusIds(s);
    const wrong = options.find((id) => level.buses.find((b) => b.id === id).color !== head);
    dispatchBus(s, wrong ?? options[0]);
  }
  assert.notEqual(s.queue.length, 0, '乱点不应清空队列');
  if (s.status === 'failed') {
    const r = dispatchBus(s, accessibleBusIds(s)[0] ?? 'none');
    assert.equal(r.ok, false);
  }
});

test('撤销完全恢复调度前状态', () => {
  const level = LEVELS[14];
  const s = createState(level);
  const before = JSON.stringify(serializeState(s));
  dispatchBus(s, accessibleBusIds(s)[0]);
  assert.notEqual(JSON.stringify(serializeState(s)), before);
  assert.equal(undo(s), true);
  const after = serializeState(s);
  assert.equal(JSON.stringify({ ...after, undos: 0 }), before);
  assert.equal(undo(s), false);
});

test('重玩恢复本关初始状态', () => {
  const level = LEVELS[19];
  const s = createState(level);
  dispatchBus(s, getHint(s));
  dispatchBus(s, getHint(s));
  const fresh = restart(s);
  assert.equal(fresh.queue.length, level.passengers.length);
  assert.equal(fresh.parked.length, 0);
  assert.equal(fresh.moves, 0);
  assert.equal(fresh.status, 'playing');
});

test('存档序列化/恢复局内状态一致', () => {
  const level = LEVELS[24];
  const s = createState(level);
  dispatchBus(s, getHint(s));
  dispatchBus(s, getHint(s));
  const restored = deserializeState(level, serializeState(s));
  assert.ok(restored);
  assert.deepEqual(serializeState(restored), serializeState(s));
});

test('损坏存档（NaN/越界/不一致）返回 null 不崩溃', () => {
  const level = LEVELS[0];
  assert.equal(deserializeState(level, null), null);
  assert.equal(deserializeState(level, { levelId: NaN }), null);
  assert.equal(deserializeState(level, { ...serializeState(createState(level)), boarded: NaN }), null);
  assert.equal(deserializeState(level, { ...serializeState(createState(level)), queue: [99] }), null);
  assert.equal(deserializeState(level, 'garbage'), null);
  assert.deepEqual(sanitizeProgress({ unlocked: NaN, coins: -5, stars: { 1: 9, x: 2 } }),
    { unlocked: 1, coins: 0, stars: { 1: 3 }, tutorialSeen: false });
});

test('第 50 关可通关且为最终关（通关后队列清空）', () => {
  const level = LEVELS[49];
  const s = createState(level);
  for (const id of solveLevel(level)) dispatchBus(s, id);
  assert.equal(s.status, 'won');
  assert.equal(level.id, 50);
});

test('星级与金币结算：无撤销无提示三星', () => {
  const level = LEVELS[0];
  const s = createState(level);
  for (const id of solveLevel(level)) dispatchBus(s, id);
  assert.equal(starsFor(s), 3);
  assert.ok(coinsFor(s) > 0);
  s.undos = 5;
  assert.equal(starsFor(s), 1);
});

test('每关乘客总数 = 车辆总容量（人数容量一致）', () => {
  for (const level of LEVELS) {
    assert.equal(level.passengers.length, level.buses.reduce((a, b) => a + b.capacity, 0), `level ${level.id}`);
  }
});
