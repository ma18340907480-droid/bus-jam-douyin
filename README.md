# 公交车停车排序（抖音小游戏）

Cocos Creator 3.8.x + TypeScript，竖屏 720×1280，50 关。

## 玩法
车辆停在多条车道中，只有每条车道最前面的车可点。点击后车辆进入有限停车位，
队首乘客自动登上颜色匹配的已停车辆，坐满自动发车腾位。停车位堵满且接不到
队首乘客即失败——调度顺序就是核心博弈。支持撤销、求解器提示、重玩、暂停、
选关、星级/金币、局内进度存档恢复、新手引导。

## 目录
- `assets/scenes/Main.scene` 主场景（Canvas + 相机 + BusJamGame 脚本）
- `assets/scripts/BusJamGame.ts` 代码驱动 UI（站台/停车位/车道/弹窗/动画/音效）
- `assets/scripts/core/GameCore.ts` 纯逻辑：关卡生成、规则、求解器、存档校验（Node 可测）
- `assets/scripts/DouyinAdapter.ts` 抖音 tt API 适配（存档/生命周期/安全区/震动/分享/网络）
- `assets/scripts/AdService.ts` 广告接口预留（无虚假 ID，未配置时明确返回 not_configured）
- `assets/resources/` 程序化生成的卡通素材与音效（`tools/generate_assets.py` 可复现）
- `tests/` 自动化测试；`tools/verify-levels.mjs` 50 关验证
- `legacy-web/` v0.2 网页版（仅作参考，不随小游戏发布）
- `docs/` 审计报告、50 关验证报告、交付说明、抖音 QA 清单

## 本地验证（无需 Creator）
```bash
npm test                  # 15 项自动化测试
npm run verify:levels     # 50 关可解性 + 解路径实跑
python3 tools/generate_assets.py   # 重新生成素材/音效
```

## 在 Cocos Creator 中打开
1. 用 Cocos Creator 3.8.x 打开本目录（项目根目录）。
2. 双击 `assets/scenes/Main.scene`；若脚本组件未自动挂载，选中 Canvas 节点，
   在 Inspector 中 Add Component → 搜索 `BusJamGame` 手动挂载一次并保存场景
   （手写场景的脚本引用在个别 Creator 版本会被导入器丢弃，手动挂载后即固化）。
3. 预览运行；构建平台选择「抖音小游戏」，填入自己的 AppID 后构建。
4. 广告：上线前在 `assets/scripts/AdService.ts` 的 `AD_CONFIG` 填入
   抖音开放平台创建的真实广告位 ID。

## 状态
见 `docs/DELIVERY.md` 的 12 项状态表。未经批准不提交审核、不发布。
