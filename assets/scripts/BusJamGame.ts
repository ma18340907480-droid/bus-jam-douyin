import {
  _decorator, Component, Node, Label, Graphics, UITransform, Color, view,
  ResolutionPolicy, Layers, tween, Vec3, UIOpacity, resources, AudioClip, AudioSource,
} from 'cc';
import {
  COLORS, LEVELS, GameState, createState, dispatchBus, undo, restart, getHint,
  serializeState, deserializeState, sanitizeProgress, starsFor, coinsFor, accessibleBusIds,
} from './core/GameCore';
import { DouyinAdapter } from './DouyinAdapter';
import { AdService } from './AdService';

const { ccclass } = _decorator;
const SAVE_PROGRESS = 'busjam-progress-v3';
const SAVE_CURRENT = 'busjam-current-v3';

@ccclass('BusJamGame')
export class BusJamGame extends Component {
  private adapter = new DouyinAdapter();
  private ads = new AdService(this.adapter);
  private levelIndex = 0;
  private state!: GameState;
  private root!: Node;
  private ui: Node[] = [];
  private statusLabel: Label | null = null;
  private hintBusId: string | null = null;
  private hintNode: Node | null = null;
  private paused = false;
  private showTutorial = false;
  private showLevels = false;
  private winRewarded = false;
  private progress = sanitizeProgress(null);
  private audio: AudioSource | null = null;
  private clips = new Map<string, AudioClip>();
  private pulseTime = 0;

  onLoad(): void {
    view.setDesignResolutionSize(720, 1280, ResolutionPolicy.FIXED_WIDTH);
    this.root = new Node('GameUI');
    this.root.layer = Layers.Enum.UI_2D;
    this.root.addComponent(UITransform).setContentSize(720, 1280);
    const insets = this.adapter.getSafeAreaInsets();
    this.root.setPosition(0, Math.max(-40, Math.min(40, (insets.bottom - insets.top) / 2)));
    this.node.addChild(this.root);
    this.audio = this.root.addComponent(AudioSource);
    this.preloadSounds();
    this.progress = sanitizeProgress(this.adapter.getStorage(SAVE_PROGRESS));
    const saved = this.adapter.getStorage(SAVE_CURRENT) as { levelId?: number } | null;
    let start = Math.min(this.progress.unlocked, 50) - 1;
    if (saved && typeof saved.levelId === 'number' && saved.levelId >= 1 && saved.levelId <= this.progress.unlocked) {
      start = saved.levelId - 1;
    }
    this.startLevel(start, true);
    if (!this.progress.tutorialSeen) { this.showTutorial = true; this.render(); }
    this.adapter.onHide(() => this.saveAll());
    this.adapter.onShow(() => this.render());
    this.adapter.onError((res) => console.warn('[BusJam] platform error', res));
  }
  onDestroy(): void {
    this.saveAll();
    this.adapter.offLifecycle();
  }
  update(dt: number): void {
    if (this.hintNode && this.hintNode.isValid) {
      this.pulseTime += dt;
      const s = 1 + Math.sin(this.pulseTime * 6) * 0.06;
      this.hintNode.setScale(new Vec3(s, s, 1));
    }
  }

  // ---------- 存档 ----------
  private saveAll(): void {
    this.adapter.setStorage(SAVE_PROGRESS, this.progress);
    if (this.state && this.state.status === 'playing') {
      this.adapter.setStorage(SAVE_CURRENT, serializeState(this.state));
    } else {
      this.adapter.removeStorage(SAVE_CURRENT);
    }
  }
  private startLevel(index: number, restore = false): void {
    this.levelIndex = Math.max(0, Math.min(49, index));
    const level = LEVELS[this.levelIndex];
    const restored = restore ? deserializeState(level, this.adapter.getStorage(SAVE_CURRENT)) : null;
    this.state = restored && restored.status === 'playing' ? restored : createState(level);
    this.hintBusId = null; this.paused = false; this.showLevels = false; this.winRewarded = false;
    this.render(restored ? '已恢复上次进度，继续调度吧' : undefined);
    this.saveAll();
  }

