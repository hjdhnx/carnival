'use strict';
/* 《嘉年华》单文件小游戏：设备小游戏 + 乘坐设施 + 金币经济 + 解锁/成就/离线收益。
   存档 localStorage（VPM WebView DOM Storage / 浏览器均可）。零依赖。 */
const $ = s => document.querySelector(s);
const RIDES = [
  {id:'carousel', name:'旋转木马', emo:'🎠', type:'ride', cost:0,    price:5,   joy:10,  anim:'anim-bob',    ds:'骑上木马转圈圈'},
  {id:'whack',    name:'打地鼠',   emo:'🐹', type:'game', cost:0,    ds:'30秒敲地鼠赚金币'},
  {id:'balloon',  name:'射气球',   emo:'🎈', type:'game', cost:0,    ds:'点爆升起的气球'},
  {id:'ring',     name:'套圈',     emo:'⭕', type:'game', cost:150,  ds:'套中奖品带回家'},
  {id:'claw',     name:'抓娃娃',   emo:'🧸', type:'game', cost:300,  ds:'抓到娃娃进收藏架'},
  {id:'basket',   name:'投篮',     emo:'🏀', type:'game', cost:500,  ds:'看准时机投进篮筐'},
  {id:'bumper',   name:'碰碰车',   emo:'🚗', type:'game', cost:800,  ds:'别让车撞到中心'},
  {id:'pinball', name:'打弹珠',   emo:'🔮', type:'game', cost:1000, ds:'弹珠机！挡板弹钢珠撞得分'},
  {id:'pusher',  name:'推币机',   emo:'🪙', type:'game', cost:1500, ds:'投币推币，掉下来都是你的'},
  {id:'fruit',   name:'水果机',   emo:'🍎', type:'game', cost:2500, ds:'经典玛丽机，跑灯押水果赢大奖'},
  {id:'ferris',   name:'摩天轮',   emo:'🎡', type:'ride', cost:1200, price:30,  joy:70,  anim:'anim-spin',   ds:'登高看夜景烟花'},
  {id:'coaster',  name:'过山车',   emo:'🎢', type:'ride', cost:2000, price:50,  joy:130, anim:'anim-bounce', ds:'尖叫着俯冲而下'},
  {id:'pirate',   name:'海盗船',   emo:'🚢', type:'ride', cost:3200, price:70,  joy:190, anim:'anim-swing',  ds:'荡到最高点'},
  {id:'haunted',  name:'鬼屋',     emo:'👻', type:'ride', cost:5000, price:90,  joy:280, anim:'anim-bob',    ds:'胆小慎入哦'},
  {id:'castle',   name:'城堡烟花秀', emo:'🏰', type:'ride', cost:8000, price:120, joy:450, anim:'anim-bob',  ds:'压轴烟花盛典'},
];
const PRIZES = ['🧸','🐰','🦄','🐼','🍭','🎁','👑','💎','🐳','🦊'];
const ACHS = [
  {id:'p10',  name:'初来乍到：游玩 10 次',   test:s=>s.plays>=10,   reward:100},
  {id:'p50',  name:'常客：游玩 50 次',       test:s=>s.plays>=50,   reward:300},
  {id:'p200', name:'嘉年华达人：游玩 200 次', test:s=>s.plays>=200,  reward:1000},
  {id:'u6',   name:'扩建：解锁 6 个设备',     test:s=>Object.keys(s.unlocked).length>=6,  reward:300},
  {id:'u12',  name:'全园开放：解锁全部 15 个设备', test:s=>Object.keys(s.unlocked).length>=15, reward:2000},
  {id:'j500', name:'欢乐源泉：欢乐值达 500',  test:s=>s.joy>=500,    reward:300},
  {id:'j3000',name:'欢乐之王：欢乐值达 3000', test:s=>s.joy>=3000,   reward:1200},
  {id:'e3000',name:'小富翁：累计赚 3000 金币', test:s=>s.earned>=3000, reward:500},
  {id:'pr5',  name:'收藏家：集齐 5 件奖品',   test:s=>Object.keys(s.prizes).length>=5, reward:500},
  {id:'pr10', name:'大收藏家：集齐全部 10 件奖品', test:s=>Object.keys(s.prizes).length>=10, reward:2000},
];
const KEY = 'carnival-save-v1';
function defSave(){ return {v:1, coins:150, joy:0, earned:0, plays:0,
  unlocked:{carousel:1, whack:1, balloon:1}, best:{}, prizes:{}, ach:{}, last:Date.now()}; }
