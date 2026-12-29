// 水果机（玛丽机）：7x7 外圈 24 格跑灯 + 8 键押注，照经典机台图还原
import { useEffect, useRef, useState } from "react";
import { sfx } from "./game";
import { Hud } from "./minigames";

type SymbolId = "bar" | "seven" | "watermelon" | "stars" | "bell" | "mango" | "orange" | "apple";

interface BetKey {
  id: SymbolId;
  name: string;
  display: string; // 押注键上的图案
  mult: number;
  color: string;
}

// 押注键顺序与倍率照图：BAR×100、77×40、西瓜×30、双星×20、铃铛×20、芒果×15、橙子×10、苹果×5
const BET_KEYS: BetKey[] = [
  { id: "bar", name: "BAR", display: "BAR", mult: 100, color: "#1a1a2e" },
  { id: "seven", name: "77", display: "77", mult: 40, color: "#d92b2b" },
  { id: "watermelon", name: "西瓜", display: "🍉", mult: 30, color: "#1e8c45" },
  { id: "stars", name: "双星", display: "⭐⭐", mult: 20, color: "#b8860b" },
  { id: "bell", name: "铃铛", display: "🔔", mult: 20, color: "#b8860b" },
  { id: "mango", name: "芒果", display: "🥭", mult: 15, color: "#1e8c45" },
  { id: "orange", name: "橙子", display: "🍊", mult: 10, color: "#e07b00" },
  { id: "apple", name: "苹果", display: "🍎", mult: 5, color: "#d92b2b" },
];

const MULT: Record<SymbolId, number> = {
  bar: 100, seven: 40, watermelon: 30, stars: 20, bell: 20, mango: 15, orange: 10, apple: 5,
};
const NAME: Record<SymbolId, string> = {
  bar: "BAR", seven: "77", watermelon: "西瓜", stars: "双星",
  bell: "铃铛", mango: "芒果", orange: "橙子", apple: "苹果",
};
const EMOJI: Record<SymbolId, string> = {
  bar: "BAR", seven: "77", watermelon: "🍉", stars: "⭐⭐",
  bell: "🔔", mango: "🥭", orange: "🍊", apple: "🍎",
};

interface Cell {
  sym: SymbolId | "once";
  barMult?: number; // BAR 格面倍率 25/50/100
  weight: number; // 停灯权重：大奖格更难停中（经典机台的难度控制）
  row: number;
  col: number;
}

// 外圈 24 格顺时针（从左上角起），图案顺序照图
const CELL_DEFS: { sym: SymbolId | "once"; barMult?: number; weight: number }[] = [
  { sym: "orange", weight: 12 },
  { sym: "bell", weight: 6 },
  { sym: "bar", barMult: 50, weight: 2 },
  { sym: "bar", barMult: 100, weight: 1 },
  { sym: "bar", barMult: 25, weight: 3 },
  { sym: "apple", weight: 16 },
  { sym: "mango", weight: 8 },
  { sym: "watermelon", weight: 6 },
  { sym: "watermelon", weight: 6 },
  { sym: "once", weight: 9 },
  { sym: "apple", weight: 16 },
  { sym: "orange", weight: 12 },
  { sym: "orange", weight: 12 },
  { sym: "bell", weight: 6 },
  { sym: "seven", weight: 4 },
  { sym: "seven", weight: 4 },
  { sym: "apple", weight: 16 },
  { sym: "mango", weight: 8 },
  { sym: "mango", weight: 8 },
  { sym: "stars", weight: 8 },
  { sym: "stars", weight: 8 },
  { sym: "once", weight: 9 },
  { sym: "apple", weight: 16 },
  { sym: "bell", weight: 6 },
];

const CELLS: Cell[] = CELL_DEFS.map((d, i) => {
  let row: number;
  let col: number;
  if (i < 7) { row = 0; col = i; }
  else if (i < 12) { row = i - 6; col = 6; }
  else if (i < 19) { row = 6; col = 18 - i; }
  else { row = 24 - i; col = 0; }
  return { ...d, row, col };
});