  // ---------- 基础绘制 ----------
  private hex(hex: string, alpha = 255): Color {
    const h = hex.replace('#', '');
    return new Color(parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), alpha);
  }
  private makeNode(name: string, x: number, y: number, w: number, h: number, parent: Node = this.root): Node {
    const n = new Node(name);
    n.layer = Layers.Enum.UI_2D;
    n.addComponent(UITransform).setContentSize(w, h);
    n.setPosition(x, y);
    parent.addChild(n);
    this.ui.push(n);
    return n;
  }
  private panel(name: string, x: number, y: number, w: number, h: number, fill: string, stroke = '#ffffff', radius = 20, parent: Node = this.root): Node {
    const n = this.makeNode(name, x, y, w, h, parent);
    const g = n.addComponent(Graphics);
    g.fillColor = this.hex(fill); g.strokeColor = this.hex(stroke); g.lineWidth = 4;
    g.roundRect(-w / 2, -h / 2, w, h, radius); g.fill(); g.stroke();
    return n;
  }
  private text(parent: Node, value: string, x: number, y: number, size: number, color = '#ffffff', width = 620, height = 54): Label {
    const n = this.makeNode('Text', x, y, width, height, parent);
    const l = n.addComponent(Label);
    l.string = value; l.fontSize = size; l.lineHeight = size * 1.3;
    l.color = this.hex(color);
    l.horizontalAlign = Label.HorizontalAlign.CENTER;
    l.verticalAlign = Label.VerticalAlign.CENTER;
    l.overflow = Label.Overflow.SHRINK;
    l.enableWrapText = true;
    return l;
  }
  private button(title: string, x: number, y: number, w: number, color: string, fn: () => void, parent: Node = this.root): Node {
    const n = this.panel(`Btn-${title}`, x, y, w, 72, color, '#ffffff', 22, parent);
    this.text(n, title, 0, 0, 26, '#ffffff', w - 10, 60);
    n.on(Node.EventType.TOUCH_END, () => { this.playSound('click'); fn(); }, this);
    return n;
  }
  private drawBus(parent: Node, x: number, y: number, w: number, h: number, colorIdx: number, label: string, dim = false): Node {
    const c = COLORS[colorIdx];
    const n = this.makeNode('Bus', x, y, w, h, parent);
    const g = n.addComponent(Graphics);
    const a = dim ? 150 : 255;
    g.fillColor = this.hex(c.hex, a); g.strokeColor = this.hex('#ffffff', a); g.lineWidth = 4;
    g.roundRect(-w / 2, -h / 2, w, h, Math.min(18, w * 0.16)); g.fill(); g.stroke();
    g.fillColor = this.hex('#183b5b', a);
    g.roundRect(-w / 2 + 7, h * 0.16, w - 14, h * 0.26, 7); g.fill();
    g.fillColor = this.hex('#d9f1ff', a);
    const winW = (w - 28) / 3;
    for (let i = 0; i < 3; i++) { g.roundRect(-w / 2 + 10 + i * (winW + 4), h * 0.19, winW, h * 0.2, 4); g.fill(); }
    g.fillColor = this.hex(c.dark, a);
    g.roundRect(-w / 2 + 7, -h * 0.34, w - 14, h * 0.14, 5); g.fill();
    g.fillColor = this.hex('#263238', a);
    g.circle(-w * 0.3, -h / 2 + 4, Math.min(11, w * 0.09)); g.fill();
    g.circle(w * 0.3, -h / 2 + 4, Math.min(11, w * 0.09)); g.fill();
    g.fillColor = this.hex('#ffffff', a);
    g.circle(-w * 0.3, -h / 2 + 4, 4); g.fill();
    g.circle(w * 0.3, -h / 2 + 4, 4); g.fill();
    this.text(n, label, 0, -h * 0.08, Math.max(15, Math.min(21, w * 0.17)), '#ffffff', w - 8, 34);
    return n;
  }
  private drawPassenger(parent: Node, x: number, y: number, colorIdx: number, scale = 1, head = false): void {
    const n = this.makeNode('Passenger', x, y, 44 * scale, 56 * scale, parent);
    const g = n.addComponent(Graphics);
    if (head) {
      g.strokeColor = this.hex('#ffcf3f'); g.lineWidth = 4;
      g.circle(0, 2, 27 * scale); g.stroke();
    }
    g.fillColor = this.hex(COLORS[colorIdx].hex);
    g.roundRect(-15 * scale, -26 * scale, 30 * scale, 30 * scale, 12 * scale); g.fill();
    g.fillColor = this.hex('#ffd9b3');
    g.circle(0, 12 * scale, 13 * scale); g.fill();
    g.fillColor = this.hex('#333333');
    g.circle(-4.5 * scale, 14 * scale, 1.8 * scale); g.fill();
    g.circle(4.5 * scale, 14 * scale, 1.8 * scale); g.fill();
    g.fillColor = this.hex(COLORS[colorIdx].dark);
    g.roundRect(-13 * scale, 18 * scale, 26 * scale, 9 * scale, 4 * scale); g.fill();
  }

  // ---------- 渲染 ----------
  private clearUI(): void {
    for (const n of [...this.ui].reverse()) if (n.isValid) n.destroy();
    this.ui = []; this.hintNode = null; this.statusLabel = null;
  }
  private render(message?: string): void {
    if (!this.state) return;
    this.clearUI();
    const s = this.state; const level = s.level;
    // 背景：天空、楼宇、树木、地面
    this.panel('Sky', 0, 330, 720, 620, '#8fd4ff', '#8fd4ff', 0);
    this.panel('Ground', 0, -330, 720, 620, '#7cc96f', '#7cc96f', 0);
    const buildingColors = ['#b8d7f2', '#f2d7b8', '#d7f2c8', '#f2c8d7', '#c8d7f2'];
    for (let i = 0; i < 5; i++) {
      const bh = 130 + ((i * 53) % 90);
      this.panel('Building', -290 + i * 145, 640 - bh / 2, 110, bh, buildingColors[i], buildingColors[i], 6);
    }
    for (let i = 0; i < 6; i++) {
      const tree = this.makeNode('Tree', -320 + i * 128, 92, 60, 80);
      const g = tree.addComponent(Graphics);
      g.fillColor = this.hex('#8a5a33'); g.roundRect(-5, -38, 10, 34, 4); g.fill();
      g.fillColor = this.hex('#3f9e4d'); g.circle(0, 8, 28); g.fill();
      g.fillColor = this.hex('#54b964'); g.circle(-16, -4, 19); g.fill(); g.circle(16, -4, 19); g.fill();
    }
    // 顶栏
    const head = this.panel('Header', 0, 572, 680, 92, '#2378c9', '#ffffff', 24);
    this.text(head, `第 ${level.id} / 50 关`, -190, 12, 34, '#ffffff', 260, 48);
    this.text(head, `金币 ${this.progress.coins}`, 60, 12, 24, '#ffe27a', 200, 40);
    this.text(head, `已上车 ${s.boarded}/${level.passengers.length}`, -60, -26, 19, '#d9f1ff', 420, 34);
    this.button('暂停', 272, 572, 104, '#5b7fa6', () => { this.paused = true; this.render(); });
    // 站台与乘客队列
    const station = this.panel('Station', 0, 392, 680, 238, '#f7dcb2', '#ffffff', 24);
    const sign = this.panel('Sign', 0, 82, 560, 56, '#176fbd', '#d9f2ff', 14, station);
    this.text(sign, '公交站 · 队首乘客先上车', 0, 0, 25, '#ffffff', 540, 46);
    const shown = s.queue.slice(0, 12);
    if (shown.length === 0) this.text(station, '乘客已全部上车', 0, -6, 26, '#24547b', 500, 44);
    shown.forEach((c, i) => {
      const x = -308 + i * 56;
      this.drawPassenger(station, x, -8, c, i === 0 ? 1.18 : 0.95, i === 0);
      if (i === 0) this.text(station, '▼', x, 48, 22, '#e08a00', 40, 32);
    });
    if (s.queue.length > shown.length) this.text(station, `+${s.queue.length - shown.length}`, 322, -8, 20, '#24547b', 56, 36);
    this.text(station, `等待上车 ${s.queue.length} 人`, 0, -92, 20, '#24547b', 500, 36);
    // 停车位
    const parking = this.panel('Parking', 0, 178, 680, 168, '#5d6f86', '#ffffff', 24);
    this.text(parking, `停车位 ${s.parked.length}/${level.maxParking}（坐满自动发车）`, 0, 62, 20, '#ffffff', 620, 36);
    const slotW = Math.min(156, 640 / level.maxParking);
    for (let i = 0; i < level.maxParking; i++) {
      const x = (i - (level.maxParking - 1) / 2) * slotW;
      const slot = this.panel('Slot', x, -14, slotW - 14, 96, '#4b5c73', '#ffffff', 14, parking);
      const parked = s.parked[i];
      if (parked) {
        this.drawBus(slot, 0, 2, slotW - 30, 76, parked.color, `还差${parked.remaining}人`);
      } else {
        this.text(slot, '空位', 0, 0, 20, '#b9c9dc', slotW - 20, 36);
      }
    }
    // 车道区
    const yard = this.panel('Road', 0, -196, 680, 500, '#697a91', '#ffffff', 24);
    this.text(yard, '点每条车道最前面的车，把它开进停车位', 0, 222, 20, '#ffffff', 640, 36);
    const laneW = 640 / level.lanes;
    const accessible = new Set(accessibleBusIds(s));
    s.laneQueues.forEach((queue, lane) => {
      const x = -320 + laneW * (lane + 0.5);
      const g = this.makeNode('LaneLine', x - laneW / 2, -10, 4, 430, yard).addComponent(Graphics);
      g.strokeColor = this.hex('#ffffff', 110); g.lineWidth = 3;
      for (let y = -210; y < 200; y += 44) { g.moveTo(0, y); g.lineTo(0, y + 24); g.stroke(); }
      queue.slice(0, 5).forEach((busId, depth) => {
        const bus = level.buses.find((b) => b.id === busId)!;
        const y = 138 - depth * 86;
        const w = Math.min(132, laneW - 14) - depth * 6;
        const node = this.drawBus(yard, x, y, w, 78 - depth * 4, bus.color,
          depth === 0 ? `${COLORS[bus.color].name}·${bus.capacity}座` : `${bus.capacity}座`, depth > 0);
        if (depth === 0 && accessible.has(busId)) {
          if (this.hintBusId === busId) {
            this.hintNode = node;
            const ring = this.makeNode('HintRing', x, y, w + 16, 92, yard);
            const rg = ring.addComponent(Graphics);
            rg.strokeColor = this.hex('#ffcf3f'); rg.lineWidth = 6;
            rg.roundRect(-(w + 16) / 2, -46, w + 16, 92, 20); rg.stroke();
          }
          node.on(Node.EventType.TOUCH_END, () => this.chooseBus(busId), this);
        }
      });
      if (queue.length > 5) this.text(yard, `后面还有 ${queue.length - 5} 辆`, x, -222, 17, '#dbe7f5', laneW, 30);
      if (queue.length === 0) this.text(yard, '空车道', x, 120, 18, '#b9c9dc', laneW, 32);
    });
    // 状态与按钮（message 在 render 后写入，不会被默认文案覆盖）
    const defaultMsg = s.status === 'won' ? '全部乘客安全上车！'
      : s.status === 'failed' ? '停车位堵死了，撤销一步或重玩本关'
      : s.queue.length > 0 ? `队首是${COLORS[s.queue[0]].name}乘客，调度车辆进停车位接人` : '';
    this.statusLabel = this.text(this.root, message ?? defaultMsg, 0, -472, 21, '#14406e', 660, 42);
    this.button('撤销', -248, -548, 150, '#2188dc', () => this.doUndo());
    this.button('提示', -82, -548, 150, '#9552d9', () => this.doHint());
    this.button('重玩', 84, -548, 150, '#27b75b', () => { this.state = restart(this.state); this.hintBusId = null; this.winRewarded = false; this.render('本关已重置'); this.saveAll(); });
    this.button('选关', 250, -548, 150, '#e08a00', () => { this.showLevels = true; this.render(); });
    this.button('玩法', -292, -618, 104, '#5b7fa6', () => { this.showTutorial = true; this.render(); });
    this.text(this.root, `步数 ${s.moves} · 已发车 ${s.departed}/${level.buses.length}`, 60, -618, 18, '#14406e', 460, 34);

    if (s.status === 'won') this.renderWinDialog();
    else if (s.status === 'failed') this.renderFailDialog();
    if (this.paused) this.renderPauseDialog();
    if (this.showLevels) this.renderLevelSelect();
    if (this.showTutorial) this.renderTutorial();
  }
  private overlay(): Node {
    const n = this.makeNode('Overlay', 0, 0, 720, 1280);
    const g = n.addComponent(Graphics);
    g.fillColor = this.hex('#10233a', 165); g.rect(-360, -640, 720, 1280); g.fill();
    n.on(Node.EventType.TOUCH_END, () => undefined, this);
    return n;
  }
  private dialog(title: string, body: string): Node {
    const ov = this.overlay();
    const box = this.panel('Dialog', 0, 30, 600, 520, '#ffffff', '#2378c9', 30, ov);
    this.text(box, title, 0, 198, 38, '#145b9e', 540, 56);
    this.text(box, body, 0, 92, 23, '#33526e', 520, 150);
    return box;
  }
  private renderWinDialog(): void {
    const s = this.state;
    if (!this.winRewarded) {
      this.winRewarded = true;
      const stars = starsFor(s);
      const prev = this.progress.stars[String(s.level.id)] ?? 0;
      this.progress.stars[String(s.level.id)] = Math.max(prev, stars);
      this.progress.coins += coinsFor(s);
      this.progress.unlocked = Math.max(this.progress.unlocked, Math.min(50, s.level.id + 1));
      this.saveAll();
      this.playSound('win'); this.adapter.vibrate('medium'); this.confetti();
    }
    const stars = starsFor(s);
    const starText = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    if (s.level.id === 50) {
      const totalStars = Object.values(this.progress.stars).reduce((a, b) => a + b, 0);
      const box = this.dialog('全部通关！', `你完成了 50 关公交车排序挑战\n${starText}\n累计星星 ${totalStars}/150 · 金币 ${this.progress.coins}`);
      this.button('再玩一遍', -140, -120, 240, '#27b75b', () => this.startLevel(0), box);
      this.button('分享战绩', 140, -120, 240, '#2378c9', () => {
        if (!this.adapter.share(`我通关了《公交车停车排序》50关，拿到${totalStars}颗星！`)) this.render('当前环境不支持分享');
      }, box);
      this.button('选关重玩', 0, -216, 240, '#e08a00', () => { this.showLevels = true; this.render(); }, box);
      return;
    }
    const box = this.dialog('通关成功！', `${starText}\n步数 ${s.moves} · 撤销 ${s.undos} · 提示 ${s.hints}\n奖励金币 ${coinsFor(s)}`);
    this.button('下一关', -140, -120, 240, '#27b75b', () => this.startLevel(this.levelIndex + 1), box);
    this.button('重玩本关', 140, -120, 240, '#5b7fa6', () => this.startLevel(this.levelIndex), box);
    this.button('选关', 0, -216, 240, '#e08a00', () => { this.showLevels = true; this.render(); }, box);
  }
  private renderFailDialog(): void {
    const box = this.dialog('停车位堵死了', '停车位已满，队首乘客没有匹配的车辆。\n撤销一步换个调度顺序，或重玩本关。');
    this.button('撤销一步', -140, -120, 240, '#2188dc', () => this.doUndo(), box);
    this.button('重玩本关', 140, -120, 240, '#27b75b', () => { this.state = restart(this.state); this.winRewarded = false; this.render('本关已重置'); this.saveAll(); }, box);
    this.button('看广告加车位', 0, -216, 300, '#9552d9', () => { void this.rescueWithAd(); }, box);
  }
  private async rescueWithAd(): Promise<void> {
    const result = await this.ads.showRewarded();
    if (result.ok && result.ended) {
      // 本关临时 +1 停车位并恢复可玩
      this.state.level = { ...this.state.level, maxParking: this.state.level.maxParking + 1 };
      this.state.status = 'playing';
      this.render('已增加一个临时停车位，继续调度！');
      this.saveAll();
    } else if (!result.ok && result.reason === 'not_configured') {
      this.render('广告位尚未配置，无法使用此救援');
    } else {
      this.render('广告未完整观看，未获得车位');
    }
  }
  private renderPauseDialog(): void {
    const box = this.dialog('已暂停', `第 ${this.state.level.id} 关 · 已上车 ${this.state.boarded}/${this.state.level.passengers.length}`);
    this.button('继续游戏', 0, -60, 280, '#27b75b', () => { this.paused = false; this.render(); }, box);
    this.button('重玩本关', 0, -156, 280, '#5b7fa6', () => { this.paused = false; this.state = restart(this.state); this.winRewarded = false; this.render('本关已重置'); this.saveAll(); }, box);
    this.button('选择关卡', 0, -252, 280, '#e08a00', () => { this.paused = false; this.showLevels = true; this.render(); }, box);
  }
  private renderLevelSelect(): void {
    const ov = this.overlay();
    const box = this.panel('LevelSelect', 0, 0, 660, 1060, '#ffffff', '#2378c9', 28, ov);
    this.text(box, '选择关卡', 0, 470, 36, '#145b9e', 500, 54);
    for (let i = 0; i < 50; i++) {
      const col = i % 5; const row = Math.floor(i / 5);
      const x = -256 + col * 128; const y = 392 - row * 84;
      const unlocked = i + 1 <= this.progress.unlocked;
      const stars = this.progress.stars[String(i + 1)] ?? 0;
      const label = unlocked ? `${i + 1}${stars ? ' ' + '★'.repeat(stars) : ''}` : '锁';
      const btn = this.panel(`Level-${i + 1}`, x, y, 112, 68, unlocked ? (i === this.levelIndex ? '#e08a00' : '#2378c9') : '#aeb9c6', '#ffffff', 16, box);
      this.text(btn, label, 0, 0, 22, '#ffffff', 104, 44);
      if (unlocked) btn.on(Node.EventType.TOUCH_END, () => { this.playSound('click'); this.startLevel(i); }, this);
    }
    this.button('关闭', 0, -478, 220, '#5b7fa6', () => { this.showLevels = false; this.render(); }, box);
  }
  private renderTutorial(): void {
    const box = this.dialog('玩法说明',
      '1. 点每条车道最前面的车，开进停车位\n2. 队首乘客会自动上同色车，坐满发车\n3. 停车位有限，堵满又接不到队首就失败\n提前把后面的车调出来，才是排序高手！');
    this.button('开始游戏', 0, -150, 280, '#27b75b', () => {
      this.showTutorial = false;
      this.progress.tutorialSeen = true;
      this.saveAll(); this.render();
    }, box);
  }
  private confetti(): void {
    const colors = COLORS.map((c) => c.hex);
    for (let i = 0; i < 36; i++) {
      const n = this.makeNode('Confetti', -320 + Math.random() * 640, 560 + Math.random() * 80, 14, 20);
      const g = n.addComponent(Graphics);
      g.fillColor = this.hex(colors[i % colors.length]);
      g.roundRect(-7, -10, 14, 20, 3); g.fill();
      const opacity = n.addComponent(UIOpacity);
      tween(n).by(1.4 + Math.random() * 0.8, { position: new Vec3((Math.random() - 0.5) * 160, -980, 0), angle: (Math.random() - 0.5) * 540 }).start();
      tween(opacity).delay(1.2).to(0.8, { opacity: 0 }).start();
    }
  }

  // ---------- 操作 ----------
  private chooseBus(busId: string): void {
    if (this.paused || this.showTutorial || this.showLevels) return;
    const beforeDeparted = this.state.departed;
    const result = dispatchBus(this.state, busId);
    if (!result.ok) {
      this.playSound('fail'); this.adapter.vibrate('light');
      this.render(result.reason ?? '无法调度这辆车');
      return;
    }
    this.hintBusId = null;
    if (this.state.departed > beforeDeparted) this.playSound('depart');
    else if (result.taken > 0) this.playSound('board');
    else this.playSound('click');
    if (result.status === 'failed') { this.playSound('fail'); this.adapter.vibrate('heavy'); }
    const msg = result.status === 'won' ? '全部乘客安全上车！'
      : result.status === 'failed' ? '停车位堵死了，撤销一步或重玩本关'
      : result.taken > 0 ? `成功接走 ${result.taken} 位乘客` : '车辆已进停车位，等待队首乘客';
    this.render(msg);
    this.saveAll();
  }
  private doUndo(): void {
    if (undo(this.state)) {
      this.hintBusId = null; this.winRewarded = false;
      this.render('已撤销上一步');
    } else this.render('暂无可撤销操作');
    this.saveAll();
  }
  private doHint(): void {
    const hint = getHint(this.state);
    if (hint) {
      this.hintBusId = hint;
      const bus = this.state.level.buses.find((b) => b.id === hint);
      this.playSound('hint');
      this.render(bus ? `提示：把${COLORS[bus.color].name}车开进停车位（金圈）` : '提示已标出');
    } else this.render('当前局面无解，请撤销或重玩');
    this.saveAll();
  }

  // ---------- 音效（资源缺失时静默，不影响玩法） ----------
  private preloadSounds(): void {
    for (const name of ['click', 'board', 'depart', 'win', 'fail', 'hint']) {
      resources.load(`audio/${name}`, AudioClip, (err: Error | null, clip: AudioClip) => {
        if (!err && clip) this.clips.set(name, clip);
      });
    }
  }
  private playSound(name: string): void {
    const clip = this.clips.get(name);
    if (clip && this.audio) {
      try { this.audio.playOneShot(clip, 0.9); } catch { /* ignore */ }
    }
  }
}
