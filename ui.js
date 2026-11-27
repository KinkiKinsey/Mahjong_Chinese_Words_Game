import {createTable} from './table.js';
import {avatarURL} from './skin.js';

const el = id => document.getElementById(id);
const faces = [
  ['haha', '哈哈哈', '😂', 'laugh'],
  ['jiuzhe', '就这', '😏', 'slide'],
  ['bufu', '不服', '😤', 'slide'],
  ['jile', '急了', '🥵', 'slide'],
  ['shenle', '神了', '🤯', 'boing'],
  ['wuyu', '无语', '😑', 'sigh'],
  ['haopai', '好牌', '🤑', 'chime'],
  ['mogui', '摸到鬼', '👻', 'boing'],
  ['guile', '跪了', '🫠', 'sigh'],
  ['kanwo', '看我', '👀', 'chime'],
  ['chouxiang', '太抽象', '🌀', 'boing'],
  ['aile', '爱了', '🥰', 'soft'],
  ['chaofeng', '嘲讽', '😼', 'slide'],
  ['guzhang', '鼓掌', '👏', 'laugh'],
  ['tanqi', '叹气', '😮‍💨', 'sigh'],
  ['wenhao', '问号', '❓', 'boing'],
  ['huole', '火了', '🔥', 'whoosh'],
  ['chonga', '冲啊', '💨', 'whoosh'],
  ['xiaci', '下次再来', '👋', 'bye'],
  ['wenle', '这把稳了', '👑', 'chime'],
  ['shit', '一坨屎', '💩', 'plop'],
  ['shit2', '两坨屎', '💩💩', 'plop2'],
  ['shit3', '三坨屎', '💩💩💩', 'plop3'],
  ['chou', '臭了', '🤢', 'sigh'],
  ['la', '拉了', '🚽', 'plop'],
  ['pen', '喷了', '💦', 'whoosh'],
  ['liekai', '裂开', '😵', 'boing'],
  ['goutou', '狗头', '🐶', 'laugh'],
  ['chigua', '吃瓜', '🍉', 'slide']
];
let state = null, order = [], selected = null, pendingDiscard = null, pendingDelete = null, busy = false, signature = '', table = null, emoteTo = null, seenEmote = 0;
const codeFromLink = new URLSearchParams(location.search).get('room');
el('code').value = codeFromLink || '';
el('nick').value = localStorage.nick || '';
if (codeFromLink) {
  el('entry').hidden = true;
  el('booting').hidden = false;
}

function button(label, fn, disabled = false, kind = '') {
  const node = document.createElement('button');
  node.type = 'button';
  node.textContent = label;
  node.disabled = disabled;
  if (kind) node.className = kind;
  node.onclick = fn;
  return node;
}

let toastTimer = 0;
function say(text) {
  const node = el('msg');
  node.textContent = text || '';
  clearTimeout(toastTimer);
  if (!text) return;
  toastTimer = setTimeout(() => {
    if (node.textContent === text) node.textContent = '';
  }, 4600);
}

async function api(body, code) {
  const response = await fetch(body ? '/api' : '/api?code=' + encodeURIComponent(code), body ? {
    method: 'POST',
    headers: {'content-type': 'application/json'},
    body: JSON.stringify(body)
  } : {});
  const data = await response.json();
  if (!response.ok) throw Error(data.error || '没能完成操作');
  return data;
}

function reconcile(hand) {
  const ids = hand.map(tile => tile.id);
  const has = new Set(ids);
  const kept = [];
  const seen = new Set();
  for (const id of order) if (has.has(id) && !seen.has(id)) {
    kept.push(id);
    seen.add(id);
  }
  for (const id of ids) if (!seen.has(id)) kept.push(id);
  order = kept;
  if (selected != null && !has.has(selected)) selected = null;
  if (pendingDiscard != null && !has.has(pendingDiscard)) pendingDiscard = null;
  if (pendingDelete && !(hand || []).some(tile => tile.g === pendingDelete)) pendingDelete = null;
}

