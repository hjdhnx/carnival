// 打弹珠（弹珠机）/ 推币机：Canvas 物理小游戏
import { useEffect, useRef, useState } from "react";
import { PRIZES, sfx } from "./game";
import {
  DonePanel, Hud, StartPanel, useOnceFinish,
  type GameProps, type GameResult,
} from "./minigames";

function setupCanvas(canvas: HTMLCanvasElement, w: number, h: number) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const ctx = canvas.getContext("2d");
  if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

// ---------------- 打弹珠 🔮 ----------------
const PW = 360;
const PH = 520;

interface Bumper { x: number; y: number; r: number; color: string; flash: number }
interface Star { x: number; y: number; r: number; cooldown: number }

export function PinballGame({ onFinish, onClose }: GameProps) {
  const [phase, setPhase] = useState<"ready" | "playing" | "done">("ready");
  const [score, setScore] = useState(0);
  const [ballsLeft, setBallsLeft] = useState(3);
  const [result, setResult] = useState<GameResult | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const finish = useOnceFinish(onFinish);
  const flipRef = useRef({ left: false, right: false });

  useEffect(() => {
    if (phase !== "playing") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = setupCanvas(canvas, PW, PH);
    if (!ctx) return;

    const bumpers: Bumper[] = [
      { x: 90, y: 120, r: 24, color: "#ff6b9d", flash: 0 },
      { x: 180, y: 85, r: 24, color: "#ffd166", flash: 0 },
      { x: 270, y: 120, r: 24, color: "#4ecdc4", flash: 0 },
      { x: 130, y: 205, r: 22, color: "#a78bfa", flash: 0 },
      { x: 235, y: 205, r: 22, color: "#ff9f43", flash: 0 },
    ];
    const pegs: { x: number; y: number }[] = [];
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 6; col++) {
        pegs.push({ x: 55 + col * 50 + (row % 2) * 25, y: 285 + row * 42 });
      }
    }
    const stars: Star[] = [
      { x: 60, y: 55, r: 15, cooldown: 0 },
      { x: 300, y: 55, r: 15, cooldown: 0 },
      { x: 180, y: 160, r: 15, cooldown: 0 },
    ];

    let ball = { x: 180, y: 30, vx: 60, vy: 0, r: 10, active: true };
    let balls = 3;
    let total = 0;
    let respawnAt = 0;
    // 挡板角度：左挡板静止时向下倾斜，抬起时向上
    let leftAngle = 0.5; // 弧度，相对水平向右下
    let rightAngle = Math.PI - 0.5;
    const leftPivot = { x: 108, y: 468 };
    const rightPivot = { x: 252, y: 468 };
    const flipLen = 58;
    let raf = 0;
    let last = performance.now();
    let ended = false;

    const launch = () => {
      ball = {
        x: 120 + Math.random() * 120, y: 28,
        vx: (Math.random() - 0.5) * 160, vy: 40, r: 10, active: true,
      };
    };
    launch();

    const addScore = (pts: number) => {
      total += pts;
      setScore(total);
    };

    const collideCircle = (cx: number, cy: number, cr: number, boost: number): boolean => {
      const dx = ball.x - cx;
      const dy = ball.y - cy;
      const dist = Math.hypot(dx, dy);
      const min = cr + ball.r;
      if (dist >= min || dist === 0) return false;
      const nx = dx / dist;
      const ny = dy / dist;
      ball.x = cx + nx * min;
      ball.y = cy + ny * min;
      const dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) {
        ball.vx -= 2 * dot * nx;
        ball.vy -= 2 * dot * ny;
      }
      if (boost > 0) {
        ball.vx += nx * boost;
        ball.vy += ny * boost;
      }
      return true;
    };

    const collideSegment = (
      ax: number, ay: number, bx: number, by: number, kick: number,
    ) => {
      const abx = bx - ax;
      const aby = by - ay;
      const t = Math.max(0, Math.min(1,
        ((ball.x - ax) * abx + (ball.y - ay) * aby) / (abx * abx + aby * aby)));
      const cx = ax + abx * t;
      const cy = ay + aby * t;
      const dx = ball.x - cx;
      const dy = ball.y - cy;
      const dist = Math.hypot(dx, dy);
      const min = ball.r + 6;
      if (dist >= min || dist === 0) return;
      const nx = dx / dist;
      const ny = dy / dist;
      ball.x = cx + nx * min;
      ball.y = cy + ny * min;
      const dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) {
        ball.vx -= 1.7 * dot * nx;
        ball.vy -= 1.7 * dot * ny;
      }
      if (kick > 0) {
        // 挡板抬起：沿法线 + 向上弹射，越靠尖端力越大
        const power = kick * (0.45 + t * 0.9);
        ball.vx += nx * power * 0.55;
        ball.vy = Math.min(ball.vy, -power);
        sfx("hit");
      }
    };

    const step = (dt: number, now: number) => {
      // 挡板角度趋近目标
      const leftTarget = flipRef.current.left ? -0.55 : 0.5;
      const rightTarget = flipRef.current.right ? Math.PI + 0.55 : Math.PI - 0.5;
      const leftPrev = leftAngle;
      const rightPrev = rightAngle;
      const speed = 18 * dt;
      leftAngle += Math.max(-speed, Math.min(speed, leftTarget - leftAngle));
      rightAngle += Math.max(-speed, Math.min(speed, rightTarget - rightAngle));
      leftAngle = Math.max(-0.55, Math.min(0.5, leftAngle));
      rightAngle = Math.max(Math.PI - 0.5, Math.min(Math.PI + 0.55, rightAngle));
      const leftMoving = leftAngle < leftPrev - 0.001;
      const rightMoving = rightAngle > rightPrev + 0.001;

      if (!ball.active) {
        if (now >= respawnAt && balls > 0) launch();
        return;
      }
      ball.vy += 950 * dt; // 重力
      ball.vx *= 0.999;
      ball.vy *= 0.999;
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;

      // 墙壁
      if (ball.x < ball.r + 4) { ball.x = ball.r + 4; ball.vx = Math.abs(ball.vx) * 0.82; }
      if (ball.x > PW - ball.r - 4) { ball.x = PW - ball.r - 4; ball.vx = -Math.abs(ball.vx) * 0.82; }
      if (ball.y < ball.r + 4) { ball.y = ball.r + 4; ball.vy = Math.abs(ball.vy) * 0.82; }

      for (const b of bumpers) {
        if (collideCircle(b.x, b.y, b.r, 260)) {
          b.flash = 1;
          addScore(10);
          sfx("pop");
        }
      }
      for (const p of pegs) collideCircle(p.x, p.y, 4, 0);
      for (const st of stars) {
        if (st.cooldown > 0) { st.cooldown -= dt; continue; }
        if (collideCircle(st.x, st.y, st.r, 180)) {
          st.cooldown = 4;
          addScore(50);
          sfx("coin");
        }
      }
      // 两侧斜坡导向挡板
      collideSegment(4, 415, leftPivot.x, leftPivot.y, 0);
      collideSegment(PW - 4, 415, rightPivot.x, rightPivot.y, 0);
      // 挡板
      const lt = { x: leftPivot.x + Math.cos(leftAngle) * flipLen, y: leftPivot.y + Math.sin(leftAngle) * flipLen };
      const rt = { x: rightPivot.x + Math.cos(rightAngle) * flipLen, y: rightPivot.y + Math.sin(rightAngle) * flipLen };
      collideSegment(leftPivot.x, leftPivot.y, lt.x, lt.y, leftMoving ? 620 : 0);
      collideSegment(rightPivot.x, rightPivot.y, rt.x, rt.y, rightMoving ? 620 : 0);

      // 掉出底部
      if (ball.y > PH + 16) {
        ball.active = false;
        balls -= 1;
        setBallsLeft(Math.max(0, balls));
        sfx("fail");
        if (balls <= 0) {
          ended = true;
          const r: GameResult = {
            score: total,
            coins: Math.floor(total / 5),
            joy: Math.floor(total / 10),
            prizes: [],
            label: total >= 400 ? "弹珠大师！钢珠听你的 🔮" : total >= 200 ? "弹得漂亮！" : total >= 80 ? "挡板用得不错" : "钢珠太滑啦，再来一局",
          };
          setResult(r);
          setPhase("done");
          sfx("win");
          finish(r);
        } else {
          respawnAt = now + 700;
        }
      }
    };

    const draw = () => {
      ctx.clearRect(0, 0, PW, PH);
      const grad = ctx.createLinearGradient(0, 0, 0, PH);
      grad.addColorStop(0, "#2a1a5e");
      grad.addColorStop(1, "#1c1145");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, PW, PH);
      ctx.strokeStyle = "rgba(255,209,102,0.5)";
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, PW - 4, PH - 4);
      // 星星
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (const st of stars) {
        ctx.globalAlpha = st.cooldown > 0 ? 0.25 : 1;
        ctx.font = "30px serif";
        ctx.fillText("⭐", st.x, st.y);
      }
      ctx.globalAlpha = 1;
      // 挡板圆盘
      for (const b of bumpers) {
        b.flash = Math.max(0, b.flash - 0.06);
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r + b.flash * 5, 0, Math.PI * 2);
        ctx.fillStyle = b.color;
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = b.flash > 0 ? "#ffffff" : "rgba(255,255,255,0.55)";
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r * 0.45, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255,255,255,0.85)";
        ctx.fill();
        ctx.fillStyle = "#241a4d";
        ctx.font = "bold 11px sans-serif";
        ctx.fillText("+10", b.x, b.y);
      }
      // 钉子
      ctx.fillStyle = "#cfc4ff";
      for (const p of pegs) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      // 斜坡
      ctx.strokeStyle = "#ffd166";
      ctx.lineWidth = 7;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(4, 415); ctx.lineTo(leftPivot.x, leftPivot.y);
      ctx.moveTo(PW - 4, 415); ctx.lineTo(rightPivot.x, rightPivot.y);
      ctx.stroke();
      // 挡板
      const lt = { x: leftPivot.x + Math.cos(leftAngle) * flipLen, y: leftPivot.y + Math.sin(leftAngle) * flipLen };
      const rt = { x: rightPivot.x + Math.cos(rightAngle) * flipLen, y: rightPivot.y + Math.sin(rightAngle) * flipLen };
      ctx.lineWidth = 13;
      ctx.strokeStyle = flipRef.current.left ? "#ff6b9d" : "#ff8fb5";
      ctx.beginPath(); ctx.moveTo(leftPivot.x, leftPivot.y); ctx.lineTo(lt.x, lt.y); ctx.stroke();
      ctx.strokeStyle = flipRef.current.right ? "#4ecdc4" : "#7fe0d8";
      ctx.beginPath(); ctx.moveTo(rightPivot.x, rightPivot.y); ctx.lineTo(rt.x, rt.y); ctx.stroke();
      ctx.fillStyle = "#fff";
      for (const p of [leftPivot, rightPivot]) {
        ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, Math.PI * 2); ctx.fill();
      }
      // 钢珠
      if (ball.active) {
        const bg = ctx.createRadialGradient(ball.x - 3, ball.y - 3, 1, ball.x, ball.y, ball.r);
        bg.addColorStop(0, "#ffffff");
        bg.addColorStop(0.5, "#c9d4e8");
        bg.addColorStop(1, "#5a6b8c");
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
        ctx.fillStyle = bg;
        ctx.fill();
      } else if (balls > 0) {
        ctx.fillStyle = "#b9aede";
        ctx.font = "bold 16px sans-serif";
        ctx.fillText("下一颗钢珠发射中…", PW / 2, 60);
      }
    };

    const loop = (now: number) => {
      if (ended) return;
      const dt = Math.max(0, Math.min(0.033, (now - last) / 1000));
      last = now;
      const sub = 3;
      for (let i = 0; i < sub; i++) step(dt / sub, now);
      draw();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const keyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") flipRef.current.left = true;
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") flipRef.current.right = true;
    };
    const keyUp = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") flipRef.current.left = false;
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") flipRef.current.right = false;
    };
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
      flipRef.current = { left: false, right: false };
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  if (phase === "ready")
    return (
      <StartPanel
        emoji="🔮"
        hint="3 颗钢珠：撞彩色圆盘 +10，撞星星 +50！点屏幕左/右半边（或按住下方按钮）抬起挡板，把钢珠弹回去，别让它掉下去！"
        onStart={() => setPhase("playing")}
      />
    );
  if (phase === "done" && result) return <DonePanel result={result} onClose={onClose} />;

  const setFlip = (side: "left" | "right", down: boolean) => {
    flipRef.current[side] = down;
  };
  const canvasPointer = (e: React.PointerEvent<HTMLCanvasElement>, down: boolean) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const side = e.clientX - rect.left < rect.width / 2 ? "left" : "right";
    setFlip(side, down);
  };

  return (
    <div>
      <Hud items={[["得分", `${score}`], ["钢珠", `${"🔮".repeat(ballsLeft)}${"⚪".repeat(3 - ballsLeft)}`]]} />
      <canvas
        ref={canvasRef}
        role="button"
        aria-label="打弹珠台面，点左半边抬左挡板，点右半边抬右挡板"
        className="mx-auto block w-full max-w-[360px] touch-none select-none rounded-3xl"
        style={{ aspectRatio: `${PW}/${PH}` }}
        onPointerDown={(e) => { e.preventDefault(); canvasPointer(e, true); }}
        onPointerUp={(e) => canvasPointer(e, false)}
        onPointerLeave={() => { flipRef.current = { left: false, right: false }; }}
        onPointerCancel={() => { flipRef.current = { left: false, right: false }; }}
        onContextMenu={(e) => e.preventDefault()}
      />
      <div className="mx-auto mt-3 flex max-w-[360px] gap-3">
        <button
          type="button"
          aria-label="左挡板（按住抬起）"
          className="flex-1 touch-none select-none rounded-full bg-[#ff6b9d] py-3.5 text-lg font-bold text-white shadow-lg active:brightness-125"
          onPointerDown={(e) => { e.preventDefault(); setFlip("left", true); }}
          onPointerUp={() => setFlip("left", false)}
          onPointerLeave={() => setFlip("left", false)}
          onPointerCancel={() => setFlip("left", false)}
          onContextMenu={(e) => e.preventDefault()}
        >
          ⬅ 左挡板
        </button>
        <button
          type="button"
          aria-label="右挡板（按住抬起）"
          className="flex-1 touch-none select-none rounded-full bg-[#4ecdc4] py-3.5 text-lg font-bold text-[#0b3d3a] shadow-lg active:brightness-110"
          onPointerDown={(e) => { e.preventDefault(); setFlip("right", true); }}
          onPointerUp={() => setFlip("right", false)}
          onPointerLeave={() => setFlip("right", false)}
          onPointerCancel={() => setFlip("right", false)}
          onContextMenu={(e) => e.preventDefault()}
        >
          右挡板 ➡
        </button>
      </div>
      <p className="mt-2 text-center text-xs text-[var(--dim)]">按住抬起挡板把钢珠弹回去 · 圆盘 +10 · 星星 +50</p>
    </div>
  );
}

