// 6 台乘坐设施的可玩玩法（v1.3.0）：旋转木马节拍 / 摩天轮抓拍 /
// 过山车变道 / 海盗船摆动时机 / 鬼屋手电探险 / 城堡烟花指挥。
// 买票乘坐（onStart 扣票价），玩得好金币回本甚至赚，欢乐按表现浮动。
import { useEffect, useRef, useState } from "react";
import { sfx } from "./game";
import {
  DonePanel, Hud, StartPanel, useOnceFinish, type GameResult,
} from "./minigames";

export interface RideProps {
  coins: number;
  ticket: number;
  best: number;
  onStart: () => void; // 买票（扣票价）
  onFinish: (r: GameResult) => void;
  onClose: () => void;
}

function RideStart({ emoji, anim, hint, coins, ticket, best, onBegin }: {
  emoji: string; anim: string; hint: string;
  coins: number; ticket: number; best: number; onBegin: () => void;
}) {
  const afford = coins >= ticket;
  return (
    <StartPanel
      emoji={emoji}
      anim={anim}
      hint={hint}
      note={afford
        ? `🎟️ 票价 ${ticket} 金币 · 玩得好能赚回来${best > 0 ? ` · 🏅 最高分 ${best}` : ""}`
        : `🪙 金币不够买票（需 ${ticket}，现有 ${coins}），先玩小游戏赚一点吧！`}
      startLabel={afford ? `买票乘坐 🎟️${ticket}` : "金币不够 🎟️"}
      disabled={!afford}
      onStart={onBegin}
    />
  );
}

// ---------------- 旋转木马 🎠 节奏点击 ----------------
const CAROUSEL_BEATS = 20;