let freshTile = null;
function update(next) {
  const previous = state;
  if (previous?.round === next.round && previous.hand.length === 7 && next.hand.length === 8) {
    freshTile = next.hand.find(tile => !previous.hand.some(old => old.id === tile.id))?.id ?? null;
  } else if (previous?.round !== next.round || next.hand.length !== 8) freshTile = null;
  if (state && state.stage !== next.stage) el('note').value = '';
  window.tableAudio?.transition(previous, next);
  state = next;
  reconcile(state.hand || []);
  const sig = JSON.stringify(next);
  if (signature !== sig) {
    signature = sig;
    paint();
  }
}

async function act(op, data = {}) {
  if (busy || (!state && !['create', 'join', 'solo'].includes(op))) return;
  busy = true;
  generation++;
  try {
    const next = await api({op, code: state?.code, stage: state?.stage, ...data});
    update(next);
    history.replaceState(null, '', '?room=' + next.code);
    return next;
  } catch (error) {
    say(error.message);
  } finally {
    busy = false;
  }
}

function ensureTable() {
  if (table) return;
  try {
    table = createTable(el('felt'), {
      onDraw() {
        if (!state || state.phase !== 'take' || state.seat !== state.active) {
          say(state?.phase === 'take' ? '请等待自己的回合' : '现在还不能摸牌');
          return;
        }
        act('draw');
      },
      onClaim() {
        if (!state || state.phase !== 'take' || state.seat !== state.active) {
          say('还没轮到你拿牌');
          return;
        }
        if (!state.river.length) {
          say('没有可拿的弃字');
          return;
        }
        act('claim');
      },
      onSelect(id) {
        const tile = state?.hand.find(item => item.id === id);
        if (!tile) return;
        pendingDelete = null;
        pendingDiscard = null;
        selected = selected === id ? null : id;
        paint();
      },
      onDiscard(id) {
        if (!state || state.seat !== state.active || !['compose', 'discard'].includes(state.phase)) {
          say('现在不能打出');
          paint();
          return;
        }
        if (id === state.blocked) {
          say('刚拿到的字不能原样打回去');
          paint();
          return;
        }
        selected = id;
        pendingDiscard = id;
        paint();
      },
      onArrange(ids) {
        if (!state?.hand?.length) return;
        const mine = new Set(state.hand.map(tile => tile.id));
        if (ids.length !== state.hand.length || new Set(ids).size !== ids.length || ids.some(id => !mine.has(id))) {
          paint();
          return;
        }
        const changed = ids.length !== order.length || ids.some((id, index) => id !== order[index]);
        order = ids.slice();
        paint();
        if (changed) window.tableAudio?.effect('sort');
      }
    });
  } catch {
    say('这台设备暂时显示不了立体牌桌');
  }
}