// ---------------- 推币机 🪙 ----------------
const CW = 360;
const CH = 430;
const PLAT = { left: 24, right: 336, bottom: 352 };
const COIN_R = 15;

type CoinKind = "normal" | "star" | "gem";
interface Coin { x: number; y: number; vx: number; vy: number; kind: CoinKind; drop: number }
interface Falling { x: number; y: number; vy: number; kind: CoinKind; alpha: number }

export function CoinPusherGame({ onFinish, onClose }: GameProps) {
  const [phase, setPhase] = useState<"ready" | "playing" | "done">("ready");
  const [tokens, setTokens] = useState(20);
  const [collected, setCollected] = useState(0);
  const [earnedCoins, setEarnedCoins] = useState(0);
  const [result, setResult] = useState<GameResult | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const finish = useOnceFinish(onFinish);
  const dropQueueRef = useRef<number[]>([]);
  const endRef = useRef(false);

  useEffect(() => {
    if (phase !== "playing") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = setupCanvas(canvas, CW, CH);
    if (!ctx) return;

    // 预置约 60 枚币（含金币和宝石）
    const coins: Coin[] = [];
    const kinds: CoinKind[] = [];
    for (let i = 0; i < 63; i++) kinds.push(i < 6 ? "star" : i < 9 ? "gem" : "normal");
    kinds.sort(() => Math.random() - 0.5);
    let ki = 0;
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 9; col++) {
        coins.push({
          x: 55 + col * 31.5 + (row % 2) * 8 + (Math.random() - 0.5) * 4,
          y: 172 + row * 27 + (Math.random() - 0.5) * 3,
          vx: 0, vy: 0,
          kind: kinds[ki++] ?? "normal",
          drop: 0,
        });
      }
    }
    const falling: Falling[] = [];
    let tokensLeft = 20;
    let got = 0;
    let earned = 0;
    let gems = 0;
    let lastDropAt = 0;
    let startedAt = performance.now();
    let raf = 0;
    let last = performance.now();
    let ended = false;

    const valueOf = (k: CoinKind) => (k === "star" ? 15 : k === "gem" ? 30 : 3);

    const doFinish = () => {
      if (ended) return;
      ended = true;
      const prizes: string[] = [];
      for (let i = 0; i < gems; i++) {
        const p = PRIZES[Math.floor(Math.random() * PRIZES.length)];
        if (p) prizes.push(p.id);
      }
      const r: GameResult = {
        score: got,
        coins: earned,
        joy: got * 2 + gems * 10,
        prizes,
        label: gems > 0 ? `推下宝石啦！💎×${gems}` : got >= 25 ? "币山崩塌，大丰收！🪙" : got >= 12 ? "推得不错！" : got >= 1 ? "有币掉下来啦" : "币堆纹丝不动……换个位置投",
      };
      setResult(r);
      setPhase("done");
      sfx("win");
      finish(r);
    };

    const step = (dt: number, now: number) => {
      // 处理投币队列
      while (dropQueueRef.current.length > 0 && tokensLeft > 0) {
        const x = dropQueueRef.current.shift() ?? CW / 2;
        tokensLeft -= 1;
        setTokens(tokensLeft);
        lastDropAt = now;
        coins.push({
          x: Math.max(PLAT.left + COIN_R, Math.min(PLAT.right - COIN_R, x)),
          y: 118, vx: 0, vy: 30, kind: "normal", drop: 1,
        });
        sfx("coin");
      }
      if (endRef.current) { doFinish(); return; }
      // 投完 12 秒自动结算
      if (tokensLeft <= 0 && lastDropAt > 0 && now - lastDropAt > 12000) { doFinish(); return; }

      // 推板往返：前沿 y 在 78..138 之间
      const t = (now - startedAt) / 1000;
      const pusherFront = 114 + Math.sin(t * 1.9) * 32;
      const pusherVel = Math.cos(t * 1.9) * 32 * 1.9;

      for (const c of coins) {
        if (c.drop > 0) c.drop = Math.max(0, c.drop - dt * 2.4);
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.vx *= 0.86;
        c.vy *= 0.86;
        // 推板推动
        if (c.y - COIN_R < pusherFront && c.y > pusherFront - 46) {
          c.y = pusherFront + COIN_R;
          if (pusherVel > 0) c.vy = Math.max(c.vy, pusherVel * 0.9);
        }
        // 左右墙
        if (c.x < PLAT.left + COIN_R) { c.x = PLAT.left + COIN_R; c.vx = Math.abs(c.vx) * 0.4; }
        if (c.x > PLAT.right - COIN_R) { c.x = PLAT.right - COIN_R; c.vx = -Math.abs(c.vx) * 0.4; }
        if (c.y < 46 + COIN_R) c.y = 46 + COIN_R;
      }
      // 币币推挤（两轮迭代让力传导）
      for (let iter = 0; iter < 3; iter++) {
        for (let i = 0; i < coins.length; i++) {
          const a = coins[i];
          if (!a) continue;
          for (let j = i + 1; j < coins.length; j++) {
            const b = coins[j];
            if (!b) continue;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const distSq = dx * dx + dy * dy;
            const min = COIN_R * 2 - 1;
            if (distSq >= min * min || distSq === 0) continue;
            const dist = Math.sqrt(distSq);
            const push = ((min - dist) / dist) * 0.5;
            const px = dx * push;
            const py = dy * push;
            a.x -= px; a.y -= py;
            b.x += px; b.y += py;
            b.vx += px * 2.2; b.vy += py * 2.2;
            a.vx -= px * 2.2; a.vy -= py * 2.2;
          }
        }
      }
      // 掉下台面下边缘
      for (let i = coins.length - 1; i >= 0; i--) {
        const c = coins[i];
        if (!c) continue;
        if (c.y > PLAT.bottom + 2) {
          coins.splice(i, 1);
          falling.push({ x: c.x, y: c.y, vy: 60, kind: c.kind, alpha: 1 });
          got += 1;
          earned += valueOf(c.kind);
          if (c.kind === "gem") gems += 1;
          setCollected(got);
          setEarnedCoins(earned);
          sfx(c.kind === "normal" ? "coin" : "unlock");
        }
      }
      for (let i = falling.length - 1; i >= 0; i--) {
        const f = falling[i];
        if (!f) continue;
        f.vy += 900 * dt;
        f.y += f.vy * dt;
        f.alpha -= dt * 1.6;
        if (f.alpha <= 0 || f.y > CH + 30) falling.splice(i, 1);
      }
      return pusherFront;
    };

    const drawCoin = (x: number, y: number, kind: CoinKind, scale: number, alpha: number) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.beginPath();
      ctx.arc(0, 2, COIN_R, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, COIN_R, 0, Math.PI * 2);
      const g = ctx.createRadialGradient(-5, -5, 2, 0, 0, COIN_R);
      if (kind === "gem") { g.addColorStop(0, "#b8f4ff"); g.addColorStop(1, "#2aa7c9"); }
      else if (kind === "star") { g.addColorStop(0, "#fff3b0"); g.addColorStop(1, "#f0a500"); }
      else { g.addColorStop(0, "#ffe9a8"); g.addColorStop(1, "#d9a441"); }
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = kind === "gem" ? "#e8fbff" : "#8a5a00";
      ctx.stroke();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if (kind === "star") { ctx.font = "15px serif"; ctx.fillText("🌟", 0, 1); }
      else if (kind === "gem") { ctx.font = "16px serif"; ctx.fillText("💎", 0, 1); }
      else {
        ctx.fillStyle = "#8a5a00";
        ctx.font = "bold 13px sans-serif";
        ctx.fillText("¥", 0, 1);
      }
      ctx.restore();
    };

    const draw = (pusherFront: number) => {
      ctx.clearRect(0, 0, CW, CH);
      // 机台
      const grad = ctx.createLinearGradient(0, 0, 0, CH);
      grad.addColorStop(0, "#3b1d5e");
      grad.addColorStop(1, "#241a4d");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, CW, CH);
      // 台面
      ctx.fillStyle = "#55246e";
      ctx.fillRect(PLAT.left, 40, PLAT.right - PLAT.left, PLAT.bottom - 40);
      ctx.strokeStyle = "rgba(255,209,102,0.65)";
      ctx.lineWidth = 3;
      ctx.strokeRect(PLAT.left, 40, PLAT.right - PLAT.left, PLAT.bottom - 40);
      // 出币口
      ctx.fillStyle = "#17102e";
      ctx.fillRect(PLAT.left, PLAT.bottom + 4, PLAT.right - PLAT.left, 44);
      ctx.fillStyle = "#ffd166";
      ctx.font = "bold 14px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("🪙 出 币 口 🪙", CW / 2, PLAT.bottom + 26);
      // 投币提示区
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      ctx.fillRect(PLAT.left, 40, PLAT.right - PLAT.left, 40);
      ctx.fillStyle = "#b9aede";
      ctx.font = "12px sans-serif";
      ctx.fillText(tokensLeft > 0 ? "👆 点台面上方投币，选好位置！" : "推板继续推…等币掉下来", CW / 2, 58);
      // 推板
      ctx.fillStyle = "#ff6b9d";
      ctx.fillRect(PLAT.left + 4, pusherFront - 34, PLAT.right - PLAT.left - 8, 34);
      ctx.fillStyle = "#ffd166";
      ctx.fillRect(PLAT.left + 4, pusherFront - 6, PLAT.right - PLAT.left - 8, 6);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 15px sans-serif";
      ctx.fillText("推 推 推", CW / 2, pusherFront - 19);
      // 币（按 y 排序画出堆叠感）
      const sorted = [...coins].sort((a, b) => a.y - b.y);
      for (const c of sorted) {
        drawCoin(c.x, c.y - c.drop * 26, c.kind, 1 + c.drop * 0.55, 1);
      }
      for (const f of falling) drawCoin(f.x, f.y, f.kind, 1, Math.max(0, f.alpha));
    };

    const loop = (now: number) => {
      if (ended) return;
      const dt = Math.max(0, Math.min(0.033, (now - last) / 1000));
      last = now;
      const front = step(dt, now) ?? 108;
      if (!ended) draw(front);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  if (phase === "ready")
    return (
      <StartPanel
        emoji="🪙"
        hint="你有 20 枚投币：点台面上方任意位置投币，推板会把币堆往前推，掉下台面的币归你！普通 +3 金币，🌟金币 +15，💎宝石 +30 还送奖品进收藏架！"
        onStart={() => { endRef.current = false; setPhase("playing"); }}
      />
    );
  if (phase === "done" && result) return <DonePanel result={result} onClose={onClose} />;

  const dropAt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * CW;
    dropQueueRef.current.push(x);
  };

  return (
    <div>
      <Hud items={[
        ["投币", `${tokens} 枚`],
        ["已推下", `${collected} 枚`],
        ["已赚", `🪙${earnedCoins}`],
      ]} />
      <canvas
        ref={canvasRef}
        role="button"
        aria-label="推币机台面，点上方任意位置投币"
        className="mx-auto block w-full max-w-[360px] touch-none select-none rounded-3xl"
        style={{ aspectRatio: `${CW}/${CH}` }}
        onPointerDown={(e) => { e.preventDefault(); dropAt(e); }}
        onContextMenu={(e) => e.preventDefault()}
      />
      <div className="mt-3 text-center">
        <button
          type="button"
          onClick={() => { endRef.current = true; }}
          className="rounded-full bg-[var(--gold)] px-8 py-2.5 font-bold text-[#5a3d00] shadow-lg"
        >
          结束结算 🪙
        </button>
        <p className="mt-2 text-xs text-[var(--dim)]">
          {tokens > 0 ? "选币堆薄弱处投币，把 🌟 和 💎 推下来！" : "投币用完啦，等推板再推一会儿会自动结算"}
        </p>
      </div>
    </div>
  );
}
