# 公交车停车排序 — Cocos Creator 源码迁移

目标：Cocos Creator 3.8.x，竖屏 720×1280，抖音小游戏。

## 首次打开
1. 使用官方 Cocos Creator 3.8.x 打开本目录。
2. 新建 2D 场景 `Main`，保存到 `assets/scenes/Main.scene`。
3. 在场景中创建 Canvas（UITransform 720×1280），将 `assets/scripts/BusJamGame.ts` 添加为 Canvas 组件。
4. 将 Main 设置为启动场景，在 Creator 预览中测试。

游戏 UI 由脚本运行时生成，不依赖外部贴图。`DouyinAdapter.ts` 封装了 tt 存档、生命周期和震动 API；激励视频只提供接口，必须使用开发者后台真实广告位 ID。

## 验证边界
当前已生成 Cocos Creator TypeScript 源码与适配层；本执行环境没有安装 Cocos Creator 或抖音开发者工具，因此 Creator 编译、抖音构建、真机 QA、广告接入、上传审核均未验证。不可将源码迁移完成误报为平台构建完成。
