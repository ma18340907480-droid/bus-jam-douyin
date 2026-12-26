# 交付说明（v0.3）

- 仓库：https://github.com/ma18340907480-droid/bus-jam-douyin （公开）
- 分支：feat/v0.3-formal-build（main 为 v0.2 原包基线 edf56db，未改动）
- 代码提交 HEAD：9e126900435c37e63224f83d9eb5b11675b39da4
- 源码包（git archive 该提交）：bus-jam-v0.3-source.zip
  SHA256 b7e65e6d4474d0d5fe824ec04cd22100154fa81544a7f15338c7c677ecd785bb
- 原包 bus-jam-douyin-v0.2-cocos-source.zip 只读保留，未覆盖
  SHA256 d8e575885e184e89313212db72f22ed55de0321a4abfde781eec594b63688f83

## 完成内容
1. 玩法重构：车道前车可点 → 进有限停车位 → 队首自动上车 → 坐满发车；
   满位无匹配判负。撤销/求解器提示/重玩/暂停/选关/星级金币/新手引导齐全。
2. 50 关递进生成（车辆 5→16、颜色 3→6、车道 3→5、停车位 4→3），
   求解器程序化验证 50/50 可解且解路径实跑通关；46/50 关存在堵死走法。
3. Cocos Creator 3.8.x 工程：Main.scene（Canvas 竖屏 720×1280 + 相机 + 脚本）、
   全部 .meta、tsconfig、settings、代码驱动卡通 UI（站台/停车位/车道/弹窗）。
4. 程序化素材：6 色公交/乘客、星星、金币、图标、6 种合成音效（无第三方素材）。
5. 抖音适配：tt 存档/生命周期/安全区/震动/分享/网络/错误监听；
   广告服务完整回调，广告位 ID 留空待填真实值，不伪造。
6. 测试：npm test 15/15；50 关验证报告 docs/levels-verification.txt；
   审计报告 docs/AUDIT-v0.2.md。

## 12 项状态
| 状态 | 结果 |
|---|---|
| SOURCE_COMPLETE | 是 |
| CREATOR_OPENED | NOT_VERIFIED（本机无 Creator GUI） |
| COMPILE_PASSED | NOT_VERIFIED（仅 tsc strict + 类型桩通过，非引擎编译） |
| GAMEPLAY_TEST_PASSED | 是（核心逻辑自动化测试 15/15；真机手感未验） |
| LEVELS_VERIFIED | 是（50/50 求解器验证 + 实跑） |
| DOUYIN_PREVIEW_PASSED | NOT_VERIFIED |
| DEVICE_TEST_PASSED | NOT_VERIFIED |
| BUILD_PASSED | NOT_VERIFIED（无抖音构建产物） |
| UPLOAD_READY | 否（待 Creator 打开确认 + AppID/广告位 + 真机） |
| SUBMITTED | 否（未经批准不提交） |
| APPROVED | 否 |
| PUBLISHED | 否 |

## 用户侧下一步（在自己电脑上）
1. Cocos Creator 3.8.x 打开工程根目录，双击 assets/scenes/Main.scene；
   若 BusJamGame 组件未挂载，选中 Canvas → Add Component 搜索 BusJamGame 挂载并保存。
2. 预览试玩几关，反馈手感/遮挡/难度。
3. 构建平台选「抖音小游戏」，填自己的 AppID；广告位在抖音开放平台创建后
   填入 assets/scripts/AdService.ts 的 AD_CONFIG。
4. 抖音开发者工具预览 + 真机测试（清单见 docs/DOUYIN_QA.md），
   结果回传后我再修兼容问题；提交审核前需你明确批准。
