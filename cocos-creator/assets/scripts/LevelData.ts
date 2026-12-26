export type PassengerRun = { color: number; count: number };
export type BusData = { id: string; color: number; capacity: number };
export type LevelData = { id: number; title: string; passengerRuns: PassengerRun[]; buses: BusData[]; maxParking: number };
export const COLORS = [
  { id: 'blue', name: '蓝色', hex: '#2698f5', dark: '#1262b4' },
  { id: 'pink', name: '粉色', hex: '#f45aa8', dark: '#b82d75' },
  { id: 'green', name: '绿色', hex: '#70d94d', dark: '#3c9c2a' },
  { id: 'yellow', name: '黄色', hex: '#ffc83d', dark: '#d58b12' },
  { id: 'purple', name: '紫色', hex: '#9b68f2', dark: '#6336b6' }
];
function makeLevel(n: number): LevelData {
  const colorCount = Math.min(3 + Math.floor((n - 1) / 5), 5);
  const runCount = Math.min(4 + Math.floor((n - 1) / 2), 14);
  const runs: PassengerRun[] = [];
  for (let i = 0; i < runCount; i++) {
    const color = (i * 2 + Math.floor(i / 3) + n) % colorCount;
    const count = 1 + ((i + n) % (n < 8 ? 2 : 3));
    runs.push({ color, count });
  }
  for (let i = 1; i < runs.length; i++) if (runs[i].color === runs[i - 1].color) runs[i].color = (runs[i].color + 1) % colorCount;
  const buses = runs.map((r, i) => ({ id: `L${n}-B${i}`, color: r.color, capacity: 3 }));
  for (let i = buses.length - 1; i > 0; i--) { const j = (i * 7 + n * 3) % (i + 1); [buses[i], buses[j]] = [buses[j], buses[i]]; }
  return { id: n, title: `第 ${n} 关`, passengerRuns: runs, buses, maxParking: 3 };
}
export const LEVELS: LevelData[] = Array.from({ length: 50 }, (_, i) => makeLevel(i + 1));