export function CarouselGame({ coins, ticket, best, onStart, onFinish, onClose }: RideProps) {
  const [phase, setPhase] = useState<"ready" | "playing" | "done">("ready");
  const [beat, setBeat] = useState(0);
  const [ring, setRing] = useState(1); // 收缩圈比例 1→0.2，目标圈 0.34
  const [combo, setCombo] = useState(0);
  const [judge, setJudge] = useState("");
  const [score, setScore] = useState(0);
  const [result, setResult] = useState<GameResult | null>(null);
  const st = useRef({ beat: 0, p: 0, combo: 0, maxCombo: 0, score: 0, judged: false });
  const finish = useOnceFinish(onFinish);
  const TARGET = 0.34;

  useEffect(() => {
    if (phase !== "playing") return;
    let last = performance.now();
    const loop = () => {
      const now = performance.now();
      const s = st.current;
      const dur = Math.max(680, 980 - s.beat * 14); // 越往后节拍越快
      s.p += Math.min(now - last, 50) / dur; // dt 封顶：切后台/节流不快进整局
      last = now;
      if (s.p >= 1) {
        if (!s.judged) {
          s.combo = 0;
          setCombo(0);
          setJudge("Miss 💨");
          sfx("fail");
        }
        s.beat += 1;
        s.p = 0;
        s.judged = false;
        setBeat(s.beat);
        if (s.beat >= CAROUSEL_BEATS) {
          const coinsWon = Math.min(70, Math.round(s.score / 28));
          const r: GameResult = {
            score: s.score, coins: coinsWon,
            joy: 5 + Math.round(s.score / 70),
            prizes: [],
            label: s.maxCombo >= 15 ? "节拍之王！木马都跟你转 🎠" : s.maxCombo >= 9 ? "连击漂亮！" : s.score >= 700 ? "跟上节拍啦" : "木马转得有点晕……",
            statsMax: { carouselCombo: s.maxCombo },
          };
          setResult(r);
          setPhase("done");
          sfx("win");
          finish(r);
          return;
        }
      }
      setRing(1 - s.p * 0.8);
    };
    const iv = window.setInterval(loop, 30);
    return () => window.clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const tap = () => {
    const s = st.current;
    if (phase !== "playing" || s.judged) return;
    const signed = 1 - s.p * 0.8 - TARGET;
    if (signed > 0.16 && signed <= 0.38) { setJudge("太早啦 ⏳"); return; } // 略早不判，乱点（太早）判 Miss 防连点刷分
    s.judged = true;
    const diff = Math.abs(signed);
    if (diff <= 0.07) {
      s.combo += 1;
      s.score += 100 + s.combo * 5;
      setJudge("Perfect! ✨");
      sfx("coin");
    } else if (diff <= 0.16) {
      s.combo += 1;
      s.score += 50 + s.combo * 3;
      setJudge("Good 👍");
      sfx("hit");
    } else {
      s.combo = 0;
      setJudge("Miss 💨");
      sfx("fail");
    }
    s.maxCombo = Math.max(s.maxCombo, s.combo);
    setCombo(s.combo);
    setScore(s.score);
  };

  if (phase === "ready")
    return <RideStart emoji="🎠" anim="anim-ride-bounce" coins={coins} ticket={ticket} best={best}
      hint="节拍圈收缩到金色目标圈时点屏幕！Perfect 连击加分，共 20 拍。"
      onBegin={() => { onStart(); setPhase("playing"); }} />;
  if (phase === "done" && result) return <DonePanel result={result} onClose={onClose} best={best} />;

  return (
    <div>
      <Hud items={[["节拍", `${Math.min(beat + 1, CAROUSEL_BEATS)}/${CAROUSEL_BEATS}`], ["连击", combo > 1 ? `🔥×${combo}` : "—"], ["得分", `${score}`]]} />
      <button
        type="button"
        aria-label="节拍点击区，圈收缩到金色圈时点击"
        onClick={tap}
        className="relative mx-auto block aspect-square w-full max-w-[340px] touch-none select-none overflow-hidden rounded-3xl"
        style={{ background: "radial-gradient(circle at 50% 45%, #4a348f 0%, #2a1a5e 70%)" }}
      >
        <span className="anim-ride-bounce absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-8xl" aria-hidden>🎠</span>
        <span
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-[var(--gold)]"
          style={{ width: `${TARGET * 100}%`, height: `${TARGET * 100}%` }}
          aria-hidden
        />
        <span
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-white/90"
          style={{ width: `${ring * 100}%`, height: `${ring * 100}%` }}
          aria-hidden
        />
        <span className="absolute inset-x-0 bottom-4 text-center text-2xl font-black" aria-live="polite">{judge}</span>
      </button>
      <p className="mt-2 text-center text-xs text-[var(--dim)]">白圈碰到金圈的瞬间点击 · Perfect +100 · Good +50 · 连击额外加分</p>
    </div>
  );
}

// ---------------- 摩天轮 🎡 观景抓拍 ----------------
interface Shot { id: number; angle: number; emoji: string; born: number }

export function FerrisGame({ coins, ticket, best, onStart, onFinish, onClose }: RideProps) {
  const [phase, setPhase] = useState<"ready" | "playing" | "done">("ready");
  const [wheel, setWheel] = useState(0);
  const [shots, setShots] = useState<Shot[]>([]);
  const [film, setFilm] = useState(8);
  const [score, setScore] = useState(0);
  const [msg, setMsg] = useState("星星转进顶部取景框时点「拍照」！");
  const [flash, setFlash] = useState(false);
  const [result, setResult] = useState<GameResult | null>(null);
  const st = useRef({ wheel: 0, shots: [] as Shot[], film: 8, score: 0, id: 0, lastSpawn: 0 });
  const finish = useOnceFinish(onFinish);
  const ZONE = 20; // 取景框半角（顶部 -90° ±20°）

  useEffect(() => {
    if (phase !== "playing") return;
    let lastTick = performance.now();
    const iv = window.setInterval(() => {
      const s = st.current;
      const now = performance.now();
      s.wheel = (s.wheel + (Math.min(now - lastTick, 100) / 1000) * 32) % 360; // 约 11 秒一圈
      lastTick = now;
      if (now - s.lastSpawn > 1500 && s.shots.length < 4) {
        s.lastSpawn = now;
        s.id += 1;
        const emojis = ["⭐", "🎆", "🌙", "💖"];
        s.shots = [...s.shots, {
          id: s.id, angle: Math.random() * 360,
          emoji: emojis[Math.floor(Math.random() * emojis.length)] ?? "⭐", born: now,
        }];
      }
      s.shots = s.shots.filter((t) => now - t.born < 12000);
      setWheel(s.wheel);
      setShots([...s.shots]);
    }, 50);
    return () => window.clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const angleOf = (t: Shot) => ((t.angle + st.current.wheel) % 360 + 360) % 360;
  const distToTop = (t: Shot) => {
    const a = angleOf(t);
    return Math.abs(((a - 270 + 540) % 360) - 180);
  };

  const snap = () => {
    const s = st.current;
    if (phase !== "playing" || s.film <= 0) return;
    s.film -= 1;
    setFilm(s.film);
    sfx("shutter");
    setFlash(true);
    window.setTimeout(() => setFlash(false), 140);
    const inZone = s.shots
      .map((t) => ({ t, d: distToTop(t) }))
      .filter((x) => x.d <= ZONE)
      .sort((a, b) => a.d - b.d)[0];
    if (inZone) {
      const pts = Math.round(100 - (inZone.d / ZONE) * 50);
      s.score += pts;
      s.shots = s.shots.filter((t) => t.id !== inZone.t.id);
      setShots([...s.shots]);
      setMsg(`📸 抓拍到 ${inZone.t.emoji}！+${pts} 分`);
      sfx("coin");
    } else {
      setMsg("📸 拍了个空……等星星转进框里");
      sfx("fail");
    }
    setScore(s.score);
    if (s.film <= 0) {
      const r: GameResult = {
        score: s.score, coins: Math.min(150, Math.round(s.score / 5)),
        joy: 30 + Math.round(s.score / 9), prizes: [],
        label: s.score >= 650 ? "夜景摄影大师！🎡" : s.score >= 400 ? "拍到好多星星！" : s.score >= 150 ? "有几张不错" : "胶卷拍完啦，下次看准时机",
      };
      window.setTimeout(() => {
        setResult(r);
        setPhase("done");
        sfx("win");
        finish(r);
      }, 650);
    }
  };

  if (phase === "ready")
    return <RideStart emoji="🎡" anim="anim-ride-spin" coins={coins} ticket={ticket} best={best}
      hint="座舱转动，星星/烟花转进顶部取景框时点拍照，越靠中心分越高。只有 8 张胶卷！"
      onBegin={() => { onStart(); setPhase("playing"); }} />;
  if (phase === "done" && result) return <DonePanel result={result} onClose={onClose} best={best} />;

  return (
    <div>
      <Hud items={[["胶卷", `${"🎞️".repeat(Math.min(film, 8))} ${film}`], ["得分", `${score}`]]} />
      <div
        className="relative mx-auto aspect-square w-full max-w-[340px] overflow-hidden rounded-3xl"
        style={{ background: "linear-gradient(180deg,#1e1460,#33207e 75%)" }}
      >
        {/* 取景框（顶部） */}
        <div
          className="absolute left-1/2 top-[2%] z-10 flex h-[24%] w-[34%] -translate-x-1/2 items-start justify-center rounded-xl border-4 border-dashed border-[var(--gold)] bg-[var(--gold)]/10 pt-1 text-xs font-black text-[var(--gold)]"
          aria-hidden
        >
          📷 取景框
        </div>
        {/* 轮圈 */}
        <div className="absolute left-1/2 top-1/2 aspect-square w-[76%] -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-white/30" aria-hidden />
        <div
          className="absolute left-1/2 top-1/2 text-6xl"
          style={{ transform: `translate(-50%,-50%) rotate(${wheel}deg)` }}
          aria-hidden
        >
          🎡
        </div>
        {shots.map((t) => {
          const a = ((t.angle + wheel) * Math.PI) / 180;
          const x = 50 + Math.cos(a) * 38;
          const y = 50 + Math.sin(a) * 38;
          const d = distToTop(t);
          return (
            <span
              key={t.id}
              className="absolute -translate-x-1/2 -translate-y-1/2 text-4xl"
              style={{
                left: `${x}%`, top: `${y}%`,
                filter: d <= ZONE ? "drop-shadow(0 0 10px gold)" : undefined,
                transform: `translate(-50%,-50%) scale(${d <= ZONE ? 1.25 : 1})`,
              }}
              aria-hidden
            >
              {t.emoji}
            </span>
          );
        })}
        {flash && <div className="absolute inset-0 z-20 bg-white/80" aria-hidden />}
      </div>
      <p className="mt-2 min-h-6 text-center font-bold" aria-live="polite">{msg}</p>
      <div className="mt-1 text-center">
        <button
          type="button"
          onClick={snap}
          className="rounded-full bg-[var(--accent)] px-12 py-3.5 text-lg font-black text-white shadow-lg active:scale-95"
        >
          拍照 📸
        </button>
      </div>
    </div>
  );
}

// ---------------- 过山车 🎢 轨道驾驶 ----------------
interface TrackItem { id: number; lane: number; y: number; kind: "rock" | "coin" | "star" }

export function CoasterGame({ coins, ticket, best, onStart, onFinish, onClose }: RideProps) {
  const [phase, setPhase] = useState<"ready" | "playing" | "done">("ready");
  const [lane, setLane] = useState(1);
  const [items, setItems] = useState<TrackItem[]>([]);
  const [crashes, setCrashes] = useState(0);
  const [score, setScore] = useState(0);
  const [result, setResult] = useState<GameResult | null>(null);
  const st = useRef({
    lane: 1, items: [] as TrackItem[], crashes: 0, dist: 0,
    coinsGot: 0, stars: 0, id: 0, lastSpawn: 0, invulnUntil: 0, startedAt: 0,
  });
  const finish = useOnceFinish(onFinish);

  useEffect(() => {
    if (phase !== "playing") return;
    st.current.startedAt = performance.now();
    let elapsedAcc = 0;
    let lastTick = performance.now();
    const iv = window.setInterval(() => {
      const s = st.current;
      const now = performance.now();
      const dt = Math.min(0.12, (now - lastTick) / 1000); // 墙钟推进，节流不失真
      lastTick = now;
      elapsedAcc += dt;
      const elapsed = elapsedAcc;
      const speed = (42 + elapsed * 1.1) * dt; // %/tick，越来越快
      s.dist += speed * 0.9;
      if (now - s.lastSpawn > Math.max(430, 820 - elapsed * 7)) {
        s.lastSpawn = now;
        s.id += 1;
        const roll = Math.random();
        s.items = [...s.items, {
          id: s.id, lane: Math.floor(Math.random() * 3), y: -8,
          kind: roll < 0.48 ? "rock" : roll < 0.9 ? "coin" : "star",
        }];
      }
      const kept: TrackItem[] = [];
      for (const it of s.items) {
        const ny = it.y + speed;
        if (ny >= 80 && ny <= 94 && it.lane === s.lane) {
          if (it.kind === "rock") {
            if (now > s.invulnUntil) {
              s.crashes += 1;
              s.invulnUntil = now + 1100;
              setCrashes(s.crashes);
              sfx("crash");
            }
          } else if (it.kind === "coin") {
            s.coinsGot += 1;
            sfx("coin");
          } else {
            s.stars += 1;
            sfx("unlock");
          }
          continue;
        }
        if (ny < 108) kept.push({ ...it, y: ny });
      }
      s.items = kept;
      const total = Math.floor(s.dist) + s.coinsGot * 15 + s.stars * 50;
      setItems([...kept]);
      setScore(total);
      if (s.crashes >= 3 || elapsed >= 60) {
        window.clearInterval(iv);
        const r: GameResult = {
          score: total,
          coins: Math.min(220, s.coinsGot * 4 + Math.floor(total / 9)),
          joy: Math.min(220, 50 + Math.floor(total / 6)),
          prizes: [],
          label: total >= 650 ? "过山车之王！全程尖叫 🎢" : total >= 400 ? "驾驶技术一流！" : total >= 200 ? "刺激！差点撞上" : "撞得头晕眼花……",
        };
        setResult(r);
        setPhase("done");
        sfx("win");
        finish(r);
      }
    }, 50);
    return () => window.clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const move = (dir: -1 | 1) => {
    const s = st.current;
    s.lane = Math.max(0, Math.min(2, s.lane + dir));
    setLane(s.lane);
    sfx("tick");
  };

  if (phase === "ready")
    return <RideStart emoji="🎢" anim="anim-ride-bounce" coins={coins} ticket={ticket} best={best}
      hint="小车自动前进！点左/右变道躲开岩石 🪨、吃金币 🪙 和星星 ⭐，速度越来越快，撞 3 次结束。"
      onBegin={() => { onStart(); setPhase("playing"); }} />;
  if (phase === "done" && result) return <DonePanel result={result} onClose={onClose} best={best} />;

  const laneX = [18, 50, 82];
  return (
    <div>
      <Hud items={[["得分", `${score}`], ["耐久", `${"❤️".repeat(3 - crashes)}${"🤍".repeat(crashes)}`]]} />
      <div
        className="relative mx-auto h-[380px] w-full max-w-[340px] overflow-hidden rounded-3xl"
        style={{ background: "linear-gradient(180deg,#241453,#3a2a7e 80%)" }}
        role="button"
        aria-label="过山车轨道，点左半边向左变道，点右半边向右变道"
        onPointerDown={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          move(e.clientX - rect.left < rect.width / 2 ? -1 : 1);
        }}
      >
        {[34, 66].map((x) => (
          <div key={x} className="absolute inset-y-0 w-1 bg-white/15" style={{ left: `${x}%` }} aria-hidden />
        ))}
        {items.map((it) => (
          <span
            key={it.id}
            className="absolute -translate-x-1/2 -translate-y-1/2 text-4xl"
            style={{ left: `${laneX[it.lane] ?? 50}%`, top: `${it.y}%` }}
            aria-hidden
          >
            {it.kind === "rock" ? "🪨" : it.kind === "coin" ? "🪙" : "⭐"}
          </span>
        ))}
        <span
          className="absolute -translate-x-1/2 text-6xl transition-all duration-150"
          style={{ left: `${laneX[lane] ?? 50}%`, top: "80%" }}
          aria-hidden
        >
          🎢
        </span>
      </div>
      <div className="mx-auto mt-3 flex max-w-[340px] gap-3">
        <button type="button" aria-label="向左变道" onClick={() => move(-1)}
          className="flex-1 rounded-full bg-[var(--surface2)] py-3.5 text-lg font-black shadow active:brightness-125">
          ⬅ 左道
        </button>
        <button type="button" aria-label="向右变道" onClick={() => move(1)}
          className="flex-1 rounded-full bg-[var(--surface2)] py-3.5 text-lg font-black shadow active:brightness-125">
          右道 ➡
        </button>
      </div>
    </div>
  );
}

// ---------------- 海盗船 🚢 摆动时机 ----------------
const PIRATE_ROUNDS = 10;

export function PirateGame({ coins, ticket, best, onStart, onFinish, onClose }: RideProps) {
  const [phase, setPhase] = useState<"ready" | "playing" | "done">("ready");
  const [pos, setPos] = useState(0); // -50..50
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [msg, setMsg] = useState("指针扫进绿色区时点「锁定」！");
  const [result, setResult] = useState<GameResult | null>(null);
  const st = useRef({ t: 0, speed: 1.5, round: 0, score: 0, locked: false, zone: 13 });
  const finish = useOnceFinish(onFinish);

  useEffect(() => {
    if (phase !== "playing") return;
    let last = performance.now();
    const iv = window.setInterval(() => {
      const now = performance.now();
      const s = st.current;
      s.t += (Math.min(now - last, 50) / 1000) * s.speed;
      last = now;
      setPos(Math.sin(s.t) * 50);
    }, 30);
    return () => window.clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const lock = () => {
    const s = st.current;
    if (phase !== "playing" || s.locked) return;
    s.locked = true;
    const p = Math.abs(Math.sin(s.t) * 50);
    let pts = 0;
    if (p <= s.zone * 0.35) { pts = 100; setMsg("正中靶心！船荡上天啦 🚢💨"); sfx("coin"); }
    else if (p <= s.zone) { pts = 60; setMsg("锁定成功，越荡越高！"); sfx("hit"); }
    else if (p <= s.zone * 1.9) { pts = 25; setMsg("差一点，幅度没涨多少"); sfx("tick"); }
    else { pts = 0; setMsg("锁早啦，船慢下来了……"); sfx("fail"); }
    s.score += pts;
    setScore(s.score);
    // 准→更快更窄，失误→降速放宽
    if (pts >= 60) { s.speed = Math.min(3.4, s.speed + 0.28); s.zone = Math.max(6, s.zone - 1.1); }
    else if (pts === 0) { s.speed = Math.max(1.2, s.speed - 0.35); s.zone = Math.min(15, s.zone + 1.5); }
    window.setTimeout(() => {
      s.round += 1;
      s.locked = false;
      setRound(s.round);
      if (s.round >= PIRATE_ROUNDS) {
        const r: GameResult = {
          score: s.score, coins: Math.min(260, Math.round(s.score / 3.6)),
          joy: Math.min(300, 60 + Math.round(s.score / 4.5)), prizes: [],
          label: s.score >= 750 ? "海盗船长！荡到天上去啦 🏴‍☠️" : s.score >= 450 ? "失重感拉满！" : s.score >= 200 ? "荡得不错" : "船没荡起来，再试试时机",
        };
        setResult(r);
        setPhase("done");
        sfx("win");
        finish(r);
      }
    }, 420);
  };

  if (phase === "ready")
    return <RideStart emoji="🚢" anim="anim-ride-swing" coins={coins} ticket={ticket} best={best}
      hint="船体左右摆动，指针扫进绿色区（越靠中心越好）时点锁定！连锁越准摆得越快，共 10 次。"
      onBegin={() => { onStart(); setPhase("playing"); }} />;
  if (phase === "done" && result) return <DonePanel result={result} onClose={onClose} best={best} />;

  const zone = st.current.zone;
  return (
    <div>
      <Hud items={[["锁定", `${Math.min(round + 1, PIRATE_ROUNDS)}/${PIRATE_ROUNDS}`], ["得分", `${score}`]]} />
      <div
        className="relative mx-auto h-56 w-full max-w-[360px] overflow-hidden rounded-3xl"
        style={{ background: "linear-gradient(180deg,#1e1460,#2a4a8e 85%)" }}
      >
        <span className="absolute bottom-2 left-3 text-3xl" aria-hidden>🌊</span>
        <span className="absolute bottom-2 right-3 text-3xl" aria-hidden>🌊</span>
        <div
          className="absolute left-1/2 top-6 text-8xl"
          style={{ transform: `translateX(-50%) rotate(${pos * 0.55}deg)`, transformOrigin: "50% -40%" }}
          aria-hidden
        >
          🚢
        </div>
      </div>
      {/* 刻度条 */}
      <div className="relative mx-auto mt-4 h-6 w-full max-w-[360px] overflow-hidden rounded-full bg-black/40">
        <div className="absolute inset-y-0 bg-yellow-400/60" style={{ left: `${50 - zone * 1.9}%`, width: `${zone * 3.8}%` }} aria-hidden />
        <div className="absolute inset-y-0 bg-green-400" style={{ left: `${50 - zone}%`, width: `${zone * 2}%` }} aria-hidden />
        <div className="absolute inset-y-0 left-1/2 w-0.5 bg-white/70" aria-hidden />
        <div
          className="absolute inset-y-0 w-2 -translate-x-1/2 rounded bg-white shadow-[0_0_8px_white]"
          style={{ left: `${50 + pos}%` }}
          aria-hidden
        />
      </div>
      <p className="mt-2 min-h-6 text-center font-bold" aria-live="polite">{msg}</p>
      <div className="mt-1 text-center">
        <button
          type="button"
          onClick={lock}
          className="rounded-full bg-[var(--accent)] px-12 py-3.5 text-lg font-black text-white shadow-lg active:scale-95"
        >
          锁定 ⚓
        </button>
      </div>
    </div>
  );
}

// ---------------- 鬼屋 👻 手电探险 ----------------
interface Treasure { id: number; x: number; y: number; emoji: string; name: string; found: boolean }

const TREASURE_DEFS = [
  { emoji: "💎", name: "蓝宝石" }, { emoji: "👑", name: "小皇冠" },
  { emoji: "🗝️", name: "金钥匙" }, { emoji: "📿", name: "珍珠链" },
  { emoji: "🏺", name: "古董花瓶" },
];

export function HauntedGame({ coins, ticket, best, onStart, onFinish, onClose }: RideProps) {
  const [phase, setPhase] = useState<"ready" | "playing" | "done">("ready");
  const [time, setTime] = useState(45);
  const [light, setLight] = useState({ x: 50, y: 50 });
  const [treasures, setTreasures] = useState<Treasure[]>([]);
  const [ghost, setGhost] = useState<{ x: number; y: number; deadline: number } | null>(null);
  const [score, setScore] = useState(0);
  const [msg, setMsg] = useState("移动手电照亮黑暗，点发光的宝藏收集！");
  const [result, setResult] = useState<GameResult | null>(null);
  const st = useRef({
    treasures: [] as Treasure[], score: 0, ghostsHit: 0,
    ghost: null as { x: number; y: number; deadline: number } | null,
    nextGhostAt: 5000, elapsed: 0, duration: 45000, over: false,
  });
  const finish = useOnceFinish(onFinish);

  const endGame = (cleared: boolean, timeLeft: number) => {
    const s = st.current;
    if (s.over) return;
    s.over = true;
    const found = s.treasures.filter((t) => t.found).length;
    const total = s.score + (cleared ? Math.floor(timeLeft) * 5 : 0);
    const r: GameResult = {
      score: total,
      coins: Math.min(320, Math.round(total / 2.4)),
      joy: Math.min(420, 80 + found * 45 + s.ghostsHit * 12),
      prizes: [],
      label: cleared ? "找齐全部宝藏！鬼屋探险家 👻🏆" : found >= 3 ? "收获满满，撤退！" : found >= 1 ? "摸到几件宝贝" : "太黑啦，什么都没找到……",
      statsMax: cleared ? { hauntedClear: 1 } : undefined,
    };
    setResult(r);
    setPhase("done");
    sfx("win");
    finish(r);
  };

  useEffect(() => {
    if (phase !== "playing") return;
    const s = st.current;
    s.elapsed = 0;
    s.duration = 45000;
    s.nextGhostAt = 5000;
    let lastTick = performance.now();
    const iv = window.setInterval(() => {
      const now = performance.now();
      s.elapsed += Math.min(now - lastTick, 200); // 游戏内时间，节流不快进
      lastTick = now;
      const left = Math.max(0, (s.duration - s.elapsed) / 1000);
      setTime(left);
      if (!s.ghost && s.elapsed >= s.nextGhostAt && left > 4) {
        s.ghost = { x: 12 + Math.random() * 76, y: 14 + Math.random() * 66, deadline: s.elapsed + 2600 };
        setGhost({ ...s.ghost });
        setMsg("👻 幽灵出现了！快点它赶走！");
        sfx("ghost");
      }
      if (s.ghost && s.elapsed > s.ghost.deadline) {
        s.ghost = null;
        setGhost(null);
        s.duration -= 5000;
        s.score = Math.max(0, s.score - 40);
        setScore(s.score);
        setMsg("😱 被幽灵吓到！时间 -5 秒");
        sfx("fail");
        s.nextGhostAt = s.elapsed + 6000 + Math.random() * 4000;
      }
      if (left <= 0) {
        window.clearInterval(iv);
        endGame(false, 0);
      }
    }, 120);
    return () => window.clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const begin = () => {
    onStart();
    const ts = TREASURE_DEFS.map((d, i) => ({
      id: i, emoji: d.emoji, name: d.name, found: false,
      x: 12 + Math.random() * 76, y: 14 + Math.random() * 68,
    }));
    st.current.treasures = ts;
    setTreasures(ts);
    setPhase("playing");
  };

  const moveLight = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setLight({
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
    });
  };

  const collect = (t: Treasure) => {
    const s = st.current;
    if (t.found) return;
    const d = Math.hypot(t.x - light.x, (t.y - light.y) * 1.15);
    if (d > 24) {
      setMsg("🔦 太黑了看不清，先用手电照亮它！");
      return;
    }
    t.found = true;
    s.score += 100;
    setScore(s.score);
    setTreasures([...s.treasures]);
    sfx("coin");
    const found = s.treasures.filter((x) => x.found).length;
    setMsg(`✨ 找到 ${t.emoji} ${t.name}！（${found}/5）`);
    if (found >= 5) endGame(true, Math.max(0, (s.duration - s.elapsed) / 1000));
  };

  const hitGhost = () => {
    const s = st.current;
    if (!s.ghost) return;
    s.ghost = null;
    setGhost(null);
    s.ghostsHit += 1;
    s.score += 30;
    setScore(s.score);
    setMsg("💨 幽灵被赶跑啦！+30 分");
    sfx("pop");
    s.nextGhostAt = s.elapsed + 6000 + Math.random() * 4000;
  };

  if (phase === "ready")
    return <RideStart emoji="👻" anim="anim-ride-float" coins={coins} ticket={ticket} best={best}
      hint="45 秒手电探险：手指滑动照亮黑暗，点亮处的 5 件宝藏收集；幽灵出现要在 2.6 秒内点退它！"
      onBegin={begin} />;
  if (phase === "done" && result) return <DonePanel result={result} onClose={onClose} best={best} />;

  const found = treasures.filter((t) => t.found).length;
  return (
    <div>
      <Hud items={[["⏰", `${Math.ceil(time)}s`], ["宝藏", `${found}/5`], ["得分", `${score}`]]} />
      <div
        className="relative mx-auto h-[360px] w-full max-w-[360px] touch-none select-none overflow-hidden rounded-3xl bg-[#0a0618]"
        aria-label="鬼屋探险区，滑动移动手电，点宝藏收集，点幽灵赶走它"
        onPointerMove={moveLight}
        onPointerDown={moveLight}
        style={{
          background: `radial-gradient(circle 110px at ${light.x}% ${light.y}%, rgba(255,230,160,0.34) 0%, rgba(255,230,160,0.12) 55%, rgba(0,0,0,0) 78%), linear-gradient(180deg,#150c33,#0a0618)`,
        }}
      >
        <span className="absolute left-3 top-2 text-2xl opacity-50" aria-hidden>🕸️</span>
        <span className="absolute right-3 top-2 text-2xl opacity-50" aria-hidden>🦇</span>
        <span className="absolute bottom-2 left-4 text-2xl opacity-40" aria-hidden>🕯️</span>
        {treasures.map((t) => {
          if (t.found) return null;
          const d = Math.hypot(t.x - light.x, (t.y - light.y) * 1.15);
          const lit = d <= 24;
          return (
            <button
              key={t.id}
              type="button"
              aria-label={`宝藏${t.name}`}
              onClick={() => collect(t)}
              className="absolute flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center text-4xl transition-opacity duration-150"
              style={{
                left: `${t.x}%`, top: `${t.y}%`,
                opacity: lit ? 1 : d <= 36 ? 0.5 : 0.2,
                filter: lit ? "drop-shadow(0 0 10px gold)" : undefined,
              }}
            >
              {t.emoji}
            </button>
          );
        })}
        {ghost && (
          <button
            type="button"
            aria-label="幽灵，快点它赶走"
            onClick={hitGhost}
            className="anim-ride-float absolute z-10 flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center text-6xl"
            style={{ left: `${ghost.x}%`, top: `${ghost.y}%`, filter: "drop-shadow(0 0 14px #aef)" }}
          >
            👻
          </button>
        )}
        <span
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 text-2xl"
          style={{ left: `${light.x}%`, top: `${light.y}%` }}
          aria-hidden
        >
          🔦
        </span>
      </div>
      <p className="mt-2 min-h-6 text-center font-bold" aria-live="polite">{msg}</p>
    </div>
  );
}

// ---------------- 城堡烟花秀 🏰 烟花指挥 ----------------
const CASTLE_SHOTS = 12;
interface Burst { id: number; x: number; y: number; emoji: string; big: boolean }

export function CastleGame({ coins, ticket, best, onStart, onFinish, onClose }: RideProps) {
  const [phase, setPhase] = useState<"ready" | "playing" | "done">("ready");
  const [prompt, setPrompt] = useState<{ x: number; y: number } | null>(null);
  const [ring, setRing] = useState(1);
  const [shot, setShot] = useState(0);
  const [streak, setStreak] = useState(0);
  const [score, setScore] = useState(0);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const [msg, setMsg] = useState("光圈收缩到目标圈时点「发射」！");
  const [result, setResult] = useState<GameResult | null>(null);
  const st = useRef({
    shot: 0, p: 0, streak: 0, score: 0, shows: 0,
    prompt: null as { x: number; y: number } | null,
    judged: true, waitUntil: 0, burstId: 0,
  });
  const finish = useOnceFinish(onFinish);
  const TARGET = 0.3;

  const addBurst = (x: number, y: number, big: boolean) => {
    const s = st.current;
    s.burstId += 1;
    const id = s.burstId;
    const emojis = ["🎆", "🎇", "✨", "💖", "🌟"];
    const emoji = emojis[Math.floor(Math.random() * emojis.length)] ?? "🎆";
    setBursts((bs) => [...bs.slice(-14), { id, x, y, emoji, big }]);
    window.setTimeout(() => setBursts((bs) => bs.filter((b) => b.id !== id)), 1100);
  };

  useEffect(() => {
    if (phase !== "playing") return;
    let last = performance.now();
    const loop = () => {
      const now = performance.now();
      const s = st.current;
      const dt = Math.min(now - last, 50);
      last = now;
      if (!s.prompt) {
        if (now >= s.waitUntil) {
          s.prompt = { x: 14 + Math.random() * 72, y: 12 + Math.random() * 42 };
          s.p = 0;
          s.judged = false;
          setPrompt({ ...s.prompt });
        }
      } else if (!s.judged) {
        const dur = Math.max(820, 1180 - s.shot * 26);
        s.p += dt / dur;
        setRing(Math.max(0.12, 1 - s.p * 0.88));
        if (s.p >= 1) {
          s.judged = true;
          s.streak = 0;
          setStreak(0);
          setMsg("💨 错过时机，烟花哑火了……");
          sfx("fail");
          advance(now);
        }
      }
    };
    const advance = (now: number) => {
      const s = st.current;
      s.shot += 1;
      setShot(s.shot);
      s.prompt = null;
      setPrompt(null);
      s.waitUntil = now + 620;
      if (s.shot >= CASTLE_SHOTS) {
        const r: GameResult = {
          score: s.score, coins: Math.min(400, Math.round(s.score / 3.8)),
          joy: Math.min(560, 120 + Math.round(s.score / 3.6)), prizes: [],
          label: s.shows >= 2 ? "满天烟花大秀！全场欢呼 🏰🎆" : s.score >= 900 ? "烟花指挥官！" : s.score >= 500 ? "夜空被你点亮啦" : "烟花有点稀疏，再练练时机",
          statsAdd: s.shows > 0 ? { fireworkShows: s.shows } : undefined,
        };
        window.setTimeout(() => {
          setResult(r);
          setPhase("done");
          sfx("win");
          finish(r);
        }, 900);
      }
    };
    st.current.waitUntil = performance.now() + 400;
    const iv = window.setInterval(loop, 30);
    // advance 供 fire 调用
    (st.current as { advance?: (now: number) => void }).advance = advance;
    return () => window.clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const fire = () => {
    const s = st.current;
    if (phase !== "playing" || !s.prompt || s.judged) return;
    const signed = 1 - s.p * 0.88 - TARGET;
    if (signed > 0.26 && signed <= 0.48) { setMsg("⏳ 太早啦，等光圈收缩到目标圈再发射"); return; } // 乱点判哑火防连点刷分
    s.judged = true;
    const diff = Math.abs(signed);
    const { x, y } = s.prompt;
    let pts = 0;
    if (diff <= 0.06) { pts = 120; setMsg("Perfect! 烟花正中夜空 🎆"); }
    else if (diff <= 0.15) { pts = 70; setMsg("Good，绽放啦 ✨"); }
    else if (diff <= 0.26) { pts = 30; setMsg("勉强绽放……"); }
    else { setMsg("💨 发射时机不对，哑火了"); }
    if (pts > 0) {
      s.streak += 1;
      s.score += pts + s.streak * 5;
      addBurst(x, y, pts >= 120);
      sfx("boom");
      if (s.streak > 0 && s.streak % 4 === 0) {
        s.shows += 1;
        s.score += 200;
        setMsg("🎉 连对触发满天烟花大秀！+200");
        sfx("unlock");
        for (let i = 0; i < 7; i++) {
          window.setTimeout(() => addBurst(10 + Math.random() * 80, 8 + Math.random() * 45, true), i * 130);
        }
      }
    } else {
      s.streak = 0;
      sfx("fail");
    }
    setStreak(s.streak);
    setScore(s.score);
    const adv = (st.current as { advance?: (now: number) => void }).advance;
    if (adv) adv(performance.now());
  };

  if (phase === "ready")
    return <RideStart emoji="🏰" anim="anim-ride-float" coins={coins} ticket={ticket} best={best}
      hint="城堡上空出现发射光圈，收缩到目标圈时点发射！连对 4 发触发满天烟花大秀，共 12 发。"
      onBegin={() => { onStart(); setPhase("playing"); }} />;
  if (phase === "done" && result) return <DonePanel result={result} onClose={onClose} best={best} />;

  return (
    <div>
      <Hud items={[["烟花", `${Math.min(shot + 1, CASTLE_SHOTS)}/${CASTLE_SHOTS}`], ["连对", streak > 1 ? `🔥×${streak}` : "—"], ["得分", `${score}`]]} />
      <div
        className="relative mx-auto h-[360px] w-full max-w-[360px] overflow-hidden rounded-3xl"
        style={{ background: "linear-gradient(180deg,#120a38,#2a1a5e 70%,#3a2a7e)" }}
      >
        <span className="anim-twinkle absolute left-4 top-3 text-xl" aria-hidden>⭐</span>
        <span className="anim-twinkle absolute right-6 top-8 text-lg" aria-hidden>✨</span>
        <span className="absolute right-4 top-2 text-3xl" aria-hidden>🌙</span>
        {prompt && (
          <>
            <span
              className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-[var(--gold)]"
              style={{ left: `${prompt.x}%`, top: `${prompt.y}%`, width: 54, height: 54 }}
              aria-hidden
            />
            <span
              className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-white/90"
              style={{ left: `${prompt.x}%`, top: `${prompt.y}%`, width: 54 / TARGET * ring, height: 54 / TARGET * ring }}
              aria-hidden
            />
            <span
              className="absolute -translate-x-1/2 -translate-y-1/2 text-2xl"
              style={{ left: `${prompt.x}%`, top: `${prompt.y}%` }}
              aria-hidden
            >
              🎯
            </span>
          </>
        )}
        {bursts.map((b) => (
          <span
            key={b.id}
            className="anim-fw-burst absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${b.x}%`, top: `${b.y}%`, fontSize: b.big ? 84 : 56 }}
            aria-hidden
          >
            {b.emoji}
          </span>
        ))}
        <div className="absolute inset-x-0 bottom-0 text-center text-8xl leading-none" aria-hidden>🏰</div>
      </div>
      <p className="mt-2 min-h-6 text-center font-bold" aria-live="polite">{msg}</p>
      <div className="mt-1 text-center">
        <button
          type="button"
          onClick={fire}
          className="rounded-full bg-[var(--accent)] px-12 py-3.5 text-lg font-black text-white shadow-lg active:scale-95"
        >
          发射 🎆
        </button>
      </div>
    </div>
  );
}
