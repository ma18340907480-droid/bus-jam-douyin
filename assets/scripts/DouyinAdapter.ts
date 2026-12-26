// 抖音小游戏 API 适配层。编辑器/浏览器预览自动回退到 localStorage 与空实现，
// 所有 tt 调用都做存在性检查与异常兜底，平台 API 缺失时游戏仍可运行。
declare const tt: any;

export interface SafeAreaInsets { top: number; bottom: number; left: number; right: number; }

export class DouyinAdapter {
  readonly isDouyin: boolean = typeof tt !== 'undefined';
  private showHandler: ((res: any) => void) | null = null;
  private hideHandler: (() => void) | null = null;
  private errorHandler: ((res: any) => void) | null = null;

  getStorage(key: string): any {
    try {
      if (this.isDouyin && tt.getStorageSync) {
        const v = tt.getStorageSync(key);
        return v === '' || v === undefined ? null : v;
      }
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  }
  setStorage(key: string, value: any): boolean {
    try {
      if (this.isDouyin && tt.setStorageSync) { tt.setStorageSync(key, value); return true; }
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch { return false; }
  }
  removeStorage(key: string): void {
    try {
      if (this.isDouyin && tt.removeStorageSync) tt.removeStorageSync(key);
      else localStorage.removeItem(key);
    } catch { /* ignore */ }
  }

  onShow(fn: (res: any) => void): void {
    this.showHandler = fn;
    try { if (this.isDouyin && tt.onShow) tt.onShow(fn); } catch { /* ignore */ }
  }
  onHide(fn: () => void): void {
    this.hideHandler = fn;
    try { if (this.isDouyin && tt.onHide) tt.onHide(fn); } catch { /* ignore */ }
  }
  onError(fn: (res: any) => void): void {
    this.errorHandler = fn;
    try { if (this.isDouyin && tt.onError) tt.onError(fn); } catch { /* ignore */ }
  }
  offLifecycle(): void {
    if (!this.isDouyin) return;
    try {
      if (this.showHandler && tt.offShow) tt.offShow(this.showHandler);
      if (this.hideHandler && tt.offHide) tt.offHide(this.hideHandler);
      if (this.errorHandler && tt.offError) tt.offError(this.errorHandler);
    } catch { /* ignore */ }
    this.showHandler = this.hideHandler = this.errorHandler = null;
  }

  vibrate(type: 'light' | 'medium' | 'heavy' = 'light'): void {
    try { if (this.isDouyin && tt.vibrateShort) tt.vibrateShort({ type }); } catch { /* ignore */ }
  }
  showToast(title: string): void {
    try { if (this.isDouyin && tt.showToast) tt.showToast({ title, icon: 'none' }); } catch { /* ignore */ }
  }
  /** 安全区（设计分辨率 720x1280 下的近似内边距，拿不到时返回 0） */
  getSafeAreaInsets(): SafeAreaInsets {
    const zero = { top: 0, bottom: 0, left: 0, right: 0 };
    try {
      if (!this.isDouyin) return zero;
      const info = (tt.getWindowInfo ? tt.getWindowInfo() : tt.getSystemInfoSync?.()) as any;
      if (!info || !info.safeArea || !info.windowWidth || !info.windowHeight) return zero;
      const sx = 720 / info.windowWidth;
      const sy = 1280 / info.windowHeight;
      const sa = info.safeArea;
      return {
        top: Math.max(0, Math.round(sa.top * sy)),
        bottom: Math.max(0, Math.round((info.windowHeight - sa.bottom) * sy)),
        left: Math.max(0, Math.round(sa.left * sx)),
        right: Math.max(0, Math.round((info.windowWidth - sa.right) * sx)),
      };
    } catch { return zero; }
  }
  getNetworkType(): Promise<string> {
    return new Promise((resolve) => {
      try {
        if (this.isDouyin && tt.getNetworkType) {
          tt.getNetworkType({ success: (r: any) => resolve(r?.networkType ?? 'unknown'), fail: () => resolve('unknown') });
        } else resolve(typeof navigator !== 'undefined' && navigator.onLine === false ? 'none' : 'unknown');
      } catch { resolve('unknown'); }
    });
  }
  share(title: string): boolean {
    try {
      if (this.isDouyin && tt.shareAppMessage) { tt.shareAppMessage({ title }); return true; }
    } catch { /* ignore */ }
    return false;
  }
  /** 激励视频广告对象；adUnitId 为空或非抖音环境返回 null（绝不伪造广告位） */
  createRewardedVideoAd(adUnitId: string): any {
    try {
      if (!this.isDouyin || !adUnitId || !tt.createRewardedVideoAd) return null;
      return tt.createRewardedVideoAd({ adUnitId });
    } catch { return null; }
  }
  createInterstitialAd(adUnitId: string): any {
    try {
      if (!this.isDouyin || !adUnitId || !tt.createInterstitialAd) return null;
      return tt.createInterstitialAd({ adUnitId });
    } catch { return null; }
  }
}