function pickTarget(): number {
  const total = CELLS.reduce((s, c) => s + c.weight, 0);
  let r = Math.random() * total;
  for (let i = 0; i < CELLS.length; i++) {
    r -= CELLS[i]?.weight ?? 0;
    if (r < 0) return i;
  }
  return CELLS.length - 1;
}

const MAX_BET_PER_SYMBOL = 50;
type Bets = Record<SymbolId, number>;
const emptyBets = (): Bets => ({
  bar: 0, seven: 0, watermelon: 0, stars: 0, bell: 0, mango: 0, orange: 0, apple: 0,
});

export interface FruitProps {
  coins: number;
  onSpend: (amount: number) => void; // 押注扣金币
  onRefund: (amount: number) => void; // 取消押注退回
  onSpinFinish: (win: number) => void; // 每跑一圈结算：游玩+1、赔付、欢乐、最高分
  onClose: () => void;
  registerClose: (fn: (() => void) | null) => void; // 让弹窗 ✕ 也走退注关闭
  toast: (text: string) => void;
}

export function FruitGame({ coins, onSpend, onRefund, onSpinFinish, onClose, registerClose, toast }: FruitProps) {
  const [bets, setBets] = useState<Bets>(emptyBets);
  const [chip, setChip] = useState(1);
  const [current, setCurrent] = useState(3); // 初始灯停在 BAR100（照图）
  const [spinning, setSpinning] = useState(false);
  const [lastWin, setLastWin] = useState(0);
  const [message, setMessage] = useState("点图案押注再跑灯！BAR 按格面 25/50/100 赔，停 ONCE MORE 免费再跑");

  const betsRef = useRef(bets);
  betsRef.current = bets;
  const spinningRef = useRef(false);
  const currentRef = useRef(3);
  const timerRef = useRef<number | null>(null);
  const respinTimerRef = useRef<number | null>(null);

  const totalBet = Object.values(bets).reduce((s, n) => s + n, 0);

  const clearTimers = () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    if (respinTimerRef.current !== null) window.clearTimeout(respinTimerRef.current);
    timerRef.current = null;
    respinTimerRef.current = null;
  };

  // 关闭（✕ 或收工按钮）：跑灯中不关；有未跑的押注先退回
  const requestClose = () => {
    if (spinningRef.current) {
      toast("💡 跑灯中，等它停下来再走吧！");
      return;
    }
    clearTimers();
    const refund = Object.values(betsRef.current).reduce((s, n) => s + n, 0);
    if (refund > 0) {
      onRefund(refund);
      toast(`🪙 未跑的押注 ${refund} 金币已退回钱包`);
    }
    onClose();
  };
  const requestCloseRef = useRef(requestClose);
  requestCloseRef.current = requestClose;

  useEffect(() => {
    registerClose(() => requestCloseRef.current());
    return () => {
      registerClose(null);
      clearTimers();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const placeBet = (key: BetKey) => {
    if (spinning) return;
    if (bets[key.id] + chip > MAX_BET_PER_SYMBOL) {
      sfx("fail");
      setMessage(`⚠️ ${key.name} 单注最多押 ${MAX_BET_PER_SYMBOL} 金币`);
      return;
    }
    if (coins < chip) {
      sfx("fail");
      setMessage("🪙 金币不够啦，先去玩别的小游戏赚一点吧！");
      return;
    }
    sfx("coin");
    onSpend(chip);
    setBets((b) => ({ ...b, [key.id]: b[key.id] + chip }));
    setMessage(`押了 ${key.display} ${key.name} +${chip}，继续加注或开始跑灯`);
  };

  const cancelBets = () => {
    if (spinning || totalBet === 0) return;
    clearTimers(); // 取消 ONCE MORE 的待跑
    sfx("click");
    onRefund(totalBet);
    setBets(emptyBets());
    setMessage(`↩️ 押注已取消，${totalBet} 金币退回钱包`);
  };

  const settle = (cellIdx: number) => {
    spinningRef.current = false;
    setSpinning(false);
    const cell = CELLS[cellIdx];
    if (!cell) return;
    if (cell.sym === "once") {
      sfx("unlock");
      setMessage("🎉 ONCE MORE！押注保留，免费再跑一圈！");
      onSpinFinish(0);
      respinTimerRef.current = window.setTimeout(() => startSpin(), 1100);
      return;
    }
    const mult = cell.sym === "bar" ? (cell.barMult ?? 25) : MULT[cell.sym];
    const win = (betsRef.current[cell.sym] ?? 0) * mult;
    setLastWin(win);
    setBets(emptyBets());
    onSpinFinish(win);
    if (win > 0) {
      sfx("win");
      setMessage(`🎉 停在 ${EMOJI[cell.sym]} ${NAME[cell.sym]} ×${mult}，赢 🪙${win}！`);
    } else {
      sfx("fail");
      setMessage(`停在 ${EMOJI[cell.sym]} ${NAME[cell.sym]}，没押中……再来一局？`);
    }
  };

  const startSpin = () => {
    if (spinningRef.current) return;
    const total = Object.values(betsRef.current).reduce((s, n) => s + n, 0);
    if (total === 0) {
      sfx("fail");
      setMessage("👇 先点下方图案押注，再开始跑灯！");
      return;
    }
    spinningRef.current = true;
    setSpinning(true);
    setMessage("💡 跑灯中……停在你押的图案上就赢啦！");
    const target = pickTarget();
    const dist = (target - currentRef.current + 24) % 24;
    let stepsLeft = 48 + dist; // 至少跑两圈
    const tick = () => {
      currentRef.current = (currentRef.current + 1) % 24;
      setCurrent(currentRef.current);
      sfx("tick");
      stepsLeft -= 1;
      if (stepsLeft <= 0) {
        timerRef.current = null;
        settle(target);
        return;
      }
      // 末段减速：最后 16 步间隔从 42ms 拉长到约 320ms
      const delay = stepsLeft > 16 ? 42 : 42 + Math.pow(16 - stepsLeft, 1.7) * 2.8;
      timerRef.current = window.setTimeout(tick, delay);
    };
    timerRef.current = window.setTimeout(tick, 42);
  };

  return (
    <div>
      <Hud items={[
        ["钱包", `🪙${coins}`],
        ["总押注", `🪙${totalBet}`],
        ["上局赢分", `🪙${lastWin}`],
      ]} />

      {/* 7x7 面板：外圈 24 格 + 中间财神区 */}
      <div
        className="mx-auto grid w-full max-w-[300px] grid-cols-7 gap-1 rounded-3xl bg-[#2a0a4a] p-1.5 shadow-inner sm:max-w-[400px]"
        role="img"
        aria-label="水果机面板，外圈24格图案，跑灯顺时针转动"
      >
        <div
          className="relative flex flex-col items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-b from-[#8c1d18] via-[#b3271e] to-[#7a150f] text-center"
          style={{ gridRow: "2 / 7", gridColumn: "2 / 7" }}
        >
          <div className="anim-twinkle text-4xl sm:text-5xl" aria-hidden>🧧</div>
          <p className="mt-1 text-2xl font-black tracking-widest text-[#ffd166] drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)] sm:text-3xl">
            财神到
          </p>
          <p className="text-3xl sm:text-4xl" aria-hidden>🐢💰</p>
          <p className="mt-1 px-2 text-xs font-bold text-[#ffe9a8]">
            {spinning ? "💡 跑灯中…" : lastWin > 0 ? `上局赢 🪙${lastWin}` : "押中图案赢倍率金币"}
          </p>
        </div>
        {CELLS.map((cell, i) => {
          const lit = i === current;
          const betOn = cell.sym !== "once" && bets[cell.sym] > 0;
          return (
            <div
              key={i}
              style={{ gridRow: cell.row + 1, gridColumn: cell.col + 1 }}
              className={`relative flex aspect-square flex-col items-center justify-center rounded-lg leading-none transition-all duration-75 ${
                lit
                  ? "z-10 scale-110 bg-[#ffd166] shadow-[0_0_14px_4px_rgba(255,209,102,0.85)] ring-2 ring-white"
                  : betOn
                    ? "bg-[#fff7ea] ring-2 ring-[var(--mint)]"
                    : "bg-[#e8e2f4]"
              }`}
            >
              {cell.sym === "once" ? (
                <span className="px-0.5 text-center text-[9px] font-black leading-tight text-[#1e6fd9] sm:text-[10px]">
                  ONCE<br />MORE
                </span>
              ) : cell.sym === "bar" ? (
                <>
                  <span className="rounded-sm bg-[#1a1a2e] px-1 text-[10px] font-black text-white sm:text-xs">BAR</span>
                  <span className="mt-0.5 text-[10px] font-black text-[#1a1a2e] sm:text-xs">{cell.barMult}</span>
                </>
              ) : cell.sym === "seven" ? (
                <span className="text-lg font-black italic text-[#d92b2b] sm:text-2xl">77</span>
              ) : cell.sym === "stars" ? (
                <span className="text-xs sm:text-base" aria-hidden>⭐⭐</span>
              ) : (
                <span className="text-xl sm:text-3xl" aria-hidden>{EMOJI[cell.sym]}</span>
              )}
            </div>
          );
        })}
      </div>

      <p className="mx-auto mt-2 min-h-6 max-w-[420px] text-center text-sm font-bold" aria-live="polite">
        {message}
      </p>

      {/* 8 个押注键 */}
      <div className="mx-auto grid max-w-[420px] grid-cols-4 gap-2">
        {BET_KEYS.map((key) => (
          <button
            key={key.id}
            type="button"
            disabled={spinning}
            onClick={() => placeBet(key)}
            aria-label={`押注${key.name}，倍率${key.mult}，当前押注${bets[key.id]}金币`}
            className="relative rounded-2xl bg-[#fff7ea] px-1 py-1.5 text-center shadow transition active:scale-95 disabled:opacity-60"
          >
            <span
              className={`block leading-none ${key.id === "bar" ? "rounded bg-[#1a1a2e] py-1 text-sm font-black text-white" : key.id === "seven" ? "text-2xl font-black italic" : key.id === "stars" ? "py-1 text-base" : "text-2xl"}`}
              style={key.id === "bar" ? undefined : { color: key.color }}
              aria-hidden
            >
              {key.display}
            </span>
            <span className="mt-1 block text-xs font-black" style={{ color: key.color }}>
              ×{key.mult}
            </span>
            <span
              className={`mt-0.5 block rounded-full py-0.5 text-xs font-black ${
                bets[key.id] > 0 ? "bg-[#1a1a2e] text-[#ff9d5c]" : "bg-black/10 text-black/40"
              }`}
            >
              {bets[key.id]}
            </span>
          </button>
        ))}
      </div>

      {/* 单注面额 + 取消 + 开始 */}
      <div className="mx-auto mt-3 flex max-w-[420px] flex-wrap items-center justify-center gap-2">
        <div className="flex overflow-hidden rounded-full bg-black/30" role="group" aria-label="单注面额">
          {[1, 5, 10].map((n) => (
            <button
              key={n}
              type="button"
              disabled={spinning}
              onClick={() => { sfx("click"); setChip(n); }}
              aria-label={`单注${n}金币`}
              aria-pressed={chip === n}
              className={`px-4 py-2 text-sm font-black disabled:opacity-60 ${
                chip === n ? "bg-[var(--gold)] text-[#5a3d00]" : "text-[var(--dim)]"
              }`}
            >
              🪙{n}
            </button>
          ))}
        </div>
        <button
          type="button"
          disabled={spinning || totalBet === 0}
          onClick={cancelBets}
          className="rounded-full bg-black/30 px-5 py-2.5 font-bold disabled:opacity-40"
        >
          取消押注
        </button>
        <button
          type="button"
          disabled={spinning}
          onClick={startSpin}
          className="flex-1 rounded-full bg-[var(--accent)] px-6 py-3 text-lg font-black text-white shadow-lg transition active:scale-95 disabled:opacity-60"
        >
          {spinning ? "跑灯中 💡" : "开始跑灯 ▶"}
        </button>
      </div>
      <div className="mt-3 text-center">
        <button
          type="button"
          onClick={() => requestCloseRef.current()}
          className="rounded-full bg-black/30 px-6 py-2 text-sm font-bold text-[var(--dim)]"
        >
          收工回乐园 🎡
        </button>
      </div>
    </div>
  );
}