function paint() {
  const s = state;
  const me = s.people[s.seat];
  const mine = s.seat === s.active;
  const who = s.people[s.active]?.name || '';
  el('entry').hidden = true;
  el('booting').hidden = true;
  el('stage').hidden = false;
  el('dock').hidden = false;
  el('app').classList.add('playing');
  el('room').textContent = '房号 ' + s.code;
  const titles = {
    lobby: `等待入座 · ${s.people.length}/4`,
    take: `轮到${who}取字`,
    compose: `${who}在组句`,
    discard: `没有通过，${who}请弃一张`,
    vote: '这句话说得通吗？',
    ended: '本局结束',
    finished: '四局结束'
  };
  const offer = meldOffer(s);
  const hints = {
    lobby: s.people.some(p => p.bot) ? '机器人已入座。点准备就发牌。' : '四人到齐后点准备。',
    take: mine
      ? (offer ? `上家的「${offer.g}」。${offer.kind === 'gang' ? '杠是四个一样的字' : '碰是三个一样的字'}，两人认可才拿走。` : '点牌墙摸一张，或点刚打出的字。牌可以随时拖动排序。')
      : `请等${who}。牌可以先排好。`,
    compose: mine ? '拖动可以排序。点一张，再打出。' : `请等${who}。牌可以先排好。`,
    discard: mine ? (s.bonus ? `没通过。多 ${s.bonus} 秒，点一张打出。` : '没通过。点一张打出。') : `${who}要弃一张。牌可以先排好。`,
    vote: s.meld === 'peng' || s.meld === 'gang'
      ? (mine ? '等待朋友认可。通过才拿走上家这张。' : `这是${s.meld === 'gang' ? '杠' : '碰'}出来的「${s.sentence?.[0] || ''}」。两人认可就拿走。`)
      : (mine ? '等待另外三人认可。' : '看清整句，再点认可或不认可。'),
    ended: '看完分数，准备下一局。',
    finished: '四局结束。分数高的人获胜。'
  };
  el('status').textContent = titles[s.phase] || '';
  el('hint').textContent = pendingDelete
    ? `确认后「${pendingDelete}」下一局不见。这一局还能打。`
    : (hints[s.phase] || '');
  const farewell = el('farewell');
  if (s.gone?.length) {
    farewell.hidden = false;
    const shown = s.gone.slice(0, 12).join('');
    farewell.textContent = `下一局不见：${shown}${s.gone.length > 12 ? '…' : ''}`;
  } else farewell.hidden = true;
  el('emote').hidden = false;
  const board = el('board');
  board.replaceChildren();
  for (let i = 0; i < 4; i++) {
    const person = s.people[i];
    const cell = document.createElement('div');
    const live = ['take', 'compose', 'discard', 'vote'].includes(s.phase) && i === s.active;
    cell.className = `${live ? 'active' : ''} ${i === s.seat ? 'me' : ''}`.trim();
    cell.dataset.relative = String((i-s.seat+4)%4);
    if (!person) cell.textContent = '空位';
    else {
      const portrait = document.createElement('img');
      portrait.className = 'avatar';
      portrait.alt = '麻将头像';
      portrait.src = avatarURL(i);
      const name = document.createElement('b');
      name.textContent = person.name + (i === s.seat ? '（我）' : '');
      const meta = document.createElement('small');
      const relative = (i-s.seat+4)%4;
      const bits = [[ '本家','下家','对家','上家' ][relative], person.score+'胜'];
      if (s.round && s.counts) bits.push(s.counts[i]+'张');
      name.title=person.name;
      if (live) bits[0] = s.phase === 'vote' ? '亮句' : '行动中';
      if (['lobby', 'ended'].includes(s.phase)) bits.push(person.ready ? '已准备' : '未准备');
      if (s.phase === 'discard' && s.bonus && i === s.active) bits.push('多' + s.bonus + '秒');
      meta.textContent = bits.join(' · ');
      const track = document.createElement('span');
      track.className = 'time off';
      track.dataset.seat = String(i);
      const fill = document.createElement('i');
      track.append(fill);
      cell.append(portrait, name, meta, track);
      if (i !== s.seat) {
        cell.classList.add('aim');
        cell.tabIndex = 0;
        cell.setAttribute('role','button');
        cell.setAttribute('aria-label',person.name+'，'+bits.join('，')+'，发表情');
        cell.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();cell.click()}};
        cell.onclick = () => {
          emoteTo = i;
          el('emoteBox').hidden = false;
          renderEmotes(state);
          el('emoteBox').scrollIntoView({block: 'nearest'});
        };
      }
    }
    board.append(cell);
  }
  const actions = el('actions');
  actions.replaceChildren();
  const canDrop = mine && ['compose', 'discard'].includes(s.phase);
  const liveHand = s.hand?.length && !['lobby', 'finished'].includes(s.phase);
  const picked = selected != null ? s.hand.find(tile => tile.id === selected) : null;
  if (pendingDelete) {
    actions.append(button('确认删掉「' + pendingDelete + '」', async () => {
      const glyph = pendingDelete;
      const next = await act('drop', {glyphs: [glyph]});
      pendingDelete = null;
      selected = null;
      if (next) say('「' + glyph + '」下一局不见。有人拿走还会留下。');
      else paint();
    }, false, 'danger'));
    actions.append(button('取消', () => { pendingDelete = null; paint(); }, false, 'quiet'));
  } else {
    if (['lobby', 'ended'].includes(s.phase)) {
      const label = me.ready ? '取消准备' : s.phase === 'ended' ? '准备下一局' : '准备';
      actions.append(button(label, () => act('ready', {ready: !me.ready})));
    }
    if (s.phase === 'lobby' && s.people.length < 4) actions.append(button('补上机器人', () => act('bots'), false, 'quiet'));
    if (s.phase === 'take' && mine && pendingDiscard == null) {
      actions.append(button('摸一张', () => act('draw')));
      if (offer) actions.append(button((offer.kind === 'gang' ? '杠「' : '碰「') + offer.g + '」', () => act(offer.kind), false, 'meld'));
      if (s.river.length) actions.append(button('拿「' + s.river.at(-1) + '」', () => act('claim'), false, 'quiet'));
    }
    if (s.phase === 'vote') {
      if (!mine && !s.voted) {
        actions.append(button('认可', () => act('vote', {yes: true})));
        actions.append(button('不认可', () => act('vote', {yes: false}), false, 'quiet'));
      } else actions.append(button(mine ? '等待朋友评审' : '已投票', () => {}, true));
    }
    if (canDrop && pendingDiscard != null) {
      const glyph = s.hand.find(tile => tile.id === pendingDiscard)?.g || '';
      actions.append(button('打出「' + glyph + '」', () => act('discard', {tile: pendingDiscard})));
      actions.append(button('取消', () => { pendingDiscard = null; paint(); }, false, 'quiet'));
    } else if (canDrop && picked) {
      const blocked = picked.id === s.blocked;
      actions.append(button(blocked ? '刚拿的不能打出' : '打出「' + picked.g + '」', () => {
        if (blocked) {
          say('刚拿到的字不能原样打回去');
          return;
        }
        act('discard', {tile: picked.id});
      }, blocked));
    }
    if (picked && liveHand && pendingDiscard == null) {
      if ((s.gone || []).includes(picked.g)) {
        actions.append(button('留下', async () => {
          const glyph = picked.g;
          const next = await act('keep', {glyphs: [glyph]});
          selected = null;
          if (next) say('「' + glyph + '」还留在牌里。');
        }, false, 'quiet'));
      } else {
        actions.append(button('删', () => {
          pendingDelete = picked.g;
          paint();
        }, false, 'danger'));
      }
    }
  }
  if (['vote', 'ended', 'finished'].includes(s.phase) && s.sentence) {
    el('sentence').textContent = s.sentence;
    el('sentence').className = 'reveal';
  } else if (canDrop) {
    const ids = order.filter(id => id !== pendingDiscard);
    const text = ids.map(id => s.hand.find(tile => tile.id === id)?.g || '').join('');
    el('sentence').textContent = `已排 ${ids.length}/8　${text}`;
    el('sentence').className = '';
  } else {
    el('sentence').textContent = '';
    el('sentence').className = '';
  }
  if (s.phase === 'vote') {
    el('detail').textContent = s.note ? '解释：' + s.note : '申请人没有另写解释。';
    el('detail').className = '';
  } else if (s.phase === 'ended' || s.phase === 'finished') {
    let text = [s.result, s.tally].filter(Boolean).join('　');
    if (s.phase === 'finished') {
      const best = Math.max(...s.people.map(person => person.score));
      const names = s.people.filter(person => person.score === best).map(person => person.name);
      text += names.length > 1 ? `　并列冠军：${names.join('、')}` : `　冠军：${names[0]}`;
    }
    el('detail').textContent = text;
    el('detail').className = 'reveal';
  } else {
    el('detail').textContent = '';
    el('detail').className = '';
  }
  const editing = mine && s.phase === 'compose';
  el('editor').hidden = !editing;
  el('propose').disabled = !(editing && order.length === 8 && pendingDiscard == null);
  el('home').hidden = s.phase !== 'finished';
  ensureTable();
  table?.sync(s, {order, selected, pending: pendingDiscard, fresh:freshTile});
  clock();
  renderEmotes(s);
  playEmote(s);
}

