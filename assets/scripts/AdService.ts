// 广告接口预留：真实广告位 ID 必须由开发者在抖音开放平台创建后填入，
// 本仓库不内置任何虚假 ID。ID 为空时所有广告调用返回 not_configured，
// 游戏内对应奖励按钮会提示“广告位未配置”，不影响核心玩法。
import { DouyinAdapter } from './DouyinAdapter';

export const AD_CONFIG = {
  rewardedVideoAdUnitId: '', // TODO(上线前): 填入抖音开放平台激励视频广告位 ID
  interstitialAdUnitId: '', // TODO(上线前): 填入插屏广告位 ID（可选）
};

export type AdResult =
  | { ok: true; ended: boolean }
  | { ok: false; reason: 'not_configured' | 'not_douyin' | 'load_failed' | 'show_failed' };

export class AdService {
  private adapter: DouyinAdapter;
  private rewarded: any = null;
  constructor(adapter: DouyinAdapter) { this.adapter = adapter; }

  get rewardedConfigured(): boolean { return !!AD_CONFIG.rewardedVideoAdUnitId; }

  /** 播放激励视频；只有完整看完（isEnded）才应发放奖励 */
  showRewarded(): Promise<AdResult> {
    if (!AD_CONFIG.rewardedVideoAdUnitId) return Promise.resolve({ ok: false, reason: 'not_configured' });
    if (!this.adapter.isDouyin) return Promise.resolve({ ok: false, reason: 'not_douyin' });
    if (!this.rewarded) this.rewarded = this.adapter.createRewardedVideoAd(AD_CONFIG.rewardedVideoAdUnitId);
    const ad = this.rewarded;
    if (!ad) return Promise.resolve({ ok: false, reason: 'not_douyin' });
    return new Promise((resolve) => {
      let settled = false;
      const done = (r: AdResult) => { if (!settled) { settled = true; cleanup(); resolve(r); } };
      const onClose = (res: any) => done({ ok: true, ended: !!(res && res.isEnded) });
      const onError = () => done({ ok: false, reason: 'load_failed' });
      const cleanup = () => {
        try { ad.offClose?.(onClose); ad.offError?.(onError); } catch { /* ignore */ }
      };
      try {
        ad.onClose?.(onClose);
        ad.onError?.(onError);
        const p = ad.show?.();
        if (p && p.catch) p.catch(() => {
          // 展示失败时尝试重新加载一次（平台推荐流程）
          const lp = ad.load?.();
          if (lp && lp.then) lp.then(() => ad.show?.()).catch(() => done({ ok: false, reason: 'show_failed' }));
          else done({ ok: false, reason: 'show_failed' });
        });
      } catch { done({ ok: false, reason: 'show_failed' }); }
    });
  }

  showInterstitial(): Promise<AdResult> {
    if (!AD_CONFIG.interstitialAdUnitId) return Promise.resolve({ ok: false, reason: 'not_configured' });
    if (!this.adapter.isDouyin) return Promise.resolve({ ok: false, reason: 'not_douyin' });
    const ad = this.adapter.createInterstitialAd(AD_CONFIG.interstitialAdUnitId);
    if (!ad) return Promise.resolve({ ok: false, reason: 'not_douyin' });
    return new Promise((resolve) => {
      try {
        const p = ad.show?.();
        if (p && p.then) p.then(() => resolve({ ok: true, ended: true })).catch(() => resolve({ ok: false, reason: 'show_failed' }));
        else resolve({ ok: true, ended: true });
      } catch { resolve({ ok: false, reason: 'show_failed' }); }
    });
  }
}
