// 6 个可玩小游戏：打地鼠 / 射气球 / 套圈 / 抓娃娃 / 投篮 / 碰碰车
import { useEffect, useRef, useState } from "react";
import { PRIZES, sfx, type Prize } from "./game";

export interface GameResult {
  score: number;
  coins: number;
  joy: number;
  prizes: string[];
  label: string;
  statsMax?: Record<string, number>; // 纪录型统计（取大合并，如木马最高连击）
  statsAdd?: Record<string, number>; // 累计型统计（相加合并，如烟花大秀次数）
}

export interface GameProps {
  onFinish: (r: GameResult) => void;
  onClose: () => void;
}

export function useOnceFinish(onFinish: (r: GameResult) => void) {
  const done = useRef(false);
  return (r: GameResult) => {
    if (done.current) return;
    done.current = true;
    onFinish(r);
  };
}

export function Hud({ items }: { items: [string, string][] }) {
  return (
    <div className="mb-3 flex flex-wrap justify-center gap-2">
      {items.map(([label, value]) => (
        <span key={label} className="rounded-full bg-black/30 px-3 py-1 text-sm font-bold">
          {label} <span className="text-[var(--gold)]">{value}</span>
        </span>
      ))}
    </div>
  );
}

export function DonePanel({ result, onClose, best }: { result: GameResult; onClose: () => void; best?: number }) {
  const isRecord = best !== undefined && result.score > best;
  return (
    <div className="anim-pop-in py-4 text-center">
      <div className="text-6xl">🎉</div>
      <p className="mt-2 text-lg font-bold">{result.label}</p>
      <p className="mt-1 text-[var(--dim)]">
        得分 {result.score} · 🪙 +{result.coins} · 😊 +{result.joy}
      </p>
      {best !== undefined && (
        <p className="mt-1 font-bold text-[var(--gold)]">
          {isRecord ? `🏆 新纪录！最高分 ${result.score}` : `🏅 最高分 ${Math.max(best, result.score)}`}
        </p>
      )}
      {result.prizes.length > 0 && (
        <p className="mt-1 text-2xl">
          {result.prizes.map((id) => PRIZES.find((p) => p.id === id)?.emoji ?? "🎁").join(" ")}
        </p>
      )}
      <button
        type="button"
        onClick={onClose}
        className="mt-4 rounded-full bg-[var(--accent)] px-8 py-2.5 font-bold text-white shadow-lg"
      >
        收下奖励
      </button>
    </div>
  );
}

export function StartPanel({ emoji, hint, onStart, anim, note, startLabel, disabled }: {
  emoji: string; hint: string; onStart: () => void;
  anim?: string; note?: string; startLabel?: string; disabled?: boolean;
}) {
  return (
    <div className="py-6 text-center">
      <div className={`${anim || "anim-ride-float"} text-7xl`}>{emoji}</div>
      <p className="mx-auto mt-3 max-w-xs text-[var(--dim)]">{hint}</p>
      {note && <p className="mt-2 font-bold text-[var(--gold)]">{note}</p>}
      <button
        type="button"
        disabled={disabled}
        onClick={() => { sfx("click"); onStart(); }}
        className="mt-5 rounded-full bg-[var(--accent)] px-10 py-3 text-lg font-bold text-white shadow-lg disabled:opacity-40"
      >
        {startLabel ?? "开始游戏"}
      </button>
    </div>
  );
}