function meldOffer(s) {
  if (s.phase !== 'take' || s.seat !== s.active || s.meldOff || !s.river?.length) return null;
  const glyph = s.river.at(-1);
  const count = s.hand.filter(tile => tile.g === glyph).length;
  if (count === 3) return {kind: 'gang', g: glyph};
  if (count === 2) return {kind: 'peng', g: glyph};
  return null;
}

function seatSpot(seat) {
  const rel = (seat - state.seat + 4) % 4;
  return [['50%', '70%'], ['76%', '52%'], ['50%', '36%'], ['24%', '52%']][rel];
}

function renderEmotes(s) {
  if (emoteTo != null && !s.people[emoteTo]) emoteTo = null;
  el('emoteWho').textContent = emoteTo == null ? '先选一个对手' : '发给 ' + s.people[emoteTo].name;
  const targets = el('emoteTargets');
  targets.replaceChildren();
  s.people.forEach((person, index) => {
    if (index === s.seat) return;
    const node = document.createElement('button');
    node.type = 'button';
    const portrait = document.createElement('img');
    portrait.alt = '';
    portrait.src = avatarURL(index);
    node.append(portrait, document.createTextNode(person.name));
    node.onclick = () => {
      emoteTo = index;
      renderEmotes(state);
    };
    if (emoteTo === index) node.className = 'picked';
    targets.append(node);
  });
  const grid = el('emoteFaces');
  if (grid.childElementCount) return;
  for (const [id, name, glyph] of faces) {
    const node = document.createElement('button');
    node.type = 'button';
    const mark = document.createElement('b');
    mark.textContent = glyph;
    const label = document.createElement('small');
    label.textContent = name;
    node.append(mark, label);
    node.onclick = () => {
      pokeAudio();
      if (emoteTo == null) {
        say('先选一个对手');
        return;
      }
      act('emote', {to: emoteTo, face: id});
    };
    grid.append(node);
  }
}

