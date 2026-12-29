// 嘉年华数据：设备、奖品、成就、存档形状、WebAudio 音效
//
// 单源码双产物（v1.2.2 起，与《鲸语》同架构）：React 源码只有一份，
// 构建出的静态产物（html/css/js/img 分离文件）同时供 Muse 空间托管与
// VPM 模块打包。版本号单一源在此，空间徽标与 VPM build-info 都读它，
// 改版只改这一处。存档落点差异收敛到 save-adapter.ts（空间=后端 DB，
// VPM=localStorage 老 key），App 不 import 空间 SDK。

export const VERSION = "1.3.0";

export type DeviceKind = "ride" | "game";

export interface Device {
  id: string;
  name: string;
  emoji: string;
  kind: DeviceKind;
  unlockCost: number; // 0 = 初始开放
  ticket: number; // 乘坐票价（game 为 0，免费玩）
  joy: number; // 乘坐欢乐值（game 按成绩给）
  desc: string;
  anim: string; // 乘坐动画 class
  events: string[]; // 乘坐随机事件文案
}

export const DEVICES: Device[] = [
  {
    id: "carousel", name: "旋转木马", emoji: "🎠", kind: "ride",
    unlockCost: 0, ticket: 5, joy: 10, anim: "anim-ride-bounce",
    desc: "节拍圈收缩时点击，20拍连击", events: ["木马随着音乐上下起伏 🎵", "彩灯在头顶一闪一闪 ✨", "风里有棉花糖的甜味 🍭", "旁边的小朋友朝你挥手 👋"],
  },
  {
    id: "mole", name: "打地鼠", emoji: "🐹", kind: "game",
    unlockCost: 0, ticket: 0, joy: 0, anim: "",
    desc: "30秒敲地鼠，金色3分", events: [],
  },
  {
    id: "balloon", name: "射气球", emoji: "🎈", kind: "game",
    unlockCost: 0, ticket: 0, joy: 0, anim: "",
    desc: "点爆上浮的气球", events: [],
  },
  {
    id: "ring", name: "套圈", emoji: "⭕", kind: "game",
    unlockCost: 150, ticket: 0, joy: 0, anim: "",
    desc: "5个圈，套中大奖", events: [],
  },
  {
    id: "claw", name: "抓娃娃", emoji: "🧸", kind: "game",
    unlockCost: 300, ticket: 0, joy: 0, anim: "",
    desc: "3次机会抓娃娃进收藏架", events: [],
  },
  {
    id: "basket", name: "投篮", emoji: "🏀", kind: "game",
    unlockCost: 500, ticket: 0, joy: 0, anim: "",
    desc: "指针停绿色区，10个球", events: [],
  },
  {
    id: "bumper", name: "碰碰车", emoji: "🚗", kind: "game",
    unlockCost: 800, ticket: 0, joy: 0, anim: "",
    desc: "点掉冲向中心的小车", events: [],
  },
  {
    id: "pinball", name: "打弹珠", emoji: "🔮", kind: "game",
    unlockCost: 1000, ticket: 0, joy: 0, anim: "",
    desc: "3颗钢珠，挡板弹回去", events: [],
  },
  {
    id: "ferris", name: "摩天轮", emoji: "🎡", kind: "ride",
    unlockCost: 1200, ticket: 30, joy: 80, anim: "anim-ride-spin",
    desc: "座舱转动，星星进取景框时拍照", events: ["座舱慢慢升上夜空 🌙", "整个乐园的灯都在脚下 ✨", "最高处能看到远处的河 🌉", "烟花在窗外绽开 🎆"],
  },
  {
    id: "coinpusher", name: "推币机", emoji: "🪙", kind: "game",
    unlockCost: 1500, ticket: 0, joy: 0, anim: "",
    desc: "投币推币，宝石送奖品", events: [],
  },
  {
    id: "coaster", name: "过山车", emoji: "🎢", kind: "ride",
    unlockCost: 2000, ticket: 50, joy: 150, anim: "anim-ride-bounce",
    desc: "左右变道躲障碍吃金币", events: ["爬坡中……心跳加速 💓", "俯冲啦——啊啊啊！😱", "连续两个大弯道 🌀", "冲进隧道又飞出来 🚀"],
  },
  {
    id: "fruit", name: "水果机", emoji: "🍎", kind: "game",
    unlockCost: 2500, ticket: 0, joy: 0, anim: "",
    desc: "押图案跑灯，BAR赢100倍", events: [],
  },
  {
    id: "pirate", name: "海盗船", emoji: "🚢", kind: "ride",
    unlockCost: 3200, ticket: 70, joy: 220, anim: "anim-ride-swing",
    desc: "摆动指针进绿色区时锁定", events: ["船身越荡越高 🌊", "失重感来了——🙀", "船长在桅杆上大笑 🏴‍☠️", "海风呼呼地吹 💨"],
  },
  {
    id: "haunted", name: "鬼屋", emoji: "👻", kind: "ride",
    unlockCost: 5000, ticket: 90, joy: 320, anim: "anim-ride-float",
    desc: "手电找宝藏，点退幽灵", events: ["走廊深处传来脚步声 👣", "画框里的人眨了眨眼 🖼️", "一只小幽灵飘过去 👻", "出口的光！得救啦 🌟"],
  },
  {
    id: "castle", name: "城堡烟花秀", emoji: "🏰", kind: "ride",
    unlockCost: 8000, ticket: 120, joy: 450, anim: "anim-ride-float",
    desc: "看准时机发射烟花，连对大秀", events: ["城堡亮起金色的光 🏰", "第一朵烟花升空 🎆", "爱心烟花在夜空绽放 💖", "全场一起欢呼 🎉"],
  },
];

