// 《公交车停车排序》核心逻辑（纯 TypeScript，无引擎依赖，可在 Node 直接测试）
// 玩法：车辆停在多条车道中，只有每条车道最前面的车可点；点击后车辆进入
// 有限停车位，队首乘客自动登上颜色匹配的已停车辆；车辆坐满后发车腾位。
// 停车位满且无匹配车辆 = 失败。错误调度会真实堵死，不存在“永不失败”。
export interface BusData { id: string; color: number; capacity: number; lane: number; }
export interface LevelData {
  id: number; title: string; colorCount: number; lanes: number; maxParking: number;
  passengers: number[]; buses: BusData[]; solution: string[]; maxActive: number;
}
export interface ParkedBus { busId: string; color: number; remaining: number; capacity: number; }
export type GameStatus = 'playing' | 'won' | 'failed';
export interface Snapshot {
  queue: number[]; laneQueues: string[][]; parked: ParkedBus[];
  boarded: number; departed: number; moves: number; status: GameStatus;
}
export interface GameState extends Snapshot {
  level: LevelData; history: Snapshot[]; undos: number; hints: number;
}
export const COLORS = [
  { id: 'blue', name: '蓝色', hex: '#2698f5', dark: '#1262b4' },
  { id: 'pink', name: '粉色', hex: '#f45aa8', dark: '#b82d75' },
  { id: 'green', name: '绿色', hex: '#5fc94e', dark: '#35851f' },
  { id: 'yellow', name: '黄色', hex: '#ffb52e', dark: '#c47b08' },
  { id: 'purple', name: '紫色', hex: '#9b68f2', dark: '#6336b6' },
  { id: 'teal', name: '青色', hex: '#17b8a6', dark: '#0b7c70' },
];

// ---------- 关卡生成（构造性保证可解 + 求解器独立复核） ----------
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function levelParams(n: number): { buses: number; colors: number; lanes: number; parking: number } {
  return {
    buses: Math.round(5 + ((n - 1) * 11) / 49),
    colors: Math.min(3 + Math.floor((n - 1) / 10), 6),
    lanes: n < 10 ? 3 : n < 30 ? 4 : 5,
    parking: n <= 5 ? 4 : 3,
  };
}
function generateLevel(n: number): LevelData {
  const p = levelParams(n);
  for (let attempt = 0; attempt < 200; attempt++) {
    const rnd = mulberry32(n * 100003 + attempt * 7919);
    const buses: BusData[] = [];
    for (let i = 0; i < p.buses; i++) {
      let color = Math.floor(rnd() * p.colors);
      if (i > 0 && color === buses[i - 1].color) color = (color + 1 + Math.floor(rnd() * (p.colors - 1))) % p.colors;
      const capacity = 3 + (rnd() < Math.min(0.15 + n / 120, 0.55) ? 1 : 0) + (n >= 35 && rnd() < 0.2 ? 1 : 0);
      buses.push({ id: `L${n}-B${i}`, color, capacity, lane: i % p.lanes });
    }
    // 生成乘客片段：每辆车的乘客可拆成 1~3 段，段间穿插其它颜色，
    // 迫使车辆在停车位中等待；同时活跃车辆数永不超过停车位数（构造可解）。
    const remaining = buses.map((b) => b.capacity);
    const segCount = buses.map(() => 0);
    const started = buses.map(() => false);
    const active = new Set<number>();
    const segments: { bus: number; count: number }[] = [];
    let nextToStart = 0; let lastBus = -1; let maxActive = 0; let guard = 0;
    while (segments.reduce((a, s) => a + s.count, 0) < buses.reduce((a, b) => a + b.capacity, 0) && guard++ < 500) {
      const canStart = nextToStart < buses.length && active.size < p.parking;
      const continuable = [...active].filter((i) => i !== lastBus && remaining[i] > 0);
      let busIdx: number;
      if (canStart && (continuable.length === 0 || rnd() < 0.55)) {
        busIdx = nextToStart++;
        started[busIdx] = true; active.add(busIdx);
      } else if (continuable.length > 0) {
        busIdx = continuable[Math.floor(rnd() * continuable.length)];
      } else if (canStart) {
        busIdx = nextToStart++; started[busIdx] = true; active.add(busIdx);
      } else break;
      maxActive = Math.max(maxActive, active.size);
      let chunk: number;
      if (segCount[busIdx] >= 2) chunk = remaining[busIdx];
      else chunk = 1 + Math.floor(rnd() * remaining[busIdx]);
      chunk = Math.min(chunk, remaining[busIdx]);
      segments.push({ bus: busIdx, count: chunk });
      segCount[busIdx]++; remaining[busIdx] -= chunk; lastBus = busIdx;
      if (remaining[busIdx] === 0) active.delete(busIdx);
    }
    if (remaining.some((r) => r > 0)) continue;
    const needActive = n <= 3 ? 1 : n <= 15 ? 2 : 3;
    if (maxActive < needActive) continue;
    const passengers: number[] = [];
    for (const s of segments) for (let i = 0; i < s.count; i++) passengers.push(buses[s.bus].color);
    const level: LevelData = {
      id: n, title: `第 ${n} 关`, colorCount: p.colors, lanes: p.lanes,
      maxParking: p.parking, passengers, buses,
      solution: buses.map((b) => b.id), maxActive,
    };
    if (solveLevel(level)) return level;
  }
  throw new Error(`level ${n} generation failed`);
}
export const LEVELS: LevelData[] = Array.from({ length: 50 }, (_, i) => generateLevel(i + 1));