function playEmote(s) {
  const emote = s.emote;
  if (!emote || emote.at === seenEmote) return;
  seenEmote = emote.at;
  const face = faces.find(item => item[0] === emote.face);
  if (!face) return;
  const [sx, sy] = seatSpot(emote.from);
  const [tx, ty] = seatSpot(emote.to);
  const node = document.createElement('div');
  node.className = 'fly ' + face[3];
  node.style.setProperty('--sx', sx);
  node.style.setProperty('--sy', sy);
  node.style.setProperty('--tx', tx);
  node.style.setProperty('--ty', ty);
  const heads = document.createElement('em');
  const fromHead = document.createElement('img');
  const toHead = document.createElement('img');
  fromHead.src = avatarURL(emote.from);
  toHead.src = avatarURL(emote.to);
  fromHead.alt = '';
  toHead.alt = '';
  heads.append(fromHead, document.createTextNode('→'), toHead);
  const glyph = document.createElement('b');
  glyph.textContent = face[2];
  const who = document.createElement('span');
  who.textContent = `${s.people[emote.from]?.name || ''} → ${s.people[emote.to]?.name || ''}　${face[1]}`;
  node.append(heads, glyph, who);
  for (let n = 0; n < 8; n++) {
    const spark = document.createElement('i');
    spark.className = 'spark';
    const angle = (Math.PI * 2 * n) / 8;
    spark.style.setProperty('--dx', Math.round(Math.cos(angle) * 52) + 'px');
    spark.style.setProperty('--dy', Math.round(Math.sin(angle) * 40) + 'px');
    node.append(spark);
  }
  const ring = document.createElement('div');
  ring.className = 'ring';
  ring.style.setProperty('--tx', tx);
  ring.style.setProperty('--ty', ty);
  el('flys').append(node, ring);
  const cell = el('board').children[emote.to];
  if (cell) {
    cell.classList.add('ping');
    const badge = document.createElement('i');
    badge.className = 'badge';
    badge.textContent = face[2];
    cell.append(badge);
    setTimeout(() => {
      cell.classList.remove('ping');
      badge.remove();
    }, 2600);
  }
  joke(face[3]);
  setTimeout(() => {
    node.remove();
    ring.remove();
  }, 2800);
}