export interface Prize {
  id: string;
  name: string;
  emoji: string;
}

export const PRIZES: Prize[] = [
  { id: "bear", name: "小熊玩偶", emoji: "🧸" },
  { id: "rabbit", name: "垂耳兔", emoji: "🐰" },
  { id: "unicorn", name: "独角兽", emoji: "🦄" },
  { id: "panda", name: "大熊猫", emoji: "🐼" },
  { id: "lollipop", name: "彩虹棒棒糖", emoji: "🍭" },
  { id: "gift", name: "惊喜礼盒", emoji: "🎁" },
  { id: "crown", name: "小皇冠", emoji: "👑" },
  { id: "diamond", name: "闪亮钻石", emoji: "💎" },
  { id: "whale", name: "鲸鱼抱枕", emoji: "🐳" },
  { id: "fox", name: "小狐狸", emoji: "🦊" },
];

export interface Save {
  rev: number; // 存档版本号：每次落盘 +1，双开旧页保存被拒防回档（同鲸语）
  coins: number;
  joy: number;
  unlocked: string[];
  best: Record<string, number>;
  collection: string[]; // 已拥有的奖品 id
  achievements: string[];
  plays: number; // 游玩总次数（小游戏+乘坐）
  rides: number;
  earned: number; // 累计赚金币
  rewardedLevel: number;
  stats: Record<string, number>; // 新玩法纪录（木马连击/鬼屋通关/烟花大秀次数等，v1.3.0）
  lastSeen: number;
  muted: boolean;
}

export function initialSave(rev = 0): Save {
  return {
    rev,
    coins: 150,
    joy: 0,
    unlocked: DEVICES.filter((d) => d.unlockCost === 0).map((d) => d.id),
    best: {},
    collection: [],
    achievements: [],
    plays: 0,
    rides: 0,
    earned: 0,
    rewardedLevel: 1,
    stats: {},
    lastSeen: Date.now(),
    muted: false,
  };
}

export function levelOf(joy: number): number {
  return Math.floor(Math.sqrt(joy / 60)) + 1;
}

/** 升到下一级需要的总欢乐值 */
export function nextLevelJoy(joy: number): number {
  const lv = levelOf(joy);
  return 60 * lv * lv;
}

// ---------- 存档解析 / 迁移（两边共用，适配器只搬字符串不理解结构）----------
// 认三种输入：
// 1. 现行 React 存档（空间 DB / VPM 新版 localStorage）；
// 2. VPM 原生 JS 老档（key carnival-save-v1，字段 unlocked/prizes/ach 为
//    对象、设备 id whack/pusher、奖品按 emoji 计数、last 为时间戳）——
//    单源码化后 VPM 老玩家存档无缝迁移，不重置；
// 3. 重置墓碑 {reset:true, rev} / 无存档 / 坏 JSON → 新存档（rev 续排）。

const LEGACY_DEVICE_ID: Record<string, string> = { whack: "mole", pusher: "coinpusher" };
const LEGACY_ACH_ID: Record<string, string> = {
  p10: "plays10", p50: "plays50", p200: "plays150",
  u6: "unlock6", u12: "unlock12",
  j500: "joy500", j3000: "joy3000",
  e3000: "earned1000", // 老档累计赚 3000 已越过现行 1000 档，不重复发奖
  pr10: "collect10",
  // pr5（集齐 5 件）现行无对应成就，丢弃；集齐 10 件时 collect10 正常发
};

function num(v: unknown, fallback: number): number {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

function sanitizeBest(raw: unknown): Record<string, number> {
  const best: Record<string, number> = {};
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      const id = LEGACY_DEVICE_ID[k] ?? k;
      if (DEVICES.some((d) => d.id === id) && typeof v === "number" && Number.isFinite(v)) {
        best[id] = Math.max(best[id] ?? 0, v);
      }
    }
  }
  return best;
}

