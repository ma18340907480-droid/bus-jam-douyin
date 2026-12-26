#!/usr/bin/env node
// 50 关程序化验证：结构校验 + 求解器可解 + 解路径实跑通关 + 失败路径存在性抽查
// 用法: node tools/verify-levels.mjs [--json]
import {
  LEVELS, createState, dispatchBus, solveLevel, validateLevel,
  serializeState, deserializeState, accessibleBusIds,
} from '../assets/scripts/core/GameCore.ts';

const asJson = process.argv.includes('--json');
const rows = [];
let allOk = true;
for (const level of LEVELS) {
  const errors = validateLevel(level);
  const path = solveLevel(level);
  let replayWon = false;
  if (path) {
    const s = createState(level);
    for (const id of path) dispatchBus(s, id);
    replayWon = s.status === 'won' && s.queue.length === 0;
  }
  // 失败路径存在性（证明错误调度会堵死；前几关宽容允许无失败路径）
  let failPossible = false;
  const seen = new Set();
  const dfs = (s, depth) => {
    if (failPossible || depth > 20) return;
    if (s.status === 'failed') { failPossible = true; return; }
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
  const ok = errors.length === 0 && !!path && replayWon;
  if (!ok) allOk = false;
  rows.push({
    level: level.id, buses: level.buses.length, passengers: level.passengers.length,
    colors: level.colorCount, lanes: level.lanes, parking: level.maxParking,
    maxActive: level.maxActive, solutionMoves: path ? path.length : null,
    solvable: !!path, replayWon, failPossible, errors,
  });
}
if (asJson) {
  console.log(JSON.stringify({ ok: allOk, levels: rows }, null, 2));
} else {
  console.log('关卡 车辆 乘客 颜色 车道 车位 活跃 解步 可解 实跑 堵死可能');
  for (const r of rows) {
    console.log(
      String(r.level).padStart(4), String(r.buses).padStart(4), String(r.passengers).padStart(4),
      String(r.colors).padStart(4), String(r.lanes).padStart(4), String(r.parking).padStart(4),
      String(r.maxActive).padStart(4), String(r.solutionMoves).padStart(4),
      r.solvable ? '  是' : '  否', r.replayWon ? ' 通关' : ' 失败', r.failPossible ? '    是' : '    否',
      r.errors.length ? ` errors=${r.errors.join(';')}` : '',
    );
  }
  const failCount = rows.filter((r) => r.failPossible).length;
  console.log(`\n结论: 50 关全部可解且解路径实跑通关 = ${allOk}; 存在堵死走法的关卡 ${failCount}/50（前段宽容关除外）`);
}
process.exit(allOk ? 0 : 1);