// ---------- 状态与规则 ----------
export function createState(level: LevelData): GameState {
  const laneQueues: string[][] = Array.from({ length: level.lanes }, () => []);
  for (const b of level.buses) laneQueues[b.lane].push(b.id);
  return {
    level, queue: [...level.passengers], laneQueues, parked: [],
    boarded: 0, departed: 0, moves: 0, status: 'playing', history: [], undos: 0, hints: 0,
  };
}
function snapshot(s: GameState): Snapshot {
  return {
    queue: [...s.queue], laneQueues: s.laneQueues.map((q) => [...q]),
    parked: s.parked.map((x) => ({ ...x })), boarded: s.boarded,
    departed: s.departed, moves: s.moves, status: s.status,
  };
}
export function accessibleBusIds(s: Snapshot): string[] {
  return s.laneQueues.filter((q) => q.length > 0).map((q) => q[0]);
}
function busById(level: LevelData, id: string): BusData | undefined {
  return level.buses.find((b) => b.id === id);
}
function autoBoard(s: Snapshot): number {
  let taken = 0;
  while (s.queue.length > 0) {
    const head = s.queue[0];
    const idx = s.parked.findIndex((x) => x.color === head && x.remaining > 0);
    if (idx < 0) break;
    let run = 0;
    while (run < s.queue.length && s.queue[run] === head) run++;
    const take = Math.min(s.parked[idx].remaining, run);
    s.queue.splice(0, take);
    s.parked[idx].remaining -= take;
    s.boarded += take; taken += take;
    if (s.parked[idx].remaining === 0) { s.parked.splice(idx, 1); s.departed++; }
  }
  return taken;
}
function evaluate(s: Snapshot, level: LevelData): void {
  if (s.queue.length === 0) { s.status = 'won'; return; }
  const head = s.queue[0];
  const hasMatch = s.parked.some((x) => x.color === head && x.remaining > 0);
  const accessible = accessibleBusIds(s).length;
  if (!hasMatch && (s.parked.length >= level.maxParking || accessible === 0)) s.status = 'failed';
  else s.status = 'playing';
}
export interface DispatchResult { ok: boolean; reason?: string; taken: number; status: GameStatus; }
export function dispatchBus(state: GameState, busId: string): DispatchResult {
  if (state.status !== 'playing') return { ok: false, reason: '本关已结束', taken: 0, status: state.status };
  const lane = state.laneQueues.findIndex((q) => q[0] === busId);
  if (lane < 0) return { ok: false, reason: '这辆车被前面的车挡住了', taken: 0, status: state.status };
  if (state.parked.length >= state.level.maxParking) return { ok: false, reason: '停车位已满', taken: 0, status: state.status };
  const bus = busById(state.level, busId);
  if (!bus) return { ok: false, reason: '车辆不存在', taken: 0, status: state.status };
  state.history.push(snapshot(state));
  state.laneQueues[lane].shift();
  state.parked.push({ busId: bus.id, color: bus.color, remaining: bus.capacity, capacity: bus.capacity });
  state.moves++;
  const taken = autoBoard(state);
  evaluate(state, state.level);
  return { ok: true, taken, status: state.status };
}
export function undo(state: GameState): boolean {
  const prev = state.history.pop();
  if (!prev) return false;
  Object.assign(state, prev);
  state.undos++;
  return true;
}
export function restart(state: GameState): GameState {
  const fresh = createState(state.level);
  fresh.undos = state.undos; fresh.hints = state.hints;
  return fresh;
}
export function starsFor(state: GameState): number {
  const penalty = state.undos + state.hints;
  return penalty === 0 ? 3 : penalty <= 2 ? 2 : 1;
}
export function coinsFor(state: GameState): number {
  return 20 + state.level.id + starsFor(state) * 10;
}