function sanitizeStats(raw: unknown): Record<string, number> {
  const stats: Record<string, number> = {};
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      if (typeof v === "number" && Number.isFinite(v)) stats[k] = Math.max(0, Math.floor(v));
    }
  }
  return stats;
}

export interface ParsedSave {
  save: Save;
  existed: boolean; // true=读到了真实老存档（可结算离线收益）
}

export function parseSave(data: string | null): ParsedSave {
  if (!data) return { save: initialSave(), existed: false };
  let raw: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(data);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { save: initialSave(), existed: false };
    }
    raw = parsed as Record<string, unknown>;
  } catch {
    return { save: initialSave(), existed: false };
  }
  const rev = Math.max(0, Math.floor(num(raw.rev, 0)));
  if (raw.reset === true) return { save: initialSave(rev), existed: false };

  const base = initialSave(rev);
  const joy = Math.max(0, num(raw.joy, 0));
  const isLegacy =
    (raw.unlocked !== undefined && !Array.isArray(raw.unlocked)) ||
    raw.prizes !== undefined || raw.ach !== undefined || raw.last !== undefined;

  let unlocked: string[];
  let collection: string[];
  let achievements: string[];
  if (isLegacy) {
    const un = (raw.unlocked ?? {}) as Record<string, unknown>;
    unlocked = Object.keys(un)
      .filter((k) => un[k])
      .map((k) => LEGACY_DEVICE_ID[k] ?? k)
      .filter((id) => DEVICES.some((d) => d.id === id));
    const prizes = (raw.prizes ?? {}) as Record<string, unknown>;
    collection = PRIZES.filter((p) => num(prizes[p.emoji], 0) > 0).map((p) => p.id);
    const ach = (raw.ach ?? {}) as Record<string, unknown>;
    achievements = Object.keys(ach)
      .filter((k) => ach[k])
      .map((k) => LEGACY_ACH_ID[k])
      .filter((id): id is string => typeof id === "string");
  } else {
    unlocked = Array.isArray(raw.unlocked)
      ? raw.unlocked.filter(
          (id): id is string =>
            typeof id === "string" && DEVICES.some((d) => d.id === id),
        )
      : base.unlocked;
    collection = Array.isArray(raw.collection)
      ? raw.collection.filter(
          (id): id is string =>
            typeof id === "string" && PRIZES.some((p) => p.id === id),
        )
      : [];
    achievements = Array.isArray(raw.achievements)
      ? raw.achievements.filter((id): id is string => typeof id === "string")
      : [];
  }
  // 初始开放设备永远在园内（老档/坏档兜底）
  for (const d of DEVICES) {
    if (d.unlockCost === 0 && !unlocked.includes(d.id)) unlocked.push(d.id);
  }

  return {
    existed: true,
    save: {
      rev,
      coins: Math.max(0, Math.floor(num(raw.coins, base.coins))),
      joy,
      unlocked: [...new Set(unlocked)],
      best: sanitizeBest(raw.best),
      collection: [...new Set(collection)],
      achievements: [...new Set(achievements)],
      plays: Math.max(0, Math.floor(num(raw.plays, 0))),
      rides: Math.max(0, Math.floor(num(raw.rides, 0))),
      earned: Math.max(0, Math.floor(num(raw.earned, 0))),
      // 老档升级奖励已在原生版发过，按当前等级对齐防迁移后重复发
      rewardedLevel: Math.max(1, Math.floor(num(raw.rewardedLevel, levelOf(joy)))),
      stats: sanitizeStats(raw.stats),
      lastSeen: num(raw.lastSeen ?? raw.last, Date.now()),
      muted: raw.muted === true,
    },
  };
}

export interface Achievement {
  id: string;
  name: string;
  emoji: string;
  desc: string;
  reward: number;
  progress: (s: Save) => [number, number]; // [当前, 目标]
}