let audio = null;
function pokeAudio() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audio) audio = new Ctx();
  if (audio.state === 'suspended') audio.resume();
  return audio;
}

function blip(ctx, freq, time, dur, type, volume) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, time);
  gain.gain.setValueAtTime(volume, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(time);
  osc.stop(time + dur);
  return osc;
}

function joke(kind) {
  const ctx = pokeAudio();
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime;
  if (kind === 'laugh') {
    [0, 0.09, 0.18].forEach((delay, i) => blip(ctx, 480 + i * 90, t + delay, 0.08, 'square', 0.045));
  } else if (kind === 'slide') {
    const osc = blip(ctx, 680, t, 0.32, 'sawtooth', 0.04);
    osc.frequency.exponentialRampToValueAtTime(120, t + 0.3);
  } else if (kind === 'boing') {
    const osc = blip(ctx, 180, t, 0.38, 'sine', 0.07);
    osc.frequency.exponentialRampToValueAtTime(720, t + 0.08);
    osc.frequency.exponentialRampToValueAtTime(240, t + 0.34);
  } else if (kind === 'sigh') {
    const osc = blip(ctx, 420, t, 0.45, 'triangle', 0.04);
    osc.frequency.exponentialRampToValueAtTime(160, t + 0.42);
  } else if (kind === 'chime') {
    [660, 880, 1175].forEach((freq, i) => blip(ctx, freq, t + i * 0.06, 0.18, 'sine', 0.04));
  } else if (kind === 'soft') {
    blip(ctx, 523, t, 0.22, 'sine', 0.04);
    blip(ctx, 659, t + 0.12, 0.28, 'sine', 0.035);
  } else if (kind === 'bye') {
    blip(ctx, 392, t, 0.12, 'triangle', 0.04);
    blip(ctx, 330, t + 0.14, 0.2, 'triangle', 0.035);
  } else if (kind.startsWith('plop')) {
    const n = kind === 'plop3' ? 3 : kind === 'plop2' ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const osc = blip(ctx, 150 - i * 22, t + i * 0.13, 0.16, 'sine', 0.08);
      osc.frequency.exponentialRampToValueAtTime(55, t + i * 0.13 + 0.14);
    }
  } else {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * 0.22);
    const buffer = ctx.createBuffer(1, length, rate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(400, t);
    filter.frequency.exponentialRampToValueAtTime(2400, t + 0.18);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.05, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(t);
  }
}

function clock() {
  if (!state) {
    el('clock').textContent = '';
    return;
  }
  const round = state.round ? `第 ${state.round} / 4 局` : '尚未开局';
  const wall = state.phase === 'lobby' ? '' : ` · 牌墙 ${state.remaining} 张`;
  const leftMs = state.until ? Math.max(0, state.until - Date.now()) : 0;
  const left = state.until ? ` · ${Math.max(0, Math.ceil(leftMs / 1000))} 秒` : '';
  el('clock').textContent = round + wall + left;
  const waiting = new Set(state.waiting || []);
  const ratio = state.until && state.limit ? Math.min(1, leftMs / (state.limit * 1000)) : 0;
  document.querySelectorAll('#board .time').forEach(track => {
    const on = waiting.has(Number(track.dataset.seat));
    track.classList.toggle('off', !on);
    track.classList.toggle('hot', on && ratio < 0.25);
    const fill = track.querySelector('i');
    if (fill) fill.style.transform = `scaleX(${on ? ratio : 0})`;
  });
}

