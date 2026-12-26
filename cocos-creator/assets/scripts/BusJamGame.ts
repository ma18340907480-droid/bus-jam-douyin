import { _decorator, Component, Node, Label, Graphics, UITransform, Color, view } from 'cc';
import { COLORS, LEVELS } from './LevelData';
import { DouyinAdapter } from './DouyinAdapter';
const { ccclass } = _decorator;
type Snapshot = { runs: { color: number; count: number }[]; buses: { id: string; color: number; capacity: number }[]; boarded: number; moves: number };
@ccclass('BusJamGame')
export class BusJamGame extends Component {
  private levelIndex = 0; private runs: { color: number; count: number }[] = []; private buses: { id: string; color: number; capacity: number }[] = [];
  private boarded = 0; private moves = 0; private history: Snapshot[] = []; private root!: Node; private ui: Node[] = []; private status!: Label; private adapter = new DouyinAdapter();
  onLoad() { view.setDesignResolutionSize(720, 1280, 2); this.root = new Node('GameUI'); this.root.addComponent(UITransform).setContentSize(720, 1280); this.node.addChild(this.root); const save = this.adapter.getStorage('busjam-progress'); if (save && Number.isInteger(save.level)) this.levelIndex = Math.max(0, Math.min(49, save.level)); this.startLevel(this.levelIndex); this.adapter.onHide(() => this.saveProgress()); }
  onDestroy() { this.saveProgress(); this.adapter.offLifecycle(); }
  private clearUI() { [...this.ui].reverse().forEach(n => { if (n.isValid) n.destroy(); }); this.ui = []; }
  private hexColor(hex: string): Color { const h = hex.replace('#', ''); return new Color(parseInt(h.slice(0,2),16), parseInt(h.slice(2,4),16), parseInt(h.slice(4,6),16), 255); }
  private panel(name: string, x: number, y: number, w: number, h: number, fill: string, stroke = '#ffffff', radius = 20, parent = this.root): Node {
    const n = new Node(name); n.addComponent(UITransform).setContentSize(w, h); n.setPosition(x, y); const g = n.addComponent(Graphics); g.fillColor = this.hexColor(fill); g.strokeColor = this.hexColor(stroke); g.lineWidth = 4; g.roundRect(-w / 2, -h / 2, w, h, radius); g.fill(); g.stroke(); parent.addChild(n); this.ui.push(n); return n;
  }
  private text(parent: Node, value: string, x: number, y: number, size: number, color = '#ffffff', width = 620): Label {
    const n = new Node('Text'); n.addComponent(UITransform).setContentSize(width, 54); n.setPosition(x, y); const l = n.addComponent(Label); l.string = value; l.fontSize = size; l.lineHeight = size * 1.25; l.color = this.hexColor(color); l.horizontalAlign = Label.HorizontalAlign.CENTER; l.verticalAlign = Label.VerticalAlign.CENTER; l.overflow = Label.Overflow.SHRINK; parent.addChild(n); this.ui.push(n); return l;
  }
  private button(title: string, x: number, y: number, color: string, fn: () => void) { const n = this.panel(title, x, y, 180, 76, color); this.text(n, title, 0, 0, 25); n.on(Node.EventType.TOUCH_END, fn, this); }
  private startLevel(index: number) { this.levelIndex = Math.max(0, Math.min(49, index)); const l = LEVELS[this.levelIndex]; this.runs = l.passengerRuns.map(x => ({ ...x })); this.buses = l.buses.map(x => ({ ...x })); this.boarded = 0; this.moves = 0; this.history = []; this.render(); }
  private render() {
    this.clearUI(); this.panel('Background', 0, 0, 720, 1280, '#bdeaff', '#bdeaff', 0);
    this.text(this.root, '🚌 公交车停车排序', 0, 565, 38, '#145b9e');
    const head = this.panel('Header', 0, 475, 650, 104, '#2378c9'); this.text(head, `第 ${this.levelIndex + 1} 关`, 0, 13, 34); this.text(head, '按乘客队列颜色安排公交车', 0, -24, 18);
    const station = this.panel('Station', 0, 205, 650, 300, '#f4d09d'); const sign = this.panel('Sign', 0, 104, 550, 68, '#176fbd', '#d9f2ff', 15, station); this.text(sign, 'BUS STATION', 0, 0, 29);
    const shown = this.runs.slice(0, 8), gap = 560 / Math.max(1, shown.length); shown.forEach((r, i) => { const person = this.panel('Passenger', -280 + gap * (i + .5), -15, Math.min(54, gap - 8), 54, COLORS[r.color].hex, '#ffffff', 18, station); this.text(person, String(r.count), 0, 0, 19); });
    this.text(station, `等待上车：${this.runs.reduce((a, r) => a + r.count, 0)} 人`, 0, -112, 19, '#24547b');
    const road = this.panel('Road', 0, -190, 650, 520, '#697a91'); this.text(road, '停车区 · 选择与队首乘客颜色相同的车辆', 0, 220, 17);
    this.buses.forEach((b, i) => { const col = i % 3, row = Math.floor(i / 3); const bus = this.panel(`Bus-${b.id}`, -200 + col * 200, 130 - row * 78, 174, 70, COLORS[b.color].hex, '#ffffff', 22, road); this.text(bus, '▰ ▰', 0, 24, 24, '#e8f8ff'); this.text(bus, COLORS[b.color].name, 0, -25, 19); bus.on(Node.EventType.TOUCH_END, () => this.chooseBus(b.id), this); });
    this.status = this.text(this.root, '点击正确颜色的公交车接走乘客', 0, -485, 19, '#164b79'); this.text(this.root, `已上车 ${this.boarded} 人 · 剩余车辆 ${this.buses.length}`, 0, -530, 17, '#164b79');
    this.button('撤销', -220, -600, '#2188dc', () => this.undo()); this.button('提示', 0, -600, '#9552d9', () => this.hint()); this.button('重玩', 220, -600, '#27b75b', () => this.startLevel(this.levelIndex));
  }
  private snapshot(): Snapshot { return { runs: this.runs.map(x => ({ ...x })), buses: this.buses.map(x => ({ ...x })), boarded: this.boarded, moves: this.moves }; }
  private chooseBus(id: string) {
    const idx = this.buses.findIndex(b => b.id === id); if (idx < 0 || !this.runs.length) return; const bus = this.buses[idx], head = this.runs[0];
    if (bus.color !== head.color) { this.status.string = `颜色不匹配！队首乘客需要${COLORS[head.color].name}车辆`; return; }
    this.history.push(this.snapshot()); const take = Math.min(bus.capacity, head.count); head.count -= take; this.boarded += take; this.moves++; if (head.count === 0) this.runs.shift(); this.buses.splice(idx, 1);
    if (!this.runs.length) { this.saveProgress(); this.adapter.vibrate(); this.status.string = '🎉 全部乘客安全上车！'; this.scheduleOnce(() => this.startLevel(Math.min(49, this.levelIndex + 1)), 1.2); }
    else if (!this.buses.some(b => b.color === this.runs[0].color)) this.status.string = '车辆安排受阻，请重玩本关'; else this.status.string = `成功接走 ${take} 位乘客`;
    this.saveProgress(); this.render();
  }
  private undo() { const s = this.history.pop(); if (!s) { this.status.string = '暂无可撤销操作'; return; } this.runs = s.runs; this.buses = s.buses; this.boarded = s.boarded; this.moves = s.moves; this.render(); }
  private hint() { if (!this.runs.length) return; const b = this.buses.find(x => x.color === this.runs[0].color); this.status.string = b ? `提示：选择${COLORS[b.color].name}公交车` : '当前无可用车辆'; }
  private saveProgress() { this.adapter.setStorage('busjam-progress', { level: this.levelIndex, boarded: this.boarded }); }
}