export const ACHIEVEMENTS: Achievement[] = [
  { id: "plays10", name: "初来乍到", emoji: "🎟️", desc: "游玩 10 次", reward: 50, progress: (s) => [s.plays, 10] },
  { id: "plays50", name: "乐园常客", emoji: "🎪", desc: "游玩 50 次", reward: 200, progress: (s) => [s.plays, 50] },
  { id: "plays150", name: "嘉年华之星", emoji: "🌟", desc: "游玩 150 次", reward: 600, progress: (s) => [s.plays, 150] },
  { id: "unlock6", name: "半园开放", emoji: "🗺️", desc: "解锁 6 个设备", reward: 150, progress: (s) => [s.unlocked.length, 6] },
  { id: "unlock12", name: "全园制霸", emoji: "👑", desc: "解锁全部 15 个设备", reward: 1000, progress: (s) => [s.unlocked.length, 15] },
  { id: "joy500", name: "快乐源泉", emoji: "😊", desc: "欢乐值达到 500", reward: 150, progress: (s) => [s.joy, 500] },
  { id: "joy3000", name: "幸福爆棚", emoji: "🥳", desc: "欢乐值达到 3000", reward: 500, progress: (s) => [s.joy, 3000] },
  { id: "earned1000", name: "小有积蓄", emoji: "🪙", desc: "累计赚 1000 金币", reward: 100, progress: (s) => [s.earned, 1000] },
  { id: "earned10000", name: "金币大亨", emoji: "💰", desc: "累计赚 10000 金币", reward: 800, progress: (s) => [s.earned, 10000] },
  { id: "collect10", name: "收藏大师", emoji: "🏆", desc: "集齐 10 件奖品", reward: 800, progress: (s) => [s.collection.length, 10] },
  { id: "carouselCombo", name: "节拍大师", emoji: "🎠", desc: "旋转木马打出 12 连击", reward: 200, progress: (s) => [s.stats.carouselCombo ?? 0, 12] },
  { id: "coasterScore", name: "过山车车神", emoji: "🎢", desc: "过山车单局得分达到 400", reward: 300, progress: (s) => [s.best.coaster ?? 0, 400] },
  { id: "hauntedClear", name: "鬼屋探险家", emoji: "👻", desc: "鬼屋一局找齐全部宝藏", reward: 300, progress: (s) => [s.stats.hauntedClear ?? 0, 1] },
  { id: "fireworkShow", name: "烟花指挥官", emoji: "🎆", desc: "触发 3 次满天烟花大秀", reward: 300, progress: (s) => [s.stats.fireworkShows ?? 0, 3] },
  { id: "rides30", name: "全园游乐王", emoji: "🎡", desc: "乘坐游玩设施 30 次", reward: 400, progress: (s) => [s.rides, 30] },
];

// ---------- WebAudio 合成音效 ----------
let audioCtx: AudioContext | null = null;
let mutedFlag = false;

export function setMuted(m: boolean) {
  mutedFlag = m;
}

function tone(freq: number, dur: number, type: OscillatorType, delay = 0, vol = 0.12) {
  if (mutedFlag) return;
  try {
    audioCtx ??= new AudioContext();
    if (audioCtx.state === "suspended") void audioCtx.resume();
    const t0 = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start(t0);
    osc.stop(t0 + dur);
  } catch {
    // 音效失败不影响游戏
  }
}

export type Sfx = "click" | "hit" | "pop" | "coin" | "win" | "fail" | "unlock" | "throw" | "tick" | "shutter" | "boom" | "ghost" | "crash";

export function sfx(name: Sfx) {
  switch (name) {
    case "click": tone(660, 0.07, "triangle"); break;
    case "hit": tone(880, 0.09, "square", 0, 0.07); tone(1320, 0.1, "square", 0.05, 0.06); break;
    case "pop": tone(1200, 0.06, "sine", 0, 0.16); tone(500, 0.08, "sine", 0.03, 0.1); break;
    case "coin": tone(988, 0.09, "square", 0, 0.06); tone(1319, 0.16, "square", 0.08, 0.06); break;
    case "win": [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, "triangle", i * 0.11, 0.13)); break;
    case "fail": tone(330, 0.16, "sawtooth", 0, 0.05); tone(262, 0.22, "sawtooth", 0.13, 0.05); break;
    case "unlock": [392, 523, 659, 784].forEach((f, i) => tone(f, 0.16, "triangle", i * 0.09, 0.12)); break;
    case "throw": tone(500, 0.14, "sine", 0, 0.1); tone(900, 0.12, "sine", 0.08, 0.08); break;
    case "tick": tone(1500, 0.03, "square", 0, 0.025); break;
    case "shutter": tone(2000, 0.04, "square", 0, 0.08); tone(900, 0.06, "square", 0.05, 0.08); break;
    case "boom": tone(120, 0.35, "sine", 0, 0.2); tone(70, 0.45, "triangle", 0.03, 0.16); tone(1800, 0.12, "sine", 0.08, 0.05); break;
    case "ghost": tone(900, 0.3, "sine", 0, 0.07); tone(620, 0.35, "sine", 0.18, 0.07); break;
    case "crash": tone(180, 0.2, "sawtooth", 0, 0.1); tone(90, 0.28, "square", 0.05, 0.09); break;
  }
}

export function prizeById(id: string): Prize {
  return PRIZES.find((p) => p.id === id) ?? { id, name: "神秘奖品", emoji: "🎁" };
}