// ---------- 求解器（提示 + 关卡验证共用，DFS + 失败状态记忆） ----------
function cloneSnap(s: Snapshot): Snapshot {
  return {
    queue: [...s.queue], laneQueues: s.laneQueues.map((q) => [...q]),
    parked: s.parked.map((x) => ({ ...x })), boarded: s.boarded,
    departed: s.departed, moves: s.moves, status: s.status,
  };
}
function stateKey(s: Snapshot): string {
  return [
    s.queue.length,
    s.laneQueues.map((q) => q.length).join(','),
    s.parked.map((x) => `${x.color}:${x.remaining}`).sort().join(','),
  ].join('|');
}
export function solveFrom(level: LevelData, start: Snapshot, nodeLimit = 200000): string[] | null {
  const failed = new Set<string>();
  let nodes = 0;
  const dfs = (s: Snapshot): string[] | null => {
    if (s.queue.length === 0) return [];
    if (++nodes > nodeLimit) return null;
    const key = stateKey(s);
    if (failed.has(key)) return null;
    // 优先尝试与队首同色的车，显著剪枝
    const head = s.queue[0];
    const options = accessibleBusIds(s)
      .filter(() => s.parked.length < level.maxParking)
      .sort((a, b) => {
        const ca = busById(level, a)?.color === head ? 0 : 1;
        const cb = busById(level, b)?.color === head ? 0 : 1;
        return ca - cb;
      });
    for (const busId of options) {
      const next = cloneSnap(s);
      const lane = next.laneQueues.findIndex((q) => q[0] === busId);
      const bus = busById(level, busId);
      if (!bus || lane < 0) continue;
      next.laneQueues[lane].shift();
      next.parked.push({ busId: bus.id, color: bus.color, remaining: bus.capacity, capacity: bus.capacity });
      next.moves++;
      autoBoard(next);
      evaluate(next, level);
      if (next.status === 'failed') continue;
      const rest = dfs(next);
      if (rest) return [busId, ...rest];
    }
    failed.add(key);
    return null;
  };
  return dfs(cloneSnap(start));
}
export function solveLevel(level: LevelData): string[] | null {
  return solveFrom(level, createState(level));
}
export function getHint(state: GameState): string | null {
  if (state.status !== 'playing') return null;
  const path = solveFrom(state.level, state);
  if (path && path.length > 0) { state.hints++; return path[0]; }
  return null;
}
export function validateLevel(level: LevelData): string[] {
  const errors: string[] = [];
  const ids = new Set(level.buses.map((b) => b.id));
  if (ids.size !== level.buses.length) errors.push('车辆 id 重复');
  const capByColor = new Map<number, number>();
  for (const b of level.buses) {
    capByColor.set(b.color, (capByColor.get(b.color) ?? 0) + b.capacity);
    if (b.lane < 0 || b.lane >= level.lanes) errors.push(`车辆 ${b.id} 车道越界`);
    if (b.capacity <= 0) errors.push(`车辆 ${b.id} 容量非法`);
  }
  const paxByColor = new Map<number, number>();
  for (const c of level.passengers) paxByColor.set(c, (paxByColor.get(c) ?? 0) + 1);
  for (const [color, cap] of capByColor) {
    if (paxByColor.get(color) !== cap) errors.push(`颜色 ${color} 容量 ${cap} 与乘客 ${paxByColor.get(color) ?? 0} 不一致`);
  }
  for (const color of paxByColor.keys()) {
    if (!capByColor.has(color)) errors.push(`颜色 ${color} 有乘客无车辆`);
  }
  if (level.maxParking <= 0) errors.push('停车位非法');
  if (errors.length === 0 && !solveLevel(level)) errors.push('求解器判定无解');
  return errors;
}

