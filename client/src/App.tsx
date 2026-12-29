import { useCallback, useEffect, useRef, useState } from "react";
// 单源码双产物（v1.2.2）：App 不 import 空间 SDK/api，存档经 SaveAdapter
// 注入（空间=后端 DB，VPM=localStorage），同一份源码构建两边产物。
import type { SaveAdapter } from "./save-adapter";
import bannerImg from "./assets/banner.webp";
import {
  ACHIEVEMENTS, DEVICES, PRIZES, VERSION, initialSave, levelOf, nextLevelJoy,
  parseSave, prizeById, setMuted, sfx, type Device, type Save,
} from "./game";
import {
  BalloonGame, BasketGame, BumperGame, ClawGame, MoleGame, RingGame,
  type GameResult,
} from "./minigames";
import { CoinPusherGame, PinballGame } from "./arcade";
import { FruitGame } from "./fruit";

interface Toast { id: number; text: string }

// 顶部安全区遮罩（原空间 SDK SafeAreaTopScrim 的等价实现，单源码化后
// 两边共用）：pt-safe 由 tailwindcss-safe-area 提供，高度=顶部安全区。
function TopScrim() {
  return <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-50 bg-[var(--bg)] pt-safe" />;
}

export function App({ saveAdapter }: { saveAdapter: SaveAdapter }) {
  const [save, setSave] = useState<Save | null>(null);
  const saveRef = useRef<Save | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [active, setActive] = useState<Device | null>(null);
  const [offlineCoins, setOfflineCoins] = useState(0);
  const [confirmReset, setConfirmReset] = useState(false);
  const [shakeId, setShakeId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [saveConflict, setSaveConflict] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const toastId = useRef(0);
  const loadedRef = useRef(false);
  // 水果机注册的关闭处理（退未跑的押注/跑灯中拦截），✕ 优先走它
  const modalCloseRef = useRef<(() => void) | null>(null);
  // 存档版本/落盘状态（同鲸语）：revRef=本页已知的存储侧版本号，另一页
  // 推进后本页保存被拒（conflict），暂停保存提示刷新，绝不静默回档
  const adapterRef = useRef(saveAdapter);
  adapterRef.current = saveAdapter;
  const revRef = useRef(0);
  const conflictRef = useRef(false);
  const resettingRef = useRef(false);
  const sendInFlightRef = useRef(false);
  const sendDirtyRef = useRef(false);
  const persistTimerRef = useRef<number | null>(null);

  // 落盘（串行化+防抖）：在途时只记脏，落地后补发最新一份，免得多次
  // 保存乱序到达、版本号对不上误报冲突
  const persist = useCallback((immediate = false) => {
    const send = () => {
      persistTimerRef.current = null;
      const cur = saveRef.current;
      if (!cur || resettingRef.current || conflictRef.current) return;
      if (sendInFlightRef.current) { sendDirtyRef.current = true; return; }
      sendInFlightRef.current = true;
      const baseRev = revRef.current;
      const draft: Save = { ...cur, rev: baseRev + 1, lastSeen: Date.now() };
      saveRef.current = draft;
      adapterRef.current
        .put({ data: JSON.stringify(draft), baseRev })
        .then((res) => {
          if (res.conflict) {
            conflictRef.current = true;
            setSaveConflict(true);
            setSaveFailed(false);
          } else {
            revRef.current = baseRev + 1;
            setSaveFailed(false);
          }
        })
        .catch(() => setSaveFailed(true))
        .finally(() => {
          sendInFlightRef.current = false;
          if (sendDirtyRef.current && !conflictRef.current) {
            sendDirtyRef.current = false;
            send();
          }
        });
    };
    if (immediate) {
      if (persistTimerRef.current !== null) window.clearTimeout(persistTimerRef.current);
      send();
    } else if (persistTimerRef.current === null) {
      persistTimerRef.current = window.setTimeout(send, 400);
    }
  }, []);

  const toast = useCallback((text: string) => {
    toastId.current += 1;
    const id = toastId.current;
    setToasts((ts) => [...ts.slice(-3), { id, text }]);
    window.setTimeout(() => setToasts((ts) => ts.filter((t) => t.id !== id)), 3600);
  }, []);

  // 统一结算：改存档 + 检查升级/成就 + 弹提示
  const commit = useCallback(
    (mutator: (draft: Save, msgs: string[]) => void) => {
      const cur = saveRef.current;
      if (!cur) return;
      const draft: Save = JSON.parse(JSON.stringify(cur)) as Save;
      const msgs: string[] = [];
      mutator(draft, msgs);
      // 升级奖励
      const lv = levelOf(draft.joy);
      while (draft.rewardedLevel < lv) {
        draft.rewardedLevel += 1;
        const bonus = 30 + 20 * draft.rewardedLevel;
        draft.coins += bonus;
        draft.earned += bonus;
        msgs.push(`🎉 升到 Lv.${draft.rewardedLevel}！奖励 🪙${bonus}`);
        sfx("win");
      }
      // 成就
      for (const a of ACHIEVEMENTS) {
        if (draft.achievements.includes(a.id)) continue;
        const [now, goal] = a.progress(draft);
        if (now >= goal) {
          draft.achievements.push(a.id);
          draft.coins += a.reward;
          draft.earned += a.reward;
          msgs.push(`🏅 成就「${a.name}」达成！🪙+${a.reward}`);
          sfx("unlock");
        }
      }
      draft.lastSeen = Date.now();
      saveRef.current = draft;
      setSave(draft);
      persist();
      msgs.forEach((m, i) => window.setTimeout(() => toast(m), i * 350));
    },
    [toast, persist],
  );

  // 载入存档 + 离线收益（parseSave 统一解析/迁移原生 JS 老档）
  useEffect(() => {
    if (loadedRef.current) return;
    loadedRef.current = true;
    adapterRef.current
      .load()
      .then(({ data }) => {
        const { save: loaded, existed } = parseSave(data);
        let s = loaded;
        revRef.current = s.rev;
        setMuted(s.muted);
        // 离线门票收益：已开放设备数 × 离线小时 × 5，上限 8 小时，间隔 >5 分钟才发
        const awayMs = Date.now() - (s.lastSeen || Date.now());
        if (existed && awayMs > 5 * 60 * 1000) {
          const hours = Math.min(awayMs / 3600000, 8);
          const coins = Math.floor(s.unlocked.length * hours * 5);
          if (coins >= 1) {
            s = { ...s, coins: s.coins + coins, earned: s.earned + coins };
            setOfflineCoins(coins);
          }
        }
        s = { ...s, lastSeen: Date.now() };
        saveRef.current = s;
        setSave(s);
        // 立刻落盘：迁移后的新格式/离线收益/rev 推进一次写清
        persist(true);
      })
      .catch(() => setLoadError(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const addPrize = (draft: Save, msgs: string[], prizeId: string) => {
    const prize = prizeById(prizeId);
    if (draft.collection.includes(prizeId)) {
      draft.coins += 30;
      draft.earned += 30;
      msgs.push(`${prize.emoji} ${prize.name} 已有啦，换成 🪙30`);
    } else {
      draft.collection.push(prizeId);
      msgs.push(`🎁 新奖品进收藏架：${prize.emoji} ${prize.name}（${draft.collection.length}/10）`);
    }
  };

  const onGameFinish = (device: Device) => (r: GameResult) => {
    commit((draft, msgs) => {
      draft.plays += 1;
      draft.coins += r.coins;
      draft.earned += r.coins;
      draft.joy += r.joy;
      if (r.score > (draft.best[device.id] ?? 0)) draft.best[device.id] = r.score;
      for (const pid of r.prizes) addPrize(draft, msgs, pid);
    });
  };

  const unlock = (device: Device) => {
    const cur = saveRef.current;
    if (!cur) return;
    if (cur.coins < device.unlockCost) {
      sfx("fail");
      setShakeId(device.id);
      window.setTimeout(() => setShakeId(null), 700);
      toast(`🪙 还差 ${device.unlockCost - cur.coins} 金币，先去玩小游戏赚吧！`);
      return;
    }
    sfx("unlock");
    commit((draft, msgs) => {
      draft.coins -= device.unlockCost;
      draft.unlocked.push(device.id);
      msgs.push(`🎊 解锁新设备：${device.emoji} ${device.name}！`);
    });
  };

  const openDevice = (device: Device) => {
    sfx("click");
    setActive(device);
  };

  const closeModal = () => {
    if (modalCloseRef.current) {
      modalCloseRef.current();
    } else {
      sfx("click");
      setActive(null);
    }
  };

  // 水果机结算：押注扣金币、取消退回、每跑一圈游玩+1 并赔付
  const fruitSpend = (amount: number) => commit((draft) => { draft.coins -= amount; });
  const fruitRefund = (amount: number) => commit((draft) => { draft.coins += amount; });
  const fruitSpinFinish = (win: number) =>
    commit((draft) => {
      draft.plays += 1;
      draft.coins += win;
      draft.earned += win;
      draft.joy += Math.floor(win / 10);
      if (win > (draft.best.fruit ?? 0)) draft.best.fruit = win;
    });

  const doReset = () => {
    // 重置写墓碑（rev+1）而非删档：旧页再保存会被拒，旧档不复活
    resettingRef.current = true;
    adapterRef.current
      .reset()
      .then((res) => {
        revRef.current = res.rev;
        conflictRef.current = false;
        setSaveConflict(false);
        const s = initialSave(res.rev);
        saveRef.current = s;
        setSave(s);
        setMuted(false);
        setConfirmReset(false);
        setActive(null);
        resettingRef.current = false;
        persist(true);
        toast("🗑️ 存档已清空，新的嘉年华开始啦！");
      })
      .catch(() => {
        resettingRef.current = false;
        toast("⚠️ 清空失败，请稍后再试");
      });
  };

  if (loadError) {
    return (
      <div className="min-h-screen">
        <TopScrim />
        <div className="py-24 text-center">
          <p className="text-lg text-[var(--dim)]">⚠️ 存档读取失败，乐园暂时开不了门</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 rounded-full bg-[var(--accent)] px-8 py-2.5 font-bold text-white shadow"
          >
            重新载入
          </button>
        </div>
      </div>
    );
  }

  if (!save) {
    return (
      <div className="min-h-screen">
        <TopScrim />
        <p className="py-24 text-center text-lg text-[var(--dim)]">🎡 嘉年华开园准备中…</p>
      </div>
    );
  }

  const lv = levelOf(save.joy);
  const nextJoy = nextLevelJoy(save.joy);
  const prevJoy = 60 * (lv - 1) * (lv - 1);
  const lvPct = Math.min(100, Math.round(((save.joy - prevJoy) / (nextJoy - prevJoy)) * 100));

  return (
    <div className="min-h-screen text-[var(--text)]">
      <TopScrim />
      <main className="mx-auto max-w-5xl px-3 pb-24 sm:px-5">
        {/* 夜景横幅 */}
        <header className="relative -mx-3 overflow-hidden sm:-mx-5">
          <img
            src={bannerImg}
            alt="Q版卡通嘉年华夜景：摩天轮、旋转木马、烟花和灯串"
            className="h-44 w-full object-cover sm:h-60"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#141033] via-transparent to-transparent" />
          <div className="absolute inset-x-0 bottom-2 text-center">
            <h1 className="text-3xl font-black tracking-wide drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)] sm:text-4xl">
              🎡 嘉年华 🎠
              <span className="ml-2 align-middle text-xs font-bold tracking-normal text-[var(--gold)] drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)] sm:text-sm">
                v{VERSION}
              </span>
            </h1>
          </div>
        </header>

        {/* 状态条 */}
        <section aria-label="我的状态" className="mt-3 rounded-3xl bg-[var(--surface)]/90 p-3 shadow-lg sm:p-4">
          <div className="flex flex-wrap items-center justify-center gap-2 text-sm font-bold sm:gap-3 sm:text-base">
            <span className="rounded-full bg-black/30 px-3 py-1.5">🪙 {save.coins}</span>
            <span className="rounded-full bg-black/30 px-3 py-1.5">😊 欢乐 {save.joy}</span>
            <span className="rounded-full bg-[var(--accent)] px-3 py-1.5 text-white">Lv.{lv}</span>
            <span className="rounded-full bg-black/30 px-3 py-1.5">🎟️ 玩过 {save.plays} 次</span>
            <button
              type="button"
              aria-label={save.muted ? "打开音效" : "关闭音效"}
              onClick={() => {
                const m = !save.muted;
                setMuted(m);
                commit((d) => { d.muted = m; });
                if (!m) sfx("click");
              }}
              className="rounded-full bg-black/30 px-3 py-1.5"
            >
              {save.muted ? "🔇 音效关" : "🔊 音效开"}
            </button>
          </div>
          <div className="mx-auto mt-3 max-w-md">
            <div className="h-3 overflow-hidden rounded-full bg-black/40">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[var(--mint)] to-[var(--gold)] transition-all duration-500"
                style={{ width: `${lvPct}%` }}
              />
            </div>
            <p className="mt-1 text-center text-xs text-[var(--dim)]">
              距 Lv.{lv + 1} 还差 {nextJoy - save.joy} 欢乐值
            </p>
          </div>
        </section>

        {/* 设备网格 */}
        <section aria-label="游乐设备" className="mt-5">
          <h2 className="mb-3 text-xl font-black">🎪 游乐设备 <span className="text-sm font-bold text-[var(--dim)]">已开放 {save.unlocked.length}/{DEVICES.length}</span></h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {DEVICES.map((d) => {
              const open = save.unlocked.includes(d.id);
              const afford = save.coins >= d.unlockCost;
              return (
                <article
                  key={d.id}
                  className={`relative overflow-hidden rounded-3xl bg-[var(--surface)] p-3 text-center shadow-lg sm:p-4 ${shakeId === d.id ? "anim-shake" : ""}`}
                >
                  <div
                    className={`text-6xl sm:text-7xl ${open ? "" : "opacity-40 grayscale"}`}
                    aria-hidden
                  >
                    {d.emoji}
                  </div>
                  {!open && <div className="absolute right-3 top-3 text-xl" aria-hidden>🔒</div>}
                  <h3 className="mt-2 font-black">{d.name}</h3>
                  <p className="mt-0.5 min-h-8 text-xs text-[var(--dim)]">{d.desc}</p>
                  {open ? (
                    <>
                      <p className="text-xs font-bold text-[var(--gold)]">
                        {d.kind === "ride"
                          ? `🎟️ 票价 ${d.ticket} · 😊+${d.joy}`
                          : save.best[d.id] !== undefined
                            ? `🏅 最高分 ${save.best[d.id]}`
                            : "🆓 免费玩，赚金币"}
                      </p>
                      <button
                        type="button"
                        onClick={() => openDevice(d)}
                        className="mt-2 w-full rounded-full bg-[var(--accent)] py-2.5 font-bold text-white shadow"
                      >
                        {d.kind === "ride" ? "乘坐 🎢" : "开玩 🎮"}
                      </button>
                    </>
                  ) : (
                    <>
                      <p className="text-xs font-bold text-[var(--dim)]">
                        {d.kind === "ride" ? `🎟️ 票价 ${d.ticket} · 😊+${d.joy}` : "小游戏赚金币"}
                      </p>
                      <button
                        type="button"
                        onClick={() => unlock(d)}
                        aria-label={`解锁${d.name}，需要${d.unlockCost}金币`}
                        className={`mt-2 w-full rounded-full py-2.5 font-bold shadow ${
                          afford
                            ? "bg-[var(--gold)] text-[#5a3d00]"
                            : "bg-black/30 text-[var(--dim)]"
                        }`}
                      >
                        解锁 🪙{d.unlockCost}
                      </button>
                    </>
                  )}
                </article>
              );
            })}
          </div>
        </section>

        {/* 收藏架 */}
        <section aria-label="奖品收藏架" className="mt-7 rounded-3xl bg-[var(--surface)]/90 p-4 shadow-lg">
          <h2 className="text-xl font-black">
            🏆 奖品收藏架 <span className="text-sm font-bold text-[var(--dim)]">{save.collection.length}/10 · 抓娃娃和乘坐掉落收集</span>
          </h2>
          <div className="mt-3 grid grid-cols-5 gap-2 sm:gap-3">
            {PRIZES.map((p) => {
              const owned = save.collection.includes(p.id);
              return (
                <div
                  key={p.id}
                  className={`rounded-2xl bg-black/25 px-1 py-3 text-center ${owned ? "" : "opacity-45"}`}
                >
                  <div className={`text-4xl sm:text-5xl ${owned ? "" : "grayscale"}`} aria-hidden>
                    {owned ? p.emoji : "❔"}
                  </div>
                  <p className="mt-1 text-[11px] font-bold leading-tight sm:text-xs">
                    {owned ? p.name : "未获得"}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* 成就 */}
        <section aria-label="成就" className="mt-5 rounded-3xl bg-[var(--surface)]/90 p-4 shadow-lg">
          <h2 className="text-xl font-black">
            🏅 成就 <span className="text-sm font-bold text-[var(--dim)]">{save.achievements.length}/{ACHIEVEMENTS.length} · 达成自动发金币</span>
          </h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {ACHIEVEMENTS.map((a) => {
              const done = save.achievements.includes(a.id);
              const [now, goal] = a.progress(save);
              const pct = Math.min(100, Math.round((now / goal) * 100));
              return (
                <li key={a.id} className={`flex items-center gap-3 rounded-2xl bg-black/25 p-3 ${done ? "" : "opacity-80"}`}>
                  <span className={`text-3xl ${done ? "" : "grayscale"}`} aria-hidden>{a.emoji}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">
                      {a.name} {done && <span className="text-[var(--mint)]">✔ 已达成</span>}
                    </p>
                    <p className="text-xs text-[var(--dim)]">{a.desc} · 奖励 🪙{a.reward}</p>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-black/40">
                      <div
                        className={`h-full rounded-full ${done ? "bg-[var(--mint)]" : "bg-[var(--gold)]"}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                  <span className="shrink-0 text-xs font-bold text-[var(--dim)]">
                    {Math.min(now, goal)}/{goal}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>

        <div className="mt-8 text-center">
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="rounded-full bg-black/30 px-5 py-2 text-sm font-bold text-[var(--dim)]"
          >
            🗑️ 清空存档
          </button>
          <p className="mt-2 text-xs text-[var(--dim)]">存档自动保存 · 离线也有门票收益（上限 8 小时）</p>
          {saveFailed && (
            <p className="mt-1 text-xs font-bold text-red-300">⚠️ 最近一次保存失败，进度可能没存上，请检查网络后继续游玩会自动重试</p>
          )}
        </div>
      </main>

      {/* 设备弹窗 */}
      {active && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={active.name}>
          <div className="anim-pop-in max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-[var(--surface2)] p-4 pb-safe shadow-2xl sm:rounded-3xl sm:p-5">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-xl font-black">{active.emoji} {active.name}</h2>
              <button
                type="button"
                aria-label="关闭"
                onClick={closeModal}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-black/30 text-lg font-bold"
              >
                ✕
              </button>
            </div>
            {active.kind === "game" ? (
              <GameBody
                device={active}
                coins={save.coins}
                onFinish={onGameFinish(active)}
                onClose={() => setActive(null)}
                fruitSpend={fruitSpend}
                fruitRefund={fruitRefund}
                fruitSpinFinish={fruitSpinFinish}
                registerClose={(fn) => { modalCloseRef.current = fn; }}
                toast={toast}
              />
            ) : (
              <RideBody
                device={active}
                coins={save.coins}
                onRideStart={() =>
                  commit((draft) => {
                    draft.coins -= active.ticket;
                    draft.plays += 1;
                    draft.rides += 1;
                  })
                }
                onRideDone={() => {
                  commit((draft, msgs) => {
                    draft.joy += active.joy;
                    msgs.push(`😊 欢乐值 +${active.joy}！`);
                    if (Math.random() < 0.12) {
                      const unowned = PRIZES.filter((p) => !draft.collection.includes(p.id));
                      const pool = unowned.length > 0 ? unowned : PRIZES;
                      const prize = pool[Math.floor(Math.random() * pool.length)];
                      if (prize) addPrize(draft, msgs, prize.id);
                    }
                  });
                }}
                onClose={() => setActive(null)}
                toast={toast}
              />
            )}
          </div>
        </div>
      )}

      {/* 离线收益弹窗 */}
      {offlineCoins > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-label="离线收益">
          <div className="anim-pop-in w-full max-w-sm rounded-3xl bg-[var(--surface2)] p-6 text-center shadow-2xl">
            <div className="text-6xl">🎟️</div>
            <h2 className="mt-2 text-xl font-black">欢迎回来！</h2>
            <p className="mt-2 text-[var(--dim)]">
              你不在的时候，乐园卖门票赚了
              <span className="font-black text-[var(--gold)]"> 🪙{offlineCoins} </span>
              金币，已经放进钱包啦。
            </p>
            <button
              type="button"
              onClick={() => { sfx("coin"); setOfflineCoins(0); }}
              className="mt-5 rounded-full bg-[var(--accent)] px-10 py-3 font-bold text-white shadow-lg"
            >
              收下 🪙
            </button>
          </div>
        </div>
      )}

      {/* 清空确认 */}
      {confirmReset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-label="清空存档确认">
          <div className="anim-pop-in w-full max-w-sm rounded-3xl bg-[var(--surface2)] p-6 text-center shadow-2xl">
            <div className="text-6xl">🗑️</div>
            <h2 className="mt-2 text-xl font-black">清空存档？</h2>
            <p className="mt-2 text-[var(--dim)]">金币、解锁、收藏和成就都会回到最初，删了可就找不回来啦。</p>
            <div className="mt-5 flex justify-center gap-3">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-full bg-black/30 px-6 py-2.5 font-bold"
              >
                先留着
              </button>
              <button
                type="button"
                onClick={doReset}
                className="rounded-full bg-red-500 px-6 py-2.5 font-bold text-white shadow"
              >
                确认清空
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 双开冲突：存档已被另一页推进，本页暂停保存防回档 */}
      {saveConflict && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-label="存档冲突">
          <div className="anim-pop-in w-full max-w-sm rounded-3xl bg-[var(--surface2)] p-6 text-center shadow-2xl">
            <div className="text-6xl">⚠️</div>
            <h2 className="mt-2 text-xl font-black">存档已在别处更新</h2>
            <p className="mt-2 text-[var(--dim)]">
              嘉年华在另一个页面里有了新进度，这一页已暂停保存，避免把新存档冲掉。刷新后就能接着最新进度玩。
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 rounded-full bg-[var(--accent)] px-10 py-3 font-bold text-white shadow-lg"
            >
              刷新载入最新存档
            </button>
          </div>
        </div>
      )}

      {/* Toasts */}
      <div className="pointer-events-none fixed inset-x-0 bottom-safe-offset-4 z-[60] flex flex-col items-center gap-2 px-4">
        {toasts.map((t) => (
          <div key={t.id} className="anim-toast-in max-w-md rounded-full bg-black/85 px-4 py-2 text-center text-sm font-bold text-white shadow-xl">
            {t.text}
          </div>
        ))}
      </div>
    </div>
  );
}

function GameBody({ device, coins, onFinish, onClose, fruitSpend, fruitRefund, fruitSpinFinish, registerClose, toast }: {
  device: Device;
  coins: number;
  onFinish: (r: GameResult) => void;
  onClose: () => void;
  fruitSpend: (amount: number) => void;
  fruitRefund: (amount: number) => void;
  fruitSpinFinish: (win: number) => void;
  registerClose: (fn: (() => void) | null) => void;
  toast: (text: string) => void;
}) {
  switch (device.id) {
    case "mole": return <MoleGame onFinish={onFinish} onClose={onClose} />;
    case "balloon": return <BalloonGame onFinish={onFinish} onClose={onClose} />;
    case "ring": return <RingGame onFinish={onFinish} onClose={onClose} />;
    case "claw": return <ClawGame onFinish={onFinish} onClose={onClose} />;
    case "basket": return <BasketGame onFinish={onFinish} onClose={onClose} />;
    case "bumper": return <BumperGame onFinish={onFinish} onClose={onClose} />;
    case "pinball": return <PinballGame onFinish={onFinish} onClose={onClose} />;
    case "coinpusher": return <CoinPusherGame onFinish={onFinish} onClose={onClose} />;
    case "fruit": return (
      <FruitGame
        coins={coins}
        onSpend={fruitSpend}
        onRefund={fruitRefund}
        onSpinFinish={fruitSpinFinish}
        onClose={onClose}
        registerClose={registerClose}
        toast={toast}
      />
    );
    default: return null;
  }
}

function RideBody({
  device, coins, onRideStart, onRideDone, onClose, toast,
}: {
  device: Device;
  coins: number;
  onRideStart: () => void;
  onRideDone: () => void;
  onClose: () => void;
  toast: (t: string) => void;
}) {
  const [phase, setPhase] = useState<"ready" | "riding" | "done">("ready");
  const [progress, setProgress] = useState(0);
  const [eventText, setEventText] = useState(device.events[0] ?? "");
  const doneRef = useRef(false);

  useEffect(() => {
    if (phase !== "riding") return;
    let pct = 0;
    const iv = window.setInterval(() => {
      pct = Math.min(100, pct + (90 / 4200) * 100);
      setProgress(pct);
      const idx = Math.min(device.events.length - 1, Math.floor(pct / (100 / device.events.length)));
      setEventText(device.events[idx] ?? "");
      if (pct >= 100) {
        window.clearInterval(iv);
        if (!doneRef.current) {
          doneRef.current = true;
          sfx("win");
          onRideDone();
        }
        setPhase("done");
      }
    }, 90);
    return () => window.clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const start = () => {
    if (coins < device.ticket) {
      sfx("fail");
      toast(`🪙 金币不够买票（需 ${device.ticket}），先玩小游戏赚一点吧！`);
      return;
    }
    sfx("coin");
    onRideStart();
    setPhase("riding");
  };

  return (
    <div className="py-2 text-center">
      <div
        className={`mx-auto flex h-44 items-center justify-center text-[7rem] leading-none ${phase === "riding" ? device.anim : "anim-ride-float"}`}
        aria-hidden
      >
        {device.emoji}
      </div>
      {phase === "ready" && (
        <>
          <p className="text-[var(--dim)]">{device.desc}</p>
          <p className="mt-1 font-bold text-[var(--gold)]">🎟️ 票价 {device.ticket} 金币 · 😊 欢乐 +{device.joy}</p>
          <p className="text-xs text-[var(--dim)]">乘坐还有小概率掉落奖品进收藏架 🎁</p>
          <button
            type="button"
            onClick={start}
            className="mt-4 rounded-full bg-[var(--accent)] px-10 py-3 text-lg font-bold text-white shadow-lg"
          >
            买票乘坐 🎟️
          </button>
        </>
      )}
      {phase === "riding" && (
        <>
          <p className="min-h-6 font-bold">{eventText}</p>
          <div className="mx-auto mt-3 h-3.5 max-w-sm overflow-hidden rounded-full bg-black/40">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[var(--accent)] to-[var(--gold)] transition-all duration-100"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="mt-1 text-xs text-[var(--dim)]">乘坐中… {Math.round(progress)}%</p>
        </>
      )}
      {phase === "done" && (
        <div className="anim-pop-in">
          <p className="text-lg font-black">🎉 乘坐结束，太好玩啦！</p>
          <p className="mt-1 font-bold text-[var(--gold)]">😊 欢乐值 +{device.joy}</p>
          <div className="mt-4 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => { doneRef.current = false; setProgress(0); setPhase("ready"); }}
              className="rounded-full bg-black/30 px-6 py-2.5 font-bold"
            >
              再坐一次
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full bg-[var(--accent)] px-8 py-2.5 font-bold text-white shadow"
            >
              回乐园
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
