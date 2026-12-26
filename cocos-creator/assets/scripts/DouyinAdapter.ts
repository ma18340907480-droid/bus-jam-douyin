// 抖音小游戏 API 适配层；浏览器/编辑器预览使用 localStorage 回退。
declare const tt: any;
export class DouyinAdapter {
  private isDouyin = typeof tt !== 'undefined';
  private showHandler?: () => void;
  private hideHandler?: () => void;
  getStorage(key: string): any {
    try { if (this.isDouyin) return tt.getStorageSync(key); const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : null; } catch { return null; }
  }
  setStorage(key: string, value: any): void {
    try { if (this.isDouyin) tt.setStorageSync(key, value); else localStorage.setItem(key, JSON.stringify(value)); } catch {}
  }
  onShow(fn: () => void): void { this.showHandler = fn; if (this.isDouyin && tt.onShow) tt.onShow(fn); }
  onHide(fn: () => void): void { this.hideHandler = fn; if (this.isDouyin && tt.onHide) tt.onHide(fn); }
  offLifecycle(): void {
    if (!this.isDouyin) return;
    if (this.showHandler && tt.offShow) tt.offShow(this.showHandler);
    if (this.hideHandler && tt.offHide) tt.offHide(this.hideHandler);
  }
  vibrate(): void { if (this.isDouyin && tt.vibrateShort) tt.vibrateShort({ type: 'light' }); }
  createRewardedVideoAd(adUnitId: string): any {
    if (!this.isDouyin || !adUnitId || !tt.createRewardedVideoAd) return null;
    return tt.createRewardedVideoAd({ adUnitId });
  }
}