// ---------------- 打地鼠 ----------------
export function MoleGame({ onFinish, onClose }: GameProps) {
  const [phase, setPhase] = useState<"ready" | "playing" | "done">("ready");
  const [score, setScore] = useState(0);
  const [time, setTime] = useState(30);
  const [mole, setMole] = useState<{ idx: number; golden: boolean; id: number } | null>(null);
  const [result, setResult] = useState<GameResult | null>(null);
  const scoreRef = useRef(0);
  const finish = useOnceFinish(onFinish);

  useEffect(() => {
    if (phase !== "playing") return;
    const spawn = window.setInterval(() => {
      setMole({
        idx: Math.floor(Math.random() * 9),
        golden: Math.random() < 0.15,
        id: Date.now() + Math.random(),
      });
    }, 680);
    const tick = window.setInterval(() => {
      setTime((t) => {
        if (t <= 0.1) {
          window.clearInterval(tick);
          window.clearInterval(spawn);
          setMole(null);
          const s = scoreRef.current;
          const r: GameResult = {
            score: s, coins: s * 2, joy: s, prizes: [],
            label: s >= 30 ? "地鼠克星！手速惊人 🐹" : s >= 18 ? "敲得不错！" : "地鼠们跑得太快啦",
          };
          setResult(r);
          setPhase("done");
          sfx("win");
          finish(r);
          return 0;
        }
        return Math.round((t - 0.1) * 10) / 10;
      });
    }, 100);
    return () => { window.clearInterval(spawn); window.clearInterval(tick); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const whack = (idx: number) => {
    if (phase !== "playing" || !mole || mole.idx !== idx) return;
    const pts = mole.golden ? 3 : 1;
    scoreRef.current += pts;
    setScore(scoreRef.current);
    setMole(null);
    sfx(mole.golden ? "coin" : "hit");
  };

  if (phase === "ready")
    return <StartPanel emoji="🐹" hint="30 秒内敲冒头的地鼠，普通 1 分，金色地鼠 3 分！" onStart={() => setPhase("playing")} />;
  if (phase === "done" && result) return <DonePanel result={result} onClose={onClose} />;

  return (
    <div>
      <Hud items={[["⏰", `${Math.ceil(time)}s`], ["得分", `${score}`]]} />
      <div className="mx-auto grid max-w-sm grid-cols-3 gap-3">
        {Array.from({ length: 9 }, (_, i) => (
          <button
            key={i}
            type="button"
            aria-label={`地鼠洞 ${i + 1}`}
            onClick={() => whack(i)}
            className="relative aspect-square overflow-hidden rounded-3xl bg-[#3a2a12] shadow-inner"
            style={{ background: "radial-gradient(ellipse at 50% 85%, #17102e 55%, #4a3418 56%, #5d4220 100%)" }}
          >
            {mole?.idx === i && (
              <span
                key={mole.id}
                className="anim-mole-up absolute inset-0 flex items-center justify-center text-5xl sm:text-6xl"
                style={mole.golden ? { filter: "drop-shadow(0 0 10px gold) saturate(2)" } : undefined}
              >
                {mole.golden ? "🌟" : "🐹"}
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------------- 射气球 ----------------
interface Balloon { id: number; x: number; y: number; speed: number; hue: number; star: boolean }

export function BalloonGame({ onFinish, onClose }: GameProps) {
  const [phase, setPhase] = useState<"ready" | "playing" | "done">("ready");
  const [score, setScore] = useState(0);
  const [time, setTime] = useState(30);
  const [balloons, setBalloons] = useState<Balloon[]>([]);
  const [result, setResult] = useState<GameResult | null>(null);
  const scoreRef = useRef(0);
  const idRef = useRef(0);
  const finish = useOnceFinish(onFinish);

  useEffect(() => {
    if (phase !== "playing") return;
    const spawn = window.setInterval(() => {
      idRef.current += 1;
      setBalloons((bs) => [
        ...bs.slice(-14),
        {
          id: idRef.current,
          x: 4 + Math.random() * 86,
          y: 102,
          speed: 0.55 + Math.random() * 0.75,
          hue: Math.floor(Math.random() * 360),
          star: Math.random() < 0.1,
        },
      ]);
    }, 620);
    const move = window.setInterval(() => {
      setBalloons((bs) => bs.map((b) => ({ ...b, y: b.y - b.speed })).filter((b) => b.y > -12));
    }, 50);
    const tick = window.setInterval(() => {
      setTime((t) => {
        if (t <= 0.1) {
          window.clearInterval(tick);
          const s = scoreRef.current;
          const r: GameResult = {
            score: s, coins: s * 3, joy: s * 2, prizes: [],
            label: s >= 25 ? "神射手！气球全爆 🎈" : s >= 14 ? "打得准！" : "气球飘走啦，再练练",
          };
          setResult(r);
          setPhase("done");
          sfx("win");
          finish(r);
          return 0;
        }
        return Math.round((t - 0.1) * 10) / 10;
      });
    }, 100);
    return () => { window.clearInterval(spawn); window.clearInterval(move); window.clearInterval(tick); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const pop = (b: Balloon) => {
    scoreRef.current += b.star ? 3 : 1;
    setScore(scoreRef.current);
    setBalloons((bs) => bs.filter((x) => x.id !== b.id));
    sfx("pop");
  };

  if (phase === "ready")
    return <StartPanel emoji="🎈" hint="30 秒点爆上浮的气球，星星气球 3 分！" onStart={() => setPhase("playing")} />;
  if (phase === "done" && result) return <DonePanel result={result} onClose={onClose} />;

  return (
    <div>
      <Hud items={[["⏰", `${Math.ceil(time)}s`], ["得分", `${score}`]]} />
      <div
        className="relative mx-auto h-80 max-w-md overflow-hidden rounded-3xl"
        style={{ background: "linear-gradient(180deg,#1e1460,#33207e 70%,#45348f)" }}
      >
        {balloons.map((b) => (
          <button
            key={b.id}
            type="button"
            aria-label={b.star ? "星星气球" : "气球"}
            onClick={() => pop(b)}
            className="absolute flex h-14 w-14 -translate-x-1/2 items-center justify-center text-5xl"
            style={{ left: `${b.x}%`, top: `${b.y}%`, filter: b.star ? "drop-shadow(0 0 8px gold)" : `hue-rotate(${b.hue}deg)` }}
          >
            {b.star ? "⭐" : "🎈"}
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------------- 套圈 / 投篮 共用摆动指针 ----------------
function useOscillator(active: boolean, speed: number) {
  const [pos, setPos] = useState(0); // 0..100
  const dirRef = useRef(1);
  const posRef = useRef(0);
  useEffect(() => {
    if (!active) return;
    const iv = window.setInterval(() => {
      posRef.current += dirRef.current * speed;
      if (posRef.current >= 100) { posRef.current = 100; dirRef.current = -1; }
      if (posRef.current <= 0) { posRef.current = 0; dirRef.current = 1; }
      setPos(posRef.current);
    }, 16);
    return () => window.clearInterval(iv);
  }, [active, speed]);
  return { pos, posRef };
}

export function RingGame({ onFinish, onClose }: GameProps) {
  const [phase, setPhase] = useState<"ready" | "playing" | "done">("ready");
  const [round, setRound] = useState(0); // 已投圈数
  const [hits, setHits] = useState(0);
  const [target, setTarget] = useState(50);
  const [msg, setMsg] = useState("指针扫过奖品时点「投圈」！");
  const [result, setResult] = useState<GameResult | null>(null);
  const [flying, setFlying] = useState<number | null>(null);
  const hitsRef = useRef(0);
  const finish = useOnceFinish(onFinish);
  const { pos, posRef } = useOscillator(phase === "playing" && flying === null, 1.5 + round * 0.35);

  const throwRing = () => {
    if (flying !== null) return;
    const p = posRef.current;
    setFlying(p);
    sfx("throw");
    const dist = Math.abs(p - target);
    const hit = dist <= 7;
    window.setTimeout(() => {
      if (hit) { hitsRef.current += 1; setHits(hitsRef.current); sfx("coin"); setMsg("套中啦！🎉"); }
      else { sfx("fail"); setMsg(dist <= 14 ? "差一点点！" : "圈圈飞偏啦"); }
      const next = round + 1;
      setRound(next);
      setFlying(null);
      if (next >= 5) {
        const h = hitsRef.current;
        const r: GameResult = {
          score: h, coins: h * 25, joy: h * 8, prizes: [],
          label: h === 5 ? "五连中！套圈大师 ⭕" : h >= 3 ? "套圈高手！" : h >= 1 ? "套中啦，不错" : "一个没套中，下次加油",
        };
        setResult(r);
        setPhase("done");
        sfx("win");
        finish(r);
      } else {
        setTarget(15 + Math.random() * 70);
      }
    }, 450);
  };

  if (phase === "ready")
    return <StartPanel emoji="⭕" hint="5 个圈：指针摆动，扫过奖品正上方时投圈，越准越好！" onStart={() => { setTarget(15 + Math.random() * 70); setPhase("playing"); }} />;
  if (phase === "done" && result) return <DonePanel result={result} onClose={onClose} />;

  return (
    <div>
      <Hud items={[["圈", `${5 - round} 个`], ["套中", `${hits}`]]} />
      <div className="relative mx-auto h-44 max-w-md overflow-hidden rounded-3xl bg-black/25">
        <div className="absolute inset-x-4 bottom-6 flex justify-between text-3xl opacity-50">
          <span>🧸</span><span>🍭</span><span>🎁</span><span>🦄</span><span>🐼</span>
        </div>
        <div
          className="absolute bottom-14 -translate-x-1/2 text-5xl transition-all"
          style={{ left: `${target}%` }}
          aria-hidden
        >
          🏆
        </div>
        <div
          className="absolute bottom-4 h-24 w-1 -translate-x-1/2 rounded bg-[var(--gold)]"
          style={{ left: `${flying ?? pos}%` }}
          aria-hidden
        />
        {flying !== null && (
          <div className="absolute bottom-24 -translate-x-1/2 text-4xl" style={{ left: `${flying}%` }} aria-hidden>⭕</div>
        )}
      </div>
      <p className="mt-3 text-center font-bold">{msg}</p>
      <div className="mt-3 text-center">
        <button
          type="button"
          onClick={throwRing}
          disabled={flying !== null}
          className="rounded-full bg-[var(--accent)] px-10 py-3 text-lg font-bold text-white shadow-lg disabled:opacity-50"
        >
          投圈 ⭕
        </button>
      </div>
    </div>
  );
}

export function BasketGame({ onFinish, onClose }: GameProps) {
  const [phase, setPhase] = useState<"ready" | "playing" | "done">("ready");
  const [balls, setBalls] = useState(0);
  const [made, setMade] = useState(0);
  const [msg, setMsg] = useState("指针进绿色区时点「投篮」！");
  const [result, setResult] = useState<GameResult | null>(null);
  const [shooting, setShooting] = useState(false);
  const madeRef = useRef(0);
  const finish = useOnceFinish(onFinish);
  const { pos, posRef } = useOscillator(phase === "playing" && !shooting, 1.7 + balls * 0.18);
  const green: [number, number] = [44, 56];

  const shoot = () => {
    if (shooting) return;
    const p = posRef.current;
    setShooting(true);
    sfx("throw");
    const inGreen = p >= green[0] && p <= green[1];
    const near = p >= green[0] - 8 && p <= green[1] + 8;
    const ok = inGreen || (near && Math.random() < 0.4);
    window.setTimeout(() => {
      if (ok) { madeRef.current += 1; setMade(madeRef.current); sfx("coin"); setMsg(inGreen ? "空心入网！🏀" : "擦板进了！"); }
      else { sfx("fail"); setMsg("打铁啦……"); }
      const next = balls + 1;
      setBalls(next);
      setShooting(false);
      if (next >= 10) {
        const m = madeRef.current;
        const r: GameResult = {
          score: m, coins: m * 12, joy: m * 6, prizes: [],
          label: m >= 8 ? "投篮机器！🏀" : m >= 5 ? "手感火热" : m >= 2 ? "进了几个" : "篮筐盖了盖子",
        };
        setResult(r);
        setPhase("done");
        sfx("win");
        finish(r);
      }
    }, 500);
  };

  if (phase === "ready")
    return <StartPanel emoji="🏀" hint="10 个球：指针扫过绿色区时投篮，黄色区也有机会擦板进！" onStart={() => setPhase("playing")} />;
  if (phase === "done" && result) return <DonePanel result={result} onClose={onClose} />;

  return (
    <div>
      <Hud items={[["球", `${10 - balls} 个`], ["命中", `${made}`]]} />
      <div className="relative mx-auto h-36 max-w-md overflow-hidden rounded-3xl bg-black/25">
        <div className="absolute right-6 top-4 text-6xl" aria-hidden>🏀</div>
        <div className="absolute bottom-10 left-1/2 -translate-x-1/2 text-5xl" aria-hidden>🗑️</div>
        <div className="absolute inset-x-4 bottom-4 h-4 overflow-hidden rounded-full bg-white/15">
          <div className="absolute inset-y-0 bg-yellow-400/70" style={{ left: `${green[0] - 8}%`, width: `${green[1] - green[0] + 16}%` }} />
          <div className="absolute inset-y-0 bg-green-400" style={{ left: `${green[0]}%`, width: `${green[1] - green[0]}%` }} />
          <div className="absolute inset-y-0 w-1.5 -translate-x-1/2 bg-white shadow" style={{ left: `${pos}%` }} />
        </div>
      </div>
      <p className="mt-3 text-center font-bold">{msg}</p>
      <div className="mt-3 text-center">
        <button
          type="button"
          onClick={shoot}
          disabled={shooting}
          className="rounded-full bg-[var(--accent)] px-10 py-3 text-lg font-bold text-white shadow-lg disabled:opacity-50"
        >
          投篮 🏀
        </button>
      </div>
    </div>
  );
}

// ---------------- 抓娃娃 ----------------
export function ClawGame({ onFinish, onClose }: GameProps) {
  const [phase, setPhase] = useState<"ready" | "playing" | "done">("ready");
  const [dolls, setDolls] = useState<Prize[]>([]);
  const [tries, setTries] = useState(0);
  const [caught, setCaught] = useState<string[]>([]);
  const [clawState, setClawState] = useState<"move" | "drop" | "rise">("move");
  const [msg, setMsg] = useState("爪子移到娃娃正上方时点「抓」！");
  const [result, setResult] = useState<GameResult | null>(null);
  const caughtRef = useRef<string[]>([]);
  const finish = useOnceFinish(onFinish);
  const { pos, posRef } = useOscillator(phase === "playing" && clawState === "move", 1.1);
  const slots = [10, 30, 50, 70, 90];

  const start = () => {
    const shuffled = [...PRIZES].sort(() => Math.random() - 0.5).slice(0, 5);
    setDolls(shuffled);
    setPhase("playing");
  };

  const grab = () => {
    if (clawState !== "move") return;
    const p = posRef.current;
    setClawState("drop");
    sfx("throw");
    window.setTimeout(() => {
      let bestIdx = -1;
      let bestDist = 999;
      slots.forEach((s, i) => {
        const d = Math.abs(s - p);
        if (d < bestDist) { bestDist = d; bestIdx = i; }
      });
      const doll = bestIdx >= 0 ? dolls[bestIdx] : undefined;
      const success = doll !== undefined && bestDist <= 8 && Math.random() < 0.85;
      if (success && doll) {
        caughtRef.current = [...caughtRef.current, doll.id];
        setCaught(caughtRef.current);
        sfx("coin");
        setMsg(`抓到 ${doll.emoji} ${doll.name}！`);
        setDolls((ds) => ds.map((d, i) => (i === bestIdx ? PRIZES[Math.floor(Math.random() * PRIZES.length)] ?? d : d)));
      } else {
        sfx("fail");
        setMsg(bestDist <= 8 ? "娃娃滑掉啦……😿" : "抓了个空气");
      }
      setClawState("rise");
      window.setTimeout(() => {
        const next = tries + 1;
        setTries(next);
        setClawState("move");
        if (next >= 3) {
          const c = caughtRef.current;
          const r: GameResult = {
            score: c.length, coins: c.length * 40, joy: c.length * 30, prizes: c,
            label: c.length === 3 ? "三连抓！娃娃机之王 🧸" : c.length >= 1 ? "抓到娃娃啦！" : "娃娃们太狡猾了",
          };
          setResult(r);
          setPhase("done");
          sfx("win");
          finish(r);
        }
      }, 550);
    }, 650);
  };

  if (phase === "ready")
    return <StartPanel emoji="🧸" hint="3 次机会：爪子左右移动，看准时机抓，抓到的娃娃进收藏架！" onStart={start} />;
  if (phase === "done" && result) return <DonePanel result={result} onClose={onClose} />;

  const clawY = clawState === "drop" ? 62 : 6;
  return (
    <div>
      <Hud items={[["机会", `${3 - tries} 次`], ["已抓", `${caught.length}`]]} />
      <div
        className="relative mx-auto h-72 max-w-md overflow-hidden rounded-3xl border-4 border-pink-300/40"
        style={{ background: "linear-gradient(180deg,#3b1d5e,#55246e 75%,#6d2b7a)" }}
      >
        <div className="absolute inset-x-0 top-0 h-3 bg-pink-300/50" />
        <div
          className="absolute top-0 w-0.5 bg-white/70 transition-all duration-500"
          style={{ left: `${pos}%`, height: `${clawY}%` }}
          aria-hidden
        />
        <div
          className="absolute -translate-x-1/2 text-4xl transition-all duration-500"
          style={{ left: `${pos}%`, top: `${clawY}%` }}
          aria-hidden
        >
          🪝
        </div>
        {dolls.map((d, i) => (
          <div
            key={`${d.id}-${i}`}
            className="absolute bottom-4 -translate-x-1/2 text-5xl"
            style={{ left: `${slots[i] ?? 50}%` }}
            aria-hidden
          >
            {d.emoji}
          </div>
        ))}
        <div className="absolute inset-x-0 bottom-0 h-3 bg-pink-300/50" />
      </div>
      <p className="mt-3 text-center font-bold">{msg}</p>
      <div className="mt-3 text-center">
        <button
          type="button"
          onClick={grab}
          disabled={clawState !== "move"}
          className="rounded-full bg-[var(--accent)] px-10 py-3 text-lg font-bold text-white shadow-lg disabled:opacity-50"
        >
          抓！🪝
        </button>
      </div>
    </div>
  );
}

// ---------------- 碰碰车 ----------------
interface Car { id: number; x: number; y: number; vx: number; vy: number; hue: number }

export function BumperGame({ onFinish, onClose }: GameProps) {
  const [phase, setPhase] = useState<"ready" | "playing" | "done">("ready");
  const [score, setScore] = useState(0);
  const [misses, setMisses] = useState(0);
  const [cars, setCars] = useState<Car[]>([]);
  const [result, setResult] = useState<GameResult | null>(null);
  const scoreRef = useRef(0);
  const missRef = useRef(0);
  const idRef = useRef(0);
  const finish = useOnceFinish(onFinish);

  useEffect(() => {
    if (phase !== "playing") return;
    const spawn = window.setInterval(() => {
      idRef.current += 1;
      const angle = Math.random() * Math.PI * 2;
      const x = 50 + Math.cos(angle) * 52;
      const y = 50 + Math.sin(angle) * 52;
      const speed = 0.55 + Math.random() * 0.5 + scoreRef.current * 0.012;
      const dx = 50 - x;
      const dy = 50 - y;
      const len = Math.hypot(dx, dy) || 1;
      setCars((cs) => [
        ...cs.slice(-11),
        { id: idRef.current, x, y, vx: (dx / len) * speed, vy: (dy / len) * speed, hue: Math.floor(Math.random() * 360) },
      ]);
    }, 900);
    const move = window.setInterval(() => {
      setCars((cs) => {
        const next: Car[] = [];
        for (const c of cs) {
          const nx = c.x + c.vx;
          const ny = c.y + c.vy;
          if (Math.hypot(nx - 50, ny - 50) < 7) {
            missRef.current += 1;
            setMisses(missRef.current);
            sfx("fail");
            if (missRef.current >= 3) {
              const s = scoreRef.current;
              const r: GameResult = {
                score: s, coins: s * 4, joy: s * 2, prizes: [],
                label: s >= 20 ? "碰碰车冠军！🚗" : s >= 10 ? "撞得漂亮！" : "被撞晕啦",
              };
              setResult(r);
              setPhase("done");
              sfx("win");
              finish(r);
            }
          } else {
            next.push({ ...c, x: nx, y: ny });
          }
        }
        return next;
      });
    }, 50);
    return () => { window.clearInterval(spawn); window.clearInterval(move); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const smash = (car: Car) => {
    scoreRef.current += 1;
    setScore(scoreRef.current);
    setCars((cs) => cs.filter((c) => c.id !== car.id));
    sfx("hit");
  };

  if (phase === "ready")
    return <StartPanel emoji="🚗" hint="小车从四面八方冲向中心，点掉它们！漏掉 3 辆就结束。" onStart={() => setPhase("playing")} />;
  if (phase === "done" && result) return <DonePanel result={result} onClose={onClose} />;

  return (
    <div>
      <Hud items={[["撞飞", `${score}`], ["漏掉", `${"💥".repeat(misses)}${"🤍".repeat(3 - misses)}`]]} />
      <div
        className="relative mx-auto aspect-square max-w-md overflow-hidden rounded-3xl"
        style={{ background: "radial-gradient(circle at 50% 50%, #4a348f 0%, #2a1a5e 65%, #1c1145 100%)" }}
      >
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-5xl" aria-hidden>🎯</div>
        {cars.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-label="碰碰车"
            onClick={() => smash(c)}
            className="absolute flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center text-4xl"
            style={{ left: `${c.x}%`, top: `${c.y}%`, filter: `hue-rotate(${c.hue}deg)` }}
          >
            🚗
          </button>
        ))}
      </div>
    </div>
  );
}