let S;
try { S = Object.assign(defSave(), JSON.parse(localStorage.getItem(KEY) || '{}')); }
catch(e){ S = defSave(); }
function save(){ S.last = Date.now(); try{ localStorage.setItem(KEY, JSON.stringify(S)); }catch(e){} }
const level = () => Math.floor(Math.sqrt(S.joy / 60)) + 1;
let audioCtx = null;
function beep(f, d){ try{
  audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
  const o = audioCtx.createOscillator(), g = audioCtx.createGain();
  o.frequency.value = f || 660; o.type = 'sine';
  g.gain.setValueAtTime(.12, audioCtx.currentTime);
  g.gain.exponentialRampToValueAtTime(.001, audioCtx.currentTime + (d || .15));
  o.connect(g); g.connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + (d || .15));
}catch(e){} }
let toastTimer = null;
function toast(t){ const el = $('#toast'); el.textContent = t; el.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(()=>el.classList.remove('on'), 2800); }
function gain(coins, joy){
  const lv0 = level();
  if (coins > 0){ S.coins += coins; S.earned += coins; }
  if (joy > 0) S.joy += joy;
  const lv1 = level();
  if (lv1 > lv0){ const bonus = lv1 * 50; S.coins += bonus; S.earned += bonus;
    setTimeout(()=>{ toast('🎉 升到 Lv.' + lv1 + '！奖励 ' + bonus + ' 金币'); beep(990,.3); }, 350); }
  checkAch(); save(); renderStats();
}
function checkAch(){
  for (const a of ACHS){
    if (!S.ach[a.id] && a.test(S)){
      S.ach[a.id] = 1; S.coins += a.reward; S.earned += a.reward;
      setTimeout(()=>{ toast('🏆 成就「' + a.name.split('：')[0] + '」+' + a.reward + ' 金币'); beep(880,.25); }, 600);
    }
  }
}
function addPrize(){
  const left = PRIZES.filter(p => !S.prizes[p]);
  const p = left.length && Math.random() < .75 ? left[Math.floor(Math.random()*left.length)]
                                              : PRIZES[Math.floor(Math.random()*PRIZES.length)];
  S.prizes[p] = (S.prizes[p] || 0) + 1; save(); renderShelf();
  return p;
}
/* ---------- 首页 ---------- */
function renderStats(){
  $('#st-coins').textContent = '🪙 ' + S.coins;
  $('#st-joy').textContent = '💖 欢乐 ' + S.joy;
  $('#st-lv').textContent = '⭐ Lv.' + level();
  $('#st-open').textContent = '🎪 已开放 ' + Object.keys(S.unlocked).length + '/15';
}
function renderGrid(){
  $('#grid').innerHTML = RIDES.map(r => {
    const open = !!S.unlocked[r.id];
    const best = S.best[r.id] ? ' · 最高 ' + S.best[r.id] : '';
    return '<div class="card' + (open ? '' : ' locked') + '" data-id="' + r.id + '">' +
      '<div class="emo">' + (open ? r.emo : '🔒') + '</div>' +
      '<div class="nm">' + r.name + '</div><div class="ds">' + r.ds + best + '</div>' +
      '<span class="tag">' + (open ? (r.type === 'ride' ? '🎟️ ' + r.price + ' 金币' : '▶ 开始玩')
                                   : '解锁 🪙' + r.cost) + '</span></div>';
  }).join('');
  document.querySelectorAll('.card').forEach(c => c.onclick = () => tapRide(c.dataset.id));
}
function renderAch(){
  $('#ach').innerHTML = ACHS.map(a =>
    '<div class="ach"><span>' + (S.ach[a.id] ? '✅' : '⬜') + ' ' + a.name + '</span>' +
    '<span class="' + (S.ach[a.id] ? 'done' : '') + '">🪙' + a.reward + '</span></div>').join('');
}
function renderShelf(){
  const got = PRIZES.filter(p => S.prizes[p]);
  $('#shelf').textContent = got.length ? got.map(p => p + (S.prizes[p] > 1 ? '×' + S.prizes[p] : '')).join(' ')
                                       : '（还没有奖品，去套圈/抓娃娃赢一个吧）';
  $('#shelf').style.fontSize = got.length ? '30px' : '14px';
}
function renderAll(){ renderStats(); renderGrid(); renderAch(); renderShelf(); }
function tapRide(id){
  const r = RIDES.find(x => x.id === id);
  if (!S.unlocked[id]){
    if (S.coins < r.cost){ toast('金币不够啦，还差 ' + (r.cost - S.coins) + ' 🪙，先玩小游戏赚一点吧'); beep(220,.2); return; }
    S.coins -= r.cost; S.unlocked[id] = 1; save(); renderAll(); checkAch(); save(); renderAll();
    toast('🎉 「' + r.name + '」开业啦！'); beep(880,.3); return;
  }
  openPanel(r);
}
/* ---------- 面板与计时器清理 ---------- */
let timers = [];
function every(ms, fn){ const t = setInterval(fn, ms); timers.push(t); return t; }
function later(ms, fn){ const t = setTimeout(fn, ms); timers.push(t); return t; }
function clearTimers(){ timers.forEach(t => { clearInterval(t); clearTimeout(t); }); timers = []; }
function openPanel(r){
  clearTimers();
  $('#overlay').classList.add('on');
  $('#p-title').textContent = r.emo + ' ' + r.name;
  $('#p-stage').innerHTML = ''; $('#p-msg').textContent = ''; $('#p-hud').innerHTML = '';
  $('#p-actions').innerHTML = '<button class="btn alt" id="p-close">返回园区</button>';
  $('#p-close').onclick = closePanel;
  GAMES[r.id] ? GAMES[r.id](r) : rideGame(r);
}
function closePanel(){ clearTimers(); $('#overlay').classList.remove('on'); save(); renderAll(); }
function hud(html){ $('#p-hud').innerHTML = html; }
function msg(t){ $('#p-msg').textContent = t; }
function finish(r, score, coins, joy, extra){
  S.plays++;
  if (score != null && score > (S.best[r.id] || 0)) S.best[r.id] = score;
  gain(coins, joy); renderAll();
  msg('🏁 结束！得分 ' + (score == null ? '—' : score) + '，+' + coins + ' 🪙，+' + joy + ' 💖' + (extra || ''));
  beep(784,.2); later(160, ()=>beep(1046,.3));
  $('#p-actions').innerHTML =
    '<button class="btn" id="p-again">再来一次</button> <button class="btn alt" id="p-close">返回园区</button>';
  $('#p-again').onclick = () => openPanel(r);
  $('#p-close').onclick = closePanel;
}
/* ---------- 乘坐设施 ---------- */
const RIDE_EVENTS = ['夜风吹过，灯火像星星一样 ✨','旁边的小朋友笑得好大声 😆','拍到一张超好看的照片 📸',
  '工作人员送了你一颗糖 🍬','远处正好放起烟花 🎆','这一趟值回票价！'];
