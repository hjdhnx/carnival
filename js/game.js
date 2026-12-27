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
  {id:'u12',  name:'全园开放：解锁全部 12 个设备', test:s=>Object.keys(s.unlocked).length>=12, reward:2000},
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
  $('#st-open').textContent = '🎪 已开放 ' + Object.keys(S.unlocked).length + '/12';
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