// ---------- 存档序列化（严格校验，损坏数据返回 null 不崩溃） ----------
export interface SavedGame {
  levelId: number; queue: number[]; laneQueues: string[][]; parked: ParkedBus[];
  boarded: number; departed: number; moves: number; undos: number; hints: number;
}
export function serializeState(state: GameState): SavedGame {
  return {
    levelId: state.level.id, queue: [...state.queue],
    laneQueues: state.laneQueues.map((q) => [...q]),
    parked: state.parked.map((x) => ({ ...x })),
    boarded: state.boarded, departed: state.departed, moves: state.moves,
    undos: state.undos, hints: state.hints,
  };
}
function isFiniteInt(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v) && Number.isInteger(v);
}
export function deserializeState(level: LevelData, raw: unknown): GameState | null {
  try {
    if (!raw || typeof raw !== 'object') return null;
    const d = raw as Record<string, unknown>;
    if (d.levelId !== level.id) return null;
    if (!Array.isArray(d.queue) || !d.queue.every((c) => isFiniteInt(c) && c >= 0 && c < COLORS.length)) return null;
    if (!Array.isArray(d.laneQueues) || d.laneQueues.length !== level.lanes) return null;
    const validIds = new Set(level.buses.map((b) => b.id));
    const seen = new Set<string>();
    for (const lane of d.laneQueues) {
      if (!Array.isArray(lane)) return null;
      for (const id of lane) {
        if (typeof id !== 'string' || !validIds.has(id) || seen.has(id)) return null;
        seen.add(id);
      }
    }
    if (!Array.isArray(d.parked) || d.parked.length > level.maxParking) return null;
    const parked: ParkedBus[] = [];
    for (const item of d.parked) {
      if (!item || typeof item !== 'object') return null;
      const x = item as Record<string, unknown>;
      const bus = typeof x.busId === 'string' ? busById(level, x.busId) : undefined;
      if (!bus || seen.has(bus.id)) return null;
      if (!isFiniteInt(x.remaining) || x.remaining <= 0 || x.remaining > bus.capacity) return null;
      seen.add(bus.id);
      parked.push({ busId: bus.id, color: bus.color, remaining: x.remaining, capacity: bus.capacity });
    }
    for (const k of ['boarded', 'departed', 'moves', 'undos', 'hints']) {
      if (!isFiniteInt(d[k]) || (d[k] as number) < 0) return null;
    }
    const state = createState(level);
    state.queue = [...(d.queue as number[])];
    state.laneQueues = (d.laneQueues as string[][]).map((q) => [...q]);
    state.parked = parked;
    state.boarded = d.boarded as number;
    state.departed = d.departed as number;
    state.moves = d.moves as number;
    state.undos = d.undos as number;
    state.hints = d.hints as number;
    // 一致性：已上车 + 队列 = 总乘客；车辆总数 = 车道 + 停车 + 已发车
    if (state.boarded + state.queue.length !== level.passengers.length) return null;
    const inYard = state.laneQueues.reduce((a, q) => a + q.length, 0);
    if (inYard + parked.length + state.departed !== level.buses.length) return null;
    evaluate(state, level);
    if (state.status === 'won' && state.queue.length > 0) return null;
    return state;
  } catch {
    return null;
  }
}
export function sanitizeProgress(raw: unknown): { unlocked: number; coins: number; stars: Record<string, number>; tutorialSeen: boolean } {
  const fallback = { unlocked: 1, coins: 0, stars: {} as Record<string, number>, tutorialSeen: false };
  if (!raw || typeof raw !== 'object') return fallback;
  const d = raw as Record<string, unknown>;
  const unlocked = isFiniteInt(d.unlocked) ? Math.max(1, Math.min(50, d.unlocked)) : 1;
  const coins = isFiniteInt(d.coins) ? Math.max(0, d.coins) : 0;
  const stars: Record<string, number> = {};
  if (d.stars && typeof d.stars === 'object') {
    for (const [k, v] of Object.entries(d.stars as Record<string, unknown>)) {
      const id = Number(k);
      if (Number.isInteger(id) && id >= 1 && id <= 50 && isFiniteInt(v)) stars[k] = Math.max(0, Math.min(3, v));
    }
  }
  return { unlocked, coins, stars, tutorialSeen: d.tutorialSeen === true };
}
