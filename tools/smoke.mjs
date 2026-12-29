// 发版冒烟（v1.2.2 单源码起，与鲸语同标准）：真实加载 build-vpm 分离
// 产物（game.html + assets/*.js|css|webp，相对路径经本地 http 服务），
// 两遍校验：
// 1) 老玩家存档种子（原生 JS 版 localStorage 'carnival-save-v1' 结构：
//    coins/joy/earned/plays/unlocked 对象/best/prizes emoji 计数/ach/last，
//    设备 id whack/pusher）载入后界面完整、15 台设备卡、版本号徽标、
//    老档金币原样显示、存档被迁移写回新格式，零报错——老档延续不重置；
// 2) 无存档新玩家看到初始乐园（150 金币、开放 3/15）。
// 任一不过 exit 非零，CI 不许带病打包。用法：node tools/smoke.mjs [产物目录]
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { JSDOM, VirtualConsole } from "jsdom";

const dist = process.argv[2] ?? "client/dist-vpm";
const info = JSON.parse(await readFile(join(dist, "build-info.json"), "utf8"));
console.log(`smoke: ${dist} v${info.version}，${info.files.length} files`);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".webp": "image/webp",
  ".json": "application/json",
  ".png": "image/png",
};
const server = createServer(async (req, res) => {
  try {
    const path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^\/+/, "");
    const data = await readFile(join(dist, path || "game.html"));
    res.writeHead(200, { "content-type": MIME[extname(path)] ?? "application/octet-stream" });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end("not found");
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;

const DEVICE_NAMES = [
  "旋转木马", "打地鼠", "射气球", "套圈", "抓娃娃", "投篮", "碰碰车",
  "打弹珠", "摩天轮", "推币机", "过山车", "水果机", "海盗船", "鬼屋", "城堡烟花秀",
];

async function loadPage(seedSave) {
  const errors = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => {
    // jsdom 不实现 canvas/audio 等宿主 API，这类噪声不算游戏报错
    if (!/Not implemented/.test(e.message)) errors.push(e.message);
  });
  const dom = await JSDOM.fromURL(`${base}/game.html`, {
    resources: "usable",
    runScripts: "dangerously",
    pretendToBeVisual: true,
    virtualConsole: vc,
    beforeParse(window) {
      window.addEventListener("error", (e) => errors.push(e.message));
      if (seedSave) window.localStorage.setItem("carnival-save-v1", JSON.stringify(seedSave));
      window.HTMLCanvasElement.prototype.getContext = () => null;
      window.scrollTo = () => {};
      if (!window.matchMedia)
        window.matchMedia = () => ({ matches: false, addEventListener() {}, addListener() {} });
    },
  });
  // 等 React 挂载+存档载入完成（15 张设备卡出现）
  const deadline = Date.now() + 15000;
  let cards = [];
  while (Date.now() < deadline) {
    cards = [...dom.window.document.querySelectorAll("article")];
    if (cards.length >= 15) break;
    await new Promise((r) => setTimeout(r, 250));
  }
  await new Promise((r) => setTimeout(r, 1000)); // 让载入落盘完成
  const buttons = [...dom.window.document.querySelectorAll("button")];
  const text = dom.window.document.body.textContent ?? "";
  const empty = buttons.filter((b) => !b.textContent.trim() && !b.getAttribute("aria-label"));
  const stored = dom.window.localStorage.getItem("carnival-save-v1");
  const result = {
    errors,
    cardCount: cards.length,
    buttonCount: buttons.length,
    emptyCount: empty.length,
    text,
    stored: stored ? JSON.parse(stored) : null,
  };
  dom.window.close();
  return result;
}

const problems = [];
// 原生 JS 老档：whack/pusher 旧 id、prizes 按 emoji 计数、ach 旧 id、
// last 刚过不久（<5 分钟不触发离线收益，金币数可精确断言）
const oldSave = {
  v: 1, coins: 4321, joy: 800, earned: 5000, plays: 42,
  unlocked: { carousel: 1, whack: 1, balloon: 1, ring: 1, pusher: 1 },
  best: { whack: 33 },
  prizes: { "🧸": 2, "🐳": 1 },
  ach: { p10: 1 },
  last: Date.now() - 60_000,
};
const veteran = await loadPage(oldSave);
console.log(`老存档: cards=${veteran.cardCount} buttons=${veteran.buttonCount} empty=${veteran.emptyCount} errors=${veteran.errors.length}`);
if (veteran.errors.length) problems.push(`老存档载入报错: ${veteran.errors.join(" | ")}`);
if (veteran.cardCount !== 15) problems.push(`设备卡应为 15 张，实际 ${veteran.cardCount}`);
for (const name of DEVICE_NAMES) {
  if (!veteran.text.includes(name)) problems.push(`界面缺设备「${name}」`);
}
if (veteran.emptyCount > 0) problems.push(`老存档界面有 ${veteran.emptyCount} 个无标签按钮`);
if (!veteran.text.includes(`v${info.version}`)) problems.push(`界面找不到版本号徽标 v${info.version}`);
if (!veteran.text.includes("4321")) problems.push("老存档金币 4321 未显示，存档可能被重置");
if (!veteran.text.includes("已开放 5/15")) problems.push("老存档解锁数 5/15 未显示（whack/pusher 迁移可能失败）");
if (!veteran.text.includes("2/10")) problems.push("老存档收藏 2/10 未显示（prizes emoji 迁移可能失败）");
const migrated = veteran.stored;
if (!migrated || !Array.isArray(migrated.unlocked) ||
    !migrated.unlocked.includes("mole") || !migrated.unlocked.includes("coinpusher")) {
  problems.push("载入后存档未迁移写回新格式（unlocked 应含 mole/coinpusher）");
} else if (migrated.coins !== 4321) {
  problems.push(`迁移写回金币应为 4321，实际 ${migrated.coins}`);
}

const fresh = await loadPage(null);
console.log(`新玩家: cards=${fresh.cardCount} buttons=${fresh.buttonCount} empty=${fresh.emptyCount} errors=${fresh.errors.length}`);
if (fresh.errors.length) problems.push(`新玩家载入报错: ${fresh.errors.join(" | ")}`);
if (fresh.cardCount !== 15) problems.push(`新玩家设备卡应为 15 张，实际 ${fresh.cardCount}`);
if (!fresh.text.includes("已开放 3/15")) problems.push("新玩家未看到初始开放 3/15");
if (!fresh.text.includes("150")) problems.push("新玩家初始金币 150 未显示");

server.close();
if (problems.length) {
  for (const p of problems) console.error(`smoke 失败: ${p}`);
  process.exit(1);
}
console.log("smoke 全过：老档迁移延续、15 设备卡、版本徽标、零报错、按钮有标签");
