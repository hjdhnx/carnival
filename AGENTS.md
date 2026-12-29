# AGENTS.md — 嘉年华维护手册

给接手维护的 AI（未来的我）：先读本文件 + README.md，即可恢复上下文。

## 架构

- `client/` — 单一 React 源码（v1.2.2 起与鲸语同架构）：App/arcade/fruit/minigames/rides UI（rides=6 台乘坐设施可玩玩法，v1.3.0）、`game.ts` 数据逻辑与 VERSION 单一源、`save-adapter.ts` 存档适配（空间后端/VPM localStorage `carnival-save-v1`，兼容原生老档迁移）、`assets/banner.webp` 横幅。构建静态分离产物同时供 Muse 空间与 VPM，禁止第二套 UI、禁止人工双边同步，旧原生 JS 已删除不要复活。15 个设备。
- `module/` — 影视＋/鲸落影视 VPM 模块工程（WebView 承载游戏页，存档 DOM Storage 本机保存，模块 ID `io.github.hjdhnx.carnival`）。
- `vodplus-sdk/` — 随仓 SDK（jar 以 base64 存，CI 还原）。
- `client/build-vpm.mjs` — Bun 构建分离产物进模块 assets（入口 game.html 相对路径、IIFE 经典脚本、引用自检）；`tools/smoke.mjs` jsdom 真实加载冒烟（老存档+新玩家）。
- 发布：GitHub CI（`.github/workflows/module.yml`）构建，产物 `carnival-v<版本>-any.vpm` 发 Release `module-v<版本>`；再更新鲸落插件市场 `hjdhnx/JLPlay-market` 的 `market/catalog.json` 中 carnival 条目（kind=vpm，真实 size/sha256）。Muse 空间版（slug jia-nian-hua）同步更新，存档保留。

## 铁律

1. **分离文件构建（主人 2026-12-29 定）**：VPM 游戏包以后一律做成 html/css/js/图片分离文件，入口 html 骨架用相对路径引用资源，**不要把美术 base64 内嵌拼成单 HTML**。理由：base64 膨胀约 33%、启动要解析大字符串、全图进内存；分离后包更小、启动快、图片懒加载。v1.2.1 分离拷贝落地，v1.2.2 起由 React 单源码构建分离产物；GamePage 全量解包（防路径穿越）、入口 game.html 路径不变保老存档。
2. 存档结构变更必须写迁移，禁止让老存档崩；设备总数变化时同步已开放计数与「全园开放」成就。
3. 本地 git 自由提交；推送免审批（主人 2026-12-29 授权，与鲸语同待遇）：用鲸语同一把 key（custom.github-jingyu 通道，2026-12-29 实测对 carnival permissions.push=true）推送：
   `PUSH_REPO=carnival python3 ~/workspace/custom-connectors/custom.github-jingyu/bin/push_jingyu.py ~/workspace/carnival "<提交信息>" <文件...>}`
   市场同步同理 `PUSH_REPO=JLPlay-market ... ~/workspace/jlplay-market ... market/catalog.json`。全程不找主人审批，攒批推送（一个版本一次）。workflow 文件该 key 推不了（无 workflows 权限时走浏览器网页编辑）。
4. Q 版卡通美术，短名字，Release 附件用英文文件名。
