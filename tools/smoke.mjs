// 发版冒烟（v1.2.2 单源码起，与鲸语同标准）：真实加载 build-vpm 分离
// 产物（game.html + assets/*.js|css|webp，相对路径经本地 http 服务），
// 两遍校验：
// 1) 老玩家存档种子（原生 JS 版 localStorage 'carnival-save-v1' 结构：
//    coins/joy/earned/plays/unlocked 对象/best/prizes emoji 计数/ach/last，
//    设备 id whack/pusher）载入后界面完整、15 台设备卡、版本号徽标、
//    老档金币原样显示、存档被迁移写回新格式，零报错——老档延续不重置；
// 2) 无存档新玩家看到初始乐园（150 金币、开放 3/15）；
// 3) v1.3.0：版本断言、新成就与 6 台乘坐设施玩法文案在场，鬼屋真点击
//    宝藏能收集（手电探险可玩性回归）。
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
if (info.version !== "1.3.0") problems.push(`build-info 版本应为 1.3.0，实际 ${info.version}`);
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

for (const name of ["节拍大师", "过山车车神", "鬼屋探险家", "烟花指挥官", "全园游乐王"]) {
  if (!veteran.text.includes(name)) problems.push(`界面缺新成就「${name}」`);
}
for (const hint of ["节拍圈收缩时点击", "星星进取景框时拍照", "左右变道躲障碍", "摆动指针进绿色区", "手电找宝藏", "看准时机发射烟花"]) {
  if (!veteran.text.includes(hint)) problems.push(`界面缺乘坐设施玩法说明「${hint}」`);
}
if (!migrated || typeof migrated.stats !== "object" || migrated.stats === null) {
  problems.push("迁移写回存档缺 stats 字段（v1.3.0 玩法统计）");
}

const fresh = await loadPage(null);
console.log(`新玩家: cards=${fresh.cardCount} buttons=${fresh.buttonCount} empty=${fresh.emptyCount} errors=${fresh.errors.length}`);
if (fresh.errors.length) problems.push(`新玩家载入报错: ${fresh.errors.join(" | ")}`);
if (fresh.cardCount !== 15) problems.push(`新玩家设备卡应为 15 张，实际 ${fresh.cardCount}`);
if (!fresh.text.includes("已开放 3/15")) problems.push("新玩家未看到初始开放 3/15");
if (!fresh.text.includes("150")) problems.push("新玩家初始金币 150 未显示");

// 鬼屋可玩性：富存档解锁全部，点开鬼屋买票，逐个点宝藏（先 pointerdown
// 移手电照亮、再 click 收集），断言宝藏计数增长且零报错
{
  const errors = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => { if (!/Not implemented/.test(e.message)) errors.push(e.message); });
  const rich = {
    rev: 1, coins: 99999, joy: 0, earned: 0, plays: 0, rides: 0, rewardedLevel: 1,
    unlocked: ["carousel","mole","balloon","ring","claw","basket","bumper","pinball","ferris","coinpusher","coaster","fruit","pirate","haunted","castle"],
    best: {}, collection: [], achievements: [], stats: {}, lastSeen: Date.now(), muted: true,
  };
  const dom = await JSDOM.fromURL(`${base}/game.html`, {
    resources: "usable", runScripts: "dangerously", pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(window) {
      window.addEventListener("error", (e) => errors.push(e.message));
      window.localStorage.setItem("carnival-save-v1", JSON.stringify(rich));
      window.HTMLCanvasElement.prototype.getContext = () => null;
      window.scrollTo = () => {};
      if (!window.matchMedia)
        window.matchMedia = () => ({ matches: false, addEventListener() {}, addListener() {} });
    },
  });
  const doc = dom.window.document;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const deadline = Date.now() + 15000;
  while (doc.querySelectorAll("article").length < 15 && Date.now() < deadline) await wait(250);
  const rideButtons = [...doc.querySelectorAll("button")].filter((b) => b.textContent.includes("乘坐游玩"));
  rideButtons[4]?.click(); // 鬼屋是第 5 台乘坐设施
  await wait(400);
  const buy = [...doc.querySelectorAll("button")].find((b) => b.textContent.includes("买票乘坐"));
  if (!buy) problems.push("鬼屋弹窗缺买票按钮");
  buy?.click();
  await wait(500);
  for (const name of ["宝藏蓝宝石", "宝藏小皇冠", "宝藏金钥匙", "宝藏珍珠链", "宝藏古董花瓶"]) {
    const btn = [...doc.querySelectorAll("button")].find((b) => b.getAttribute("aria-label") === name);
    if (!btn) { problems.push(`鬼屋缺宝藏按钮「${name}」`); continue; }
    btn.dispatchEvent(new dom.window.MouseEvent("pointerdown", { bubbles: true, clientX: 180, clientY: 300 }));
    await wait(250);
    btn.click();
    await wait(250);
  }
  const text = doc.body.textContent ?? "";
  console.log(`鬼屋试玩: errors=${errors.length} 结算=${/找齐全部宝藏|收获满满|摸到几件/.test(text)}`);
  if (errors.length) problems.push(`鬼屋试玩报错: ${errors.join(" | ")}`);
  if (!text.includes("找齐全部宝藏")) problems.push("鬼屋点齐 5 件宝藏未触发找齐结算");
  dom.window.close();
}

server.close();
if (problems.length) {
  for (const p of problems) console.error(`smoke 失败: ${p}`);
  process.exit(1);
}
console.log("smoke 全过：v1.3.0、老档迁移延续、15 设备卡、新成就、鬼屋可玩、零报错、按钮有标签");