function rideGame(r){
  const st = $('#p-stage');
  st.innerHTML = '<div class="bigemo"><span class="' + r.anim + '">' + r.emo + '</span></div>' +
    '<div class="bar"><i id="ride-bar"></i></div>';
  if (S.coins < r.price){ msg('金币不够买票啦（需要 ' + r.price + ' 🪙），先玩小游戏赚一点吧'); return; }
  msg('🎟️ 票价 ' + r.price + ' 金币，乘坐获得 ' + r.joy + ' 欢乐值');
  $('#p-actions').innerHTML = '<button class="btn" id="ride-go">上车出发！</button> ' +
    '<button class="btn alt" id="p-close">返回园区</button>';
  $('#p-close').onclick = closePanel;
  $('#ride-go').onclick = () => {
    S.coins -= r.price; save(); renderStats();
    $('#p-actions').innerHTML = '';
    msg('🎢 乘坐中……');
    let p = 0;
    const t = every(120, () => {
      p += 4 + Math.random() * 4;
      const bar = $('#ride-bar'); if (bar) bar.style.width = Math.min(p, 100) + '%';
      if (p % 28 < 5) beep(520 + p * 4, .12);
      if (p >= 100){
        clearInterval(t);
        let extra = ' ' + RIDE_EVENTS[Math.floor(Math.random() * RIDE_EVENTS.length)];
        if (Math.random() < .18) extra += ' 还捡到了奖品 ' + addPrize() + '！';
        finish(r, null, 0, r.joy, extra);
      }
    });
  };
}
/* ---------- 小游戏 ---------- */
const GAMES = {};
GAMES.whack = r => {
  const st = $('#p-stage');
  st.innerHTML = '<div class="holes">' + '<div class="hole"></div>'.repeat(9) + '</div>';
  const holes = [...st.querySelectorAll('.hole')];
  let score = 0, time = 30, cur = -1, golden = false;
  hud('<span>⏱️ <b id="h-t">30</b></span><span>得分 <b id="h-s">0</b></span>');
  msg('地鼠冒头就敲它！金色地鼠 🌟 值 3 分');
  const pop = () => {
    holes.forEach(h => h.textContent = '');
    cur = Math.floor(Math.random() * 9); golden = Math.random() < .12;
    holes[cur].textContent = golden ? '🌟' : '🐹';
  };
  holes.forEach((h, i) => h.onclick = () => {
    if (i === cur && h.textContent){ score += golden ? 3 : 1; h.textContent = '💥'; cur = -1;
      $('#h-s').textContent = score; beep(golden ? 1175 : 740, .1); }
  });
  pop();
  every(720, pop);
  every(1000, () => { time--; const el = $('#h-t'); if (el) el.textContent = time;
    if (time <= 0){ clearTimers(); finish(r, score, score * 2, score); } });
};
GAMES.balloon = r => {
  const st = $('#p-stage'); st.style.height = '340px';
  let score = 0, time = 30;
  hud('<span>⏱️ <b id="h-t">30</b></span><span>爆破 <b id="h-s">0</b></span>');
  msg('气球升起来啦，点爆它们！');
  every(620, () => {
    const b = document.createElement('div');
    b.className = 'balloon'; b.textContent = '🎈';
    b.style.left = (4 + Math.random() * 86) + '%'; b.style.bottom = '-50px';
    b.style.filter = 'hue-rotate(' + Math.floor(Math.random() * 360) + 'deg)';
    st.appendChild(b);
    let y = -50;
    const up = every(40, () => { y += 3.2; b.style.bottom = y + 'px';
      if (y > 360){ clearInterval(up); b.remove(); } });
    b.onclick = () => { score++; $('#h-s').textContent = score; b.textContent = '💥';
      beep(920, .08); clearInterval(up); later(120, () => b.remove()); };
  });
  every(1000, () => { time--; const el = $('#h-t'); if (el) el.textContent = time;
    if (time <= 0){ clearTimers(); finish(r, score, score * 2, score); } });
};
function meterGame(zoneLo, zoneHi, speed, cb){
  const st = $('#p-stage');
  st.querySelectorAll('.meter').forEach(e => e.remove());
  const m = document.createElement('div'); m.className = 'meter';
  m.innerHTML = '<div class="zone" style="left:' + zoneLo + '%;width:' + (zoneHi - zoneLo) + '%"></div>' +
                '<div class="needle"></div>';
  st.appendChild(m);
  const needle = m.querySelector('.needle');
  let pos = 0, dir = 1, stopped = false;
  const t = every(16, () => { pos += dir * speed; if (pos >= 100 || pos <= 0) dir *= -1;
    pos = Math.max(0, Math.min(100, pos)); needle.style.left = pos + '%'; });
  return { stop(){ if (stopped) return null; stopped = true; clearInterval(t); return pos; },
           reset(){ stopped = false; } , restart(){ clearInterval(t); } };
}
GAMES.ring = r => {
  const st = $('#p-stage');
  const targets = ['🍭','🧸','🎁','👑','💎'];
  st.innerHTML = '<div class="ring-targets">' + targets.map(t => '<span>' + t + '</span>').join('') + '</div>' +
                 '<div style="font-size:40px" id="ring-emo">⭕</div>';
  let throws = 5, score = 0, won = [];
  hud('<span>剩余圈圈 <b id="h-n">5</b></span><span>套中 <b id="h-s">0</b></span>');
  msg('指针停在奖品正下方时扔圈！越靠右奖品越贵');
  const centers = [10, 30, 50, 70, 90];
  let meter = meterGame(0, 100, 1.5);
  $('#p-actions').innerHTML = '<button class="btn" id="throw">扔圈！</button> ' +
    '<button class="btn alt" id="p-close">返回园区</button>';
  $('#p-close').onclick = closePanel;
  $('#throw').onclick = () => {
    const pos = meter.stop(); if (pos == null) return;
    throws--; $('#h-n').textContent = throws;
    let bestI = -1, bestD = 1e9;
    centers.forEach((c, i) => { const d = Math.abs(pos - c); if (d < bestD){ bestD = d; bestI = i; } });
    if (bestD <= 6){
      score += (bestI + 1) * 10; won.push(targets[bestI]);
      msg('🎯 套中 ' + targets[bestI] + '！+' + (bestI + 1) * 10 + ' 分'); beep(1046,.2);
      if (bestI >= 2) addPrize();
    } else { msg('😅 差一点点，圈圈滚走了'); beep(300,.15); }
    $('#h-s').textContent = score;
    if (throws <= 0){ later(700, () => finish(r, score, score, Math.ceil(score / 2),
      won.length ? ' 带回奖品 ' + won.join('') : '')); }
    else later(650, () => { meter = meterGame(0, 100, 1.5 + (5 - throws) * .25); });
  };
};
GAMES.claw = r => {
  const st = $('#p-stage'); st.style.height = '320px';
  const dolls = Array.from({length:5}, () => PRIZES[Math.floor(Math.random() * PRIZES.length)]);
  st.innerHTML = '<div class="clawtrack"><div class="claw" id="claw">🦾</div></div>' +
    '<div class="dolls">' + dolls.map(d => '<span>' + d + '</span>').join('') + '</div>';
  let tries = 3, caught = [], pos = 10, dir = 1, busy = false;
  hud('<span>剩余次数 <b id="h-n">3</b></span><span>抓到 <b id="h-s">0</b></span>');
  msg('爪子移动时看准时机按下「抓！」');
  const claw = $('#claw');
  const move = every(16, () => { if (busy) return; pos += dir * .9;
    if (pos >= 92 || pos <= 8) dir *= -1; claw.style.left = pos + '%'; });
  $('#p-actions').innerHTML = '<button class="btn" id="grab">抓！</button> ' +
    '<button class="btn alt" id="p-close">返回园区</button>';
  $('#p-close').onclick = closePanel;
  $('#grab').onclick = () => {
    if (busy || tries <= 0) return; busy = true; tries--; $('#h-n').textContent = tries;
    claw.style.top = '190px'; beep(440,.2);
    later(520, () => {
      const centers = [10, 30, 50, 70, 90];
      let bestI = -1, bestD = 1e9;
      centers.forEach((c, i) => { const d = Math.abs(pos - c); if (d < bestD){ bestD = d; bestI = i; } });
      if (bestD <= 7 && Math.random() < .85){
        caught.push(dolls[bestI]); S.prizes[dolls[bestI]] = (S.prizes[dolls[bestI]] || 0) + 1;
        save(); renderShelf();
        msg('🎉 抓到了 ' + dolls[bestI] + '！放进收藏架啦'); beep(1175,.25);
      } else { msg('😭 娃娃滑掉啦……'); beep(280,.2); }
      $('#h-s').textContent = caught.length;
      claw.style.top = '2px';
      later(520, () => { busy = false;
        if (tries <= 0){ clearInterval(move);
          finish(r, caught.length * 20, caught.length * 40 + 10, caught.length * 15,
            caught.length ? ' 收藏 +' + caught.join('') : ''); } });
    });
  };
};
GAMES.basket = r => {
  const st = $('#p-stage');
  st.innerHTML = '<div style="font-size:64px;padding-top:18px">🏀 ➡️ 🗑️</div><div class="msg" id="shot-msg"></div>';
  let shots = 10, score = 0;
  hud('<span>剩余球 <b id="h-n">10</b></span><span>进球 <b id="h-s">0</b></span>');
  msg('指针停在绿色区域投篮，越靠中心越稳！');
  let meter = meterGame(42, 58, 1.7);
  $('#p-actions').innerHTML = '<button class="btn" id="shoot">投篮！</button> ' +
    '<button class="btn alt" id="p-close">返回园区</button>';
  $('#p-close').onclick = closePanel;
  $('#shoot').onclick = () => {
    const pos = meter.stop(); if (pos == null) return;
    shots--; $('#h-n').textContent = shots;
    const d = Math.abs(pos - 50);
    if (d <= 3){ score += 3; $('#shot-msg').textContent = '🔥 空心三分！+3'; beep(1175,.2); }
    else if (d <= 8){ score += 2; $('#shot-msg').textContent = '✅ 进啦！+2'; beep(880,.15); }
    else if (d <= 14 && Math.random() < .4){ score += 1; $('#shot-msg').textContent = '😅 弹框进啦 +1'; beep(660,.12); }
    else { $('#shot-msg').textContent = '❌ 打铁了'; beep(260,.15); }
    $('#h-s').textContent = score;
    if (shots <= 0) later(700, () => finish(r, score, score * 6, score * 2));
    else later(600, () => { meter = meterGame(42, 58, 1.7 + (10 - shots) * .12); });
  };
};
GAMES.bumper = r => {
  const st = $('#p-stage'); st.style.height = '340px';
  st.innerHTML = '<div class="center-target">🎯</div>';
  let score = 0, lives = 3, time = 30;
  hud('<span>⏱️ <b id="h-t">30</b></span><span>撞飞 <b id="h-s">0</b></span><span>生命 <b id="h-l">❤️❤️❤️</b></span>');
  msg('小车冲向中心，点它们撞飞！漏掉 3 辆就结束');
  const W = () => st.clientWidth, H = () => st.clientHeight;
  every(850, () => {
    const car = document.createElement('div'); car.className = 'car'; car.textContent = '🚗';
    car.style.filter = 'hue-rotate(' + Math.floor(Math.random() * 360) + 'deg)';
    const side = Math.floor(Math.random() * 4);
    let x = side === 0 ? 0 : side === 1 ? W() : Math.random() * W();
    let y = side === 2 ? 0 : side === 3 ? H() : Math.random() * H();
    st.appendChild(car);
    const speed = 1.1 + Math.random() * .9 + (30 - time) * .02;
    const mv = every(30, () => {
      const dx = W() / 2 - x, dy = H() / 2 - y, dist = Math.hypot(dx, dy);
      if (dist < 34){ clearInterval(mv); car.remove(); lives--;
        const el = $('#h-l'); if (el) el.textContent = '❤️'.repeat(Math.max(lives, 0)) || '💔';
        beep(200,.25); msg('💥 被撞到啦！');
        if (lives <= 0){ clearTimers(); finish(r, score, score * 3, score); }
        return; }
      x += dx / dist * speed * 2.2; y += dy / dist * speed * 2.2;
      car.style.left = x + 'px'; car.style.top = y + 'px';
    });
    car.onclick = () => { score++; $('#h-s').textContent = score;
      car.textContent = '💥'; beep(760,.1); clearInterval(mv); later(140, () => car.remove()); };
  });
  every(1000, () => { time--; const el = $('#h-t'); if (el) el.textContent = time;
    if (time <= 0){ clearTimers(); finish(r, score, score * 3 + 20, score + 5, ' 守住了中心！'); } });
};
GAMES.pinball = r => {
  const st = $('#p-stage');
  st.innerHTML = '<canvas class="gamecanvas" id="pb" width="360" height="440"></canvas>';
  const cv = $('#pb'), ctx = cv.getContext('2d');
  const W = 360, H = 440;
  let score = 0, balls = 3, ball = null, flipL = 0, flipR = 0, over = false;
  const bumpers = [
    {x:90,y:110,r:17,c:'#ff5fa2'},{x:180,y:80,r:17,c:'#ffd166'},{x:270,y:110,r:17,c:'#4dd0e1'},
    {x:130,y:200,r:15,c:'#8affc1'},{x:230,y:200,r:15,c:'#c39bff'}];
  const pegs = [];
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++)
    pegs.push({x:60 + i * 60 + (j % 2) * 22, y:150 + j * 62, r:4});
  const stars = [{x:60,y:300},{x:180,y:270},{x:300,y:300}];
  hud('<span>得分 <b id="h-s">0</b></span><span>钢珠 <b id="h-b">3</b></span>');
  msg('点屏幕左/右半边抬挡板，别让钢珠掉下去！撞圆挡板 +10，星星 +50');
  $('#p-actions').innerHTML =
    '<button class="btn" id="pb-l">◀ 左挡板</button> <button class="btn" id="pb-r">右挡板 ▶</button> ' +
    '<button class="btn alt" id="p-close">返回园区</button>';
  $('#p-close').onclick = closePanel;
  const hold = (id, set) => { const el = $(id);
    el.onpointerdown = e => { e.preventDefault(); set(1); };
    el.onpointerup = el.onpointerleave = () => set(0); };
  hold('#pb-l', v => flipL = v); hold('#pb-r', v => flipR = v);
  cv.onpointerdown = e => { const rect = cv.getBoundingClientRect();
    if ((e.clientX - rect.left) / rect.width < .5) flipL = 1; else flipR = 1; };
  cv.onpointerup = cv.onpointerleave = () => { flipL = 0; flipR = 0; };
  function launch(){
    ball = {x:180 + (Math.random() * 60 - 30), y:36, vx:Math.random() * 4 - 2, vy:1, r:9};
    msg('🔮 钢珠发射！');
  }
  function segDist(px, py, x1, y1, x2, y2){
    const dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy;
    let t = L2 ? ((px - x1) * dx + (py - y1) * dy) / L2 : 0;
    t = Math.max(0, Math.min(1, t));
    const cx = x1 + t * dx, cy = y1 + t * dy;
    return {d:Math.hypot(px - cx, py - cy), cx, cy};
  }
  function flipper(pivotX, dir, active){
    const ang = (active ? -32 : 26) * Math.PI / 180 * dir;
    return {x1:pivotX, y1:392, x2:pivotX + Math.cos(ang) * 54 * dir, y2:392 + Math.sin(ang) * 54};
  }
  function step(){
    if (over) return;
    if (ball){
      ball.vy += .22; ball.x += ball.vx; ball.y += ball.vy;
      if (ball.x < 14 + ball.r){ ball.x = 14 + ball.r; ball.vx = Math.abs(ball.vx) * .85; }
      if (ball.x > W - 14 - ball.r){ ball.x = W - 14 - ball.r; ball.vx = -Math.abs(ball.vx) * .85; }
      if (ball.y < 14 + ball.r){ ball.y = 14 + ball.r; ball.vy = Math.abs(ball.vy) * .85; }
      for (const b of bumpers){
        const d = Math.hypot(ball.x - b.x, ball.y - b.y);
        if (d < b.r + ball.r && d > 0){
          const nx = (ball.x - b.x) / d, ny = (ball.y - b.y) / d;
          ball.x = b.x + nx * (b.r + ball.r); ball.y = b.y + ny * (b.r + ball.r);
          ball.vx = nx * 5.2; ball.vy = ny * 5.2 - .6;
          score += 10; $('#h-s').textContent = score; beep(920, .07); b.flash = 6;
        }
      }
      for (const p of pegs){
        const d = Math.hypot(ball.x - p.x, ball.y - p.y);
        if (d < p.r + ball.r && d > 0){
          const nx = (ball.x - p.x) / d, ny = (ball.y - p.y) / d;
          ball.x = p.x + nx * (p.r + ball.r); ball.y = p.y + ny * (p.r + ball.r);
          const dot = ball.vx * nx + ball.vy * ny;
          ball.vx = (ball.vx - 2 * dot * nx) * .8; ball.vy = (ball.vy - 2 * dot * ny) * .8;
        }
      }
      for (const s of stars){
        if (!s.got && Math.hypot(ball.x - s.x, ball.y - s.y) < 20){
          s.got = 1; score += 50; $('#h-s').textContent = score; beep(1318, .15);
          msg('⭐ 撞到星星 +50！');
        }
      }
      const fl = flipper(112, 1, flipL), fr = flipper(248, -1, flipR);
      for (const [f, active, dir] of [[fl, flipL, 1], [fr, flipR, -1]]){
        const hit = segDist(ball.x, ball.y, f.x1, f.y1, f.x2, f.y2);
        if (hit.d < ball.r + 6){
          ball.y = hit.cy - ball.r - 6;
          if (active){ ball.vy = -9.5; ball.vx = dir * (2.5 + Math.random() * 2); beep(660, .08); }
          else { ball.vy = Math.min(ball.vy, 1.2); ball.vx += dir * .14; }
        }
      }
      /* 斜坡挡墙把球导向挡板 */
      if (ball.y > 350 && ball.x < 104 && ball.vy > 0){ ball.vx += .35; }
      if (ball.y > 350 && ball.x > 256 && ball.vy > 0){ ball.vx -= .35; }
      if (ball.y > H + 16){
        ball = null; balls--; const el = $('#h-b'); if (el) el.textContent = balls;
        beep(240, .25);
        if (balls > 0){ msg('😅 钢珠掉了，还剩 ' + balls + ' 颗'); later(800, launch); }
        else { over = true; draw();
          finish(r, score, Math.floor(score / 5), Math.floor(score / 10)); return; }
      }
    }
    draw();
  }
  function draw(){
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 4;
    ctx.strokeRect(12, 12, W - 24, H - 24);
    for (const b of bumpers){
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r + (b.flash ? 3 : 0), 0, 7);
      ctx.fillStyle = b.flash ? '#ffffff' : b.c; ctx.fill();
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r * .45, 0, 7); ctx.fillStyle = '#fff'; ctx.fill();
      if (b.flash) b.flash--;
    }
    ctx.fillStyle = 'rgba(255,255,255,.7)';
    for (const p of pegs){ ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
    ctx.font = '26px serif'; ctx.textAlign = 'center';
    for (const s of stars) if (!s.got) ctx.fillText('⭐', s.x, s.y + 9);
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    for (const f of [flipper(112, 1, flipL), flipper(248, -1, flipR)]){
      ctx.beginPath(); ctx.moveTo(f.x1, f.y1); ctx.lineTo(f.x2, f.y2); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,.25)';
    ctx.beginPath(); ctx.moveTo(14, 340); ctx.lineTo(104, 392); ctx.lineTo(14, 392); ctx.fill();
    ctx.beginPath(); ctx.moveTo(W - 14, 340); ctx.lineTo(256, 392); ctx.lineTo(W - 14, 392); ctx.fill();
    if (ball){
      const g = ctx.createRadialGradient(ball.x - 3, ball.y - 3, 1, ball.x, ball.y, ball.r);
      g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#8a93a6');
      ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, 7); ctx.fillStyle = g; ctx.fill();
    }
  }
  launch(); draw();
  every(16, step);
};
GAMES.pusher = r => {
  const st = $('#p-stage');
  st.innerHTML = '<canvas class="gamecanvas" id="cp" width="360" height="400"></canvas>';
  const cv = $('#cp'), ctx = cv.getContext('2d');
  const W = 360, EDGE = 362;
  let tokens = 20, fallen = 0, reward = 0, over = false, lastDrop = 0, t = 0;
  const coins = [];
  for (let row = 0; row < 7; row++)
    for (let i = 0; i < 9; i++){
      const kind = Math.random() < .05 ? 'gem' : Math.random() < .16 ? 'star' : 'coin';
      coins.push({x:38 + i * 36 + (row % 2) * 14 + Math.random() * 6,
                  y:168 + row * 27, vx:0, vy:0, r:13, kind});
    }
  hud('<span>投币 <b id="h-n">20</b></span><span>掉落 <b id="h-s">0</b></span><span>奖励 <b id="h-r">0</b> 🪙</span>');
  msg('点台面上方位置投币，推板会把币往前推，掉下边缘的都归你！🌟值5倍，💎有奖品');
  $('#p-actions').innerHTML =
    '<button class="btn" id="cp-end">结束结算</button> ' +
    '<button class="btn alt" id="p-close">返回园区</button>';
  $('#p-close').onclick = closePanel;
  function end(){
    if (over) return; over = true; clearTimers();
    finish(r, fallen, reward, Math.ceil(fallen / 2));
  }
  $('#cp-end').onclick = end;
  cv.onpointerdown = e => {
    if (over || tokens <= 0) return;
    const rect = cv.getBoundingClientRect();
    const x = Math.max(26, Math.min(W - 26, (e.clientX - rect.left) / rect.width * W));
    tokens--; lastDrop = t; $('#h-n').textContent = tokens;
    coins.push({x, y:104, vx:0, vy:1.6, r:13, kind:'coin', fresh:1});
    beep(1180, .06);
    if (tokens === 0) msg('币投完啦，等推板把它们推下去……');
  };
  function step(){
    if (over) return;
    t++;
    const pusherY = 96 + Math.sin(t / 38) * 30; /* 推板前后往返 */
    for (const c of coins){
      c.x += c.vx; c.y += c.vy; c.vx *= .86; c.vy *= .86;
      if (c.x < 16 + c.r){ c.x = 16 + c.r; c.vx = Math.abs(c.vx); }
      if (c.x > W - 16 - c.r){ c.x = W - 16 - c.r; c.vx = -Math.abs(c.vx); }
      if (c.y - c.r < pusherY + 16 && c.y > pusherY - 10){
        c.y = pusherY + 16 + c.r; c.vy = Math.max(c.vy, 1.5);
      }
    }
    for (let iter = 0; iter < 2; iter++)
      for (let i = 0; i < coins.length; i++)
        for (let j = i + 1; j < coins.length; j++){
          const a = coins[i], b = coins[j];
          const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = a.r + b.r - 1;
          if (d > 0 && d < min){
            const push = (min - d) / 2, nx = dx / d, ny = dy / d;
            a.x -= nx * push; a.y -= ny * push * .8;
            b.x += nx * push; b.y += ny * push * .8;
            b.vy += .04; a.vy -= .01;
          }
        }
    for (let i = coins.length - 1; i >= 0; i--){
      const c = coins[i];
      if (c.y > EDGE){
        coins.splice(i, 1); fallen++;
        const val = c.kind === 'gem' ? 30 : c.kind === 'star' ? 15 : 3;
        reward += val;
        $('#h-s').textContent = fallen; $('#h-r').textContent = reward;
        beep(c.kind === 'coin' ? 990 : 1400, .12);
        if (c.kind === 'gem') msg('💎 宝石掉下来啦！奖品 ' + addPrize() + ' 入收藏架，+' + val + ' 🪙');
        else if (c.kind === 'star') msg('🌟 金币掉落 +' + val + ' 🪙');
      }
    }
    if (tokens === 0 && t - lastDrop > 60 * 9) end();
    draw(pusherY);
  }
  function draw(pusherY){
    ctx.clearRect(0, 0, W, 400);
    ctx.fillStyle = 'rgba(255,209,102,.14)'; ctx.fillRect(14, 120, W - 28, EDGE - 120);
    ctx.fillStyle = '#ff5fa2'; ctx.fillRect(14, pusherY, W - 28, 16);
    ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.font = '12px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('▼ 推 板 ▼', W / 2, pusherY + 12);
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(10, EDGE); ctx.lineTo(W - 10, EDGE); ctx.stroke();
    ctx.fillStyle = '#ffd166'; ctx.fillText('掉 下 边 缘 就 是 你 的', W / 2, EDGE + 22);
    for (const c of coins){
      ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, 7);
      ctx.fillStyle = c.kind === 'gem' ? '#7df9ff' : c.kind === 'star' ? '#ffb703' : '#ffd166';
      ctx.fill(); ctx.strokeStyle = 'rgba(120,72,0,.55)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = 'rgba(120,72,0,.8)'; ctx.font = 'bold 13px sans-serif';
      ctx.fillText(c.kind === 'gem' ? '💎' : c.kind === 'star' ? '★' : '¥', c.x, c.y + 5);
    }
  }
  draw(96);
  every(16, step);
};
GAMES.fruit = r => {
  /* 经典水果机（玛丽机）：外圈24格跑灯，押8种图案，停在哪赔哪。 */
  const SYMS = [
    {id:'bar',   emo:'BAR', mult:100, label:'BAR'},
    {id:'seven', emo:'77',  mult:40,  label:'77'},
    {id:'melon', emo:'🍉',  mult:30,  label:'西瓜'},
    {id:'star',  emo:'⭐⭐', mult:20,  label:'双星'},
    {id:'bell',  emo:'🔔',  mult:20,  label:'铃铛'},
    {id:'mango', emo:'🥭',  mult:15,  label:'芒果'},
    {id:'orange',emo:'🍊',  mult:10,  label:'橙子'},
    {id:'apple', emo:'🍎',  mult:5,   label:'苹果'},
  ];
  const byId = {}; SYMS.forEach(s => byId[s.id] = s);
  /* 外圈顺序（顺时针）：上排7 + 右排5 + 下排7(右→左) + 左排5(下→上) */
  const ring = [
    {s:'orange'},{s:'bell'},{s:'bar',m:50},{s:'bar',m:100},{s:'bar',m:25},{s:'apple'},{s:'mango'},
    {s:'melon'},{s:'melon'},{once:1},{s:'apple'},{s:'orange'},
    {s:'orange'},{s:'bell'},{s:'seven'},{s:'seven'},{s:'apple'},{s:'mango'},{s:'mango'},
    {s:'star'},{s:'star'},{once:1},{s:'apple'},{s:'bell'},
  ];
  /* 格子在 7x7 网格中的位置 */
  const pos = [];
  for (let i = 0; i < 7; i++) pos.push([1, i + 1]);
  for (let i = 0; i < 5; i++) pos.push([i + 2, 7]);
  for (let i = 0; i < 7; i++) pos.push([7, 7 - i]);
  for (let i = 0; i < 5; i++) pos.push([6 - i, 1]);
  const st = $('#p-stage');
  st.innerHTML = '<div class="fruitgrid">' +
    '<div class="fcenter"><div style="font-size:52px">🧧🐢</div>' +
    '<div style="font-weight:700;letter-spacing:2px">财神到 · 水果机</div>' +
    '<div id="f-win" style="font-size:15px;min-height:22px"></div></div>' +
    ring.map((c, i) => {
      const label = c.once ? '<span style="font-size:13px;font-weight:700;color:#1565c0">ONCE<br>MORE</span>'
        : byId[c.s].emo + '<small>×' + (c.m || byId[c.s].mult) + '</small>';
      return '<div class="fcell" id="fc' + i + '" style="grid-row:' + pos[i][0] +
             ';grid-column:' + pos[i][1] + '">' + label + '</div>';
    }).join('') + '</div>' +
    '<div class="betrow">' + SYMS.map(s =>
      '<button class="betbtn" data-bet="' + s.id + '">' + s.emo +
      '<small>×' + s.mult + ' · 押<span id="bet-' + s.id + '">0</span></small></button>').join('') +
    '</div>';
  let bets = {}, betUnit = 1, spinning = false, cur = 3;
  const totalBet = () => Object.values(bets).reduce((a, b) => a + b, 0);
  function refresh(){
    SYMS.forEach(s => { const el = $('#bet-' + s.id); if (el) el.textContent = bets[s.id] || 0; });
    hud('<span>🪙 金币 <b>' + S.coins + '</b></span><span>总押注 <b>' + totalBet() + '</b></span>' +
        '<span>单注 <b>' + betUnit + '</b></span>');
  }
  function light(i){
    ring.forEach((_, j) => { const el = $('#fc' + j); if (el) el.classList.toggle('on', j === i); });
    cur = i;
  }
  hud(''); refresh(); light(cur);
  msg('点下方图案押注（押中停灯图案按倍率赔付），押好点「开始跑灯」！');
  st.querySelectorAll('[data-bet]').forEach(b => b.onclick = () => {
    if (spinning) return;
    if (S.coins < betUnit){ toast('金币不够啦，先去别的小游戏赚一点'); beep(220, .2); return; }
    S.coins -= betUnit; bets[b.dataset.bet] = (bets[b.dataset.bet] || 0) + betUnit;
    save(); renderStats(); refresh(); beep(880, .05);
  });
  $('#p-actions').innerHTML =
    '<button class="btn" id="f-start">▶ 开始跑灯</button> ' +
    '<button class="btn alt" id="f-unit">单注×1</button> ' +
    '<button class="btn alt" id="f-cancel">取消押注</button> ' +
    '<button class="btn alt" id="p-close">返回园区</button>';
  $('#p-close').onclick = () => { if (!spinning) closePanel(); };
  $('#f-unit').onclick = () => { betUnit = betUnit === 1 ? 5 : betUnit === 5 ? 10 : 1;
    $('#f-unit').textContent = '单注×' + betUnit; refresh(); };
  $('#f-cancel').onclick = () => {
    if (spinning || !totalBet()) return;
    S.coins += totalBet(); bets = {}; save(); renderStats(); refresh(); msg('押注已退回');
  };
  $('#f-start').onclick = () => {
    if (spinning) return;
    if (!totalBet()){ msg('先点下方图案押注，再开始跑灯哦'); return; }
    spinning = true; S.plays++; save();
    $('#f-win').textContent = '';
    const steps = 24 * 3 + Math.floor(Math.random() * 24);
    let done = 0, delay = 42;
    const tick = () => {
      light((cur + 1) % 24); beep(700 + (done % 8) * 40, .03); done++;
      if (done >= steps){ settle(); return; }
      if (done > steps - 14) delay += 26;         /* 末段减速 */
      later(delay, tick);
    };
    tick();
  };
  function settle(){
    const cell = ring[cur];
    if (cell.once){
      msg('🎉 ONCE MORE！免费再跑一圈，押注保留！'); beep(1175, .25);
      $('#f-win').textContent = 'ONCE MORE!';
      spinning = false;
      later(700, () => { if (!spinning && totalBet()) $('#f-start').click(); });
      return;
    }
    const sym = byId[cell.s], mult = cell.m || sym.mult;
    const win = (bets[cell.s] || 0) * mult;
    if (win > 0){
      gain(win, Math.ceil(win / 10));
      if (win > (S.best[r.id] || 0)) S.best[r.id] = win;
      save(); renderAll();
      msg('🎉 停在' + sym.label + ' ×' + mult + '，赢了 ' + win + ' 金币！');
      $('#f-win').textContent = '+' + win + ' 🪙';
      beep(1046, .2); later(160, () => beep(1318, .3));
    } else {
      msg('停在' + sym.label + '，没押中……再接再厉！');
      $('#f-win').textContent = sym.emo;
      beep(300, .2);
    }
    bets = {}; spinning = false; refresh();
  }
};
/* ---------- 启动 / 离线收益 ---------- */
function init(){
  document.body.insertAdjacentHTML('beforeend', '<div id="toast"></div>');
  if (window.BANNER) $('#banner').src = window.BANNER;
  const mins = Math.min((Date.now() - (S.last || Date.now())) / 60000, 480);
  const open = Object.keys(S.unlocked).length;
  const offline = Math.floor(mins / 10) * open * 3;
  renderAll();
  if (offline >= 10){
    gain(offline, 0);
    setTimeout(() => toast('🌙 你不在的时候，园区赚了 ' + offline + ' 金币门票钱！'), 500);
  }
  setInterval(() => { gain(open, 0); }, 120000); /* 在线挂机：每2分钟门票收入 */
  $('#reset').onclick = () => {
    if (confirm('确定要清空存档重新开园吗？')){ S = defSave(); save(); renderAll(); toast('新园区开张啦 🎪'); }
  };
  window.addEventListener('beforeunload', save);
}
document.addEventListener('DOMContentLoaded', init);
