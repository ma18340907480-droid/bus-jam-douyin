# v0.2 工程包审计报告

原包：bus-jam-douyin-v0.2-cocos-source.zip
SHA256：d8e575885e184e89313212db72f22ed55de0321a4abfde781eec594b63688f83（只读保留，未覆盖）

## 确认的问题与修复
| # | 问题 | 修复 |
|---|------|------|
| 1 | 玩法过浅：只能点与队首同色的车，maxParking 未启用，永不失败 | 重构为车道+停车位排序：仅车道前车可点，进停车位后队首自动上车，满位无匹配判负（46/50 关存在堵死走法） |
| 2 | Cocos 工程不完整：scenes 为空、无 Main 场景、无 .meta、无 tsconfig | 补齐 Main.scene（Canvas/相机/Widget/脚本）、全部 .meta、tsconfig、settings、package.json |
| 3 | 选车后先设状态文案再 render()，提示被默认文案覆盖 | render(message) 在重建后写入状态文案 |
| 4 | 第 50 关通关后重开第 50 关，无最终胜利界面 | 第 50 关通关显示全部通关界面（总星/金币/分享/再玩） |
| 5 | 存档只存关号，通关后 1.2 秒内退出重打本关 | 局内状态完整序列化存档，启动恢复；通关即时落盘解锁 |
| 6 | Web 版提示高亮被 draw() 立即擦除；存档 NaN 崩溃 | hintId 持久高亮；关号严格校验（legacy-web 已修，作参考） |
| 7 | isSolvable 只核对颜色段与车辆数，不核容量/乘客总数 | validateLevel 核对每色容量=乘客数、车道/容量合法性，并以求解器 DFS 独立判定可解 |
| 8 | 无音效/动画/暂停/新手引导/星级金币 | 全部补齐：合成音效 6 种、五彩纸屑/提示脉冲动画、暂停弹窗、玩法引导、星级金币结算 |
| 9 | 概念图 2.1MB 包内重复两份且未被使用 | 只保留一份至 docs/concept-art.png，不进游戏包；游戏素材改为程序化生成（合计 <100KB） |
| 10 | 抖音适配层只有存档/生命周期/震动/广告壳 | 补齐安全区、分享、网络状态、错误监听、Toast、存档删除；广告服务完整回调流程（ID 留空待填真实值） |
| 11 | UI 节点未设 UI_2D layer（代码驱动 UI 可能不渲染） | 所有动态节点显式设置 Layers.Enum.UI_2D |
| 12 | 私有方法 node() 与 Component.node 冲突 | 改名 makeNode（tsc strict 检查发现并修复） |

## 验证证据
- `npm test`：15/15 通过（50 关可解、解路径实跑、提示通关、堵死失败、撤销/重玩/存档/损坏存档等）
- `npm run verify:levels`：50/50 可解且实跑通关，报告见 docs/levels-verification.txt
- TypeScript strict 检查（cc 类型桩）：通过
- 场景 JSON 合法性：通过

## 未能验证（本机无对应环境）
Cocos Creator GUI 打开/编译、抖音开发者工具预览、真机测试、抖音构建——
均标 NOT_VERIFIED，操作步骤见 docs/DELIVERY.md。