function liftForKeyboard() {
  const viewport = window.visualViewport;
  if (!viewport) return;
  const app = el('app');
  app.style.height = viewport.height + 'px';
  app.style.transform = `translateY(${viewport.offsetTop}px)`;
}

el('propose').onclick = () => {
  if (order.length !== 8) {
    say('请先把八张牌排成一句');
    return;
  }
  act('propose', {ids: order, note: el('note').value});
};
el('clear').onclick = () => {
  if (!state) return;
  order = state.hand.map(tile => tile.id);
  selected = null;
  pendingDiscard = null;
  paint();
};
function seatName() {
  const name = el('nick').value.trim() || '牌友';
  el('nick').value = name;
  localStorage.nick = name;
  return name;
}
el('joinOpen').onclick = () => {
  const box = el('joinBox');
  box.hidden = !box.hidden;
  if (!box.hidden) el('code').focus();
};
for (const op of ['create', 'join', 'solo']) {
  el(op).onclick = () => {
    const name = seatName();
    const data = {name};
    if (op === 'join') {
      data.code = el('code').value.trim();
      if (!data.code) {
        el('joinBox').hidden = false;
        el('code').focus();
        say('请填写六位房号');
        return;
      }
    }
    act(op, data);
  };
}
el('nick').addEventListener('keydown', event => {
  if (event.key === 'Enter') el('solo').click();
});
el('code').addEventListener('keydown', event => {
  if (event.key === 'Enter') el('join').click();
});
el('emote').onclick = () => {
  pokeAudio();
  el('emoteBox').hidden = !el('emoteBox').hidden;
  if (state) renderEmotes(state);
  if (!el('emoteBox').hidden) el('emoteBox').scrollIntoView({block: 'nearest'});
};
el('invite').onclick = async () => {
  const link = location.href;
  try {
    await navigator.clipboard.writeText(link);
    say('邀请链接已复制');
  } catch {
    say('请手动复制邀请链接：' + link);
  }
};
el('addWord').onclick = async () => {
  const text = el('word').value.trim();
  if (!text) {
    say('请写入要加的字');
    return;
  }
  const before = state?.lexicon || 0;
  const beforeGone = state?.gone?.length || 0;
  const next = await act('words', {text});
  if (!next) return;
  el('word').value = '';
  if ((next.gone?.length || 0) < beforeGone) say('这些字回到下一局了。');
  else say(next.lexicon > before ? `加了 ${next.lexicon - before} 个字，下一局进牌堆。每种最多四张。` : '这些字已经在词库里。');
};
el('word').addEventListener('keydown', event => {
  if (event.key === 'Enter') el('addWord').click();
});
el('home').onclick = () => location.assign('/');
document.addEventListener('pointerdown', () => {
  pokeAudio();
}, {passive: true});
window.visualViewport?.addEventListener('resize', liftForKeyboard);
window.visualViewport?.addEventListener('scroll', liftForKeyboard);

let generation = 0, polling = false;
async function poll(code) {
  if (busy || polling) return;
  polling = true;
  const start = generation;
  try {
    const next = await api(null, code);
    if (start === generation) update(next);
  } catch (error) {
    if (state) say('同步失败：' + error.message);
    else {
      el('booting').hidden = true;
      el('entry').hidden = false;
      el('app').classList.remove('playing');
      say(error.message);
    }
  } finally {
    polling = false;
  }
}
if (codeFromLink) poll(codeFromLink);
setInterval(() => { if (state && !document.hidden) poll(state.code); }, 1200);
setInterval(clock, 500);
document.addEventListener('visibilitychange', () => { if (!document.hidden && state) poll(state.code); });
window.addEventListener('online', () => { if (state) poll(state.code); });
