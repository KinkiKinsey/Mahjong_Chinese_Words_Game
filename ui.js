import {updateScene} from './scene.js';
import {createTable} from './table.js';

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
const roles = [
  {id: 'afei', name: '阿绯', job: '主唱', line: '她能听见人与人之间的命线。船票上有一根线断了，她想知道另一端是谁。'},
  {id: 'qingxu', name: '青序', job: '领舞', line: '他能一步跨过折叠的空间。昨夜，他循着未来的脚步声，走到了五岛码头。'},
  {id: 'chengye', name: '澄夜', job: '贝斯手', line: '她的低音能改变引力。那封船票始终悬在琴弦上，只有朝向五岛，它才肯落下。'},
  {id: 'yinlv', name: '银律', job: '鼓手', line: '他能让时间停一拍。听完明晚的演出录音，他数了三遍，掌声里只剩三个人。'}
];
const letter = '巡演前夜，一封烫金船票送到四人手中。背面只有一句话：「明晚的奏乐，你们少了一个人。」落款是四个人自己的笔迹。为了找回那个会消失的队友，他们登上五岛。这里每一桌麻将，都会拼出一段尚未发生的记忆。';
const islandBrief = {
  plain: [
    ['play', '玩法', '先摸一张。再点一张打出去。手里先是 7 张。'],
    ['win', '怎么赢', '凑满八张，排成一句。两个人点认可，你 +1 分。'],
    ['lose', '怎么输', '两个人不认可。这句不算，你再打一张。'],
    ['spec', '特别', '刚拿到的字，也可以马上打出去。']
  ],
  volcano: [
    ['play', '玩法', '每个人打出一张，然后等熔岩加一格。'],
    ['spec', '到四格', '四个人都打过一张以后，轮到谁，谁就烧掉自己的一张，再补一张。不会在别人的回合烧你的牌。'],
    ['win', '怎么赢', '胡牌 +1。'],
    ['lose', '怎么输', '牌墙不够补了，这一局停下，谁都不加分。']
  ],
  lie: [
    ['play', '玩法', '紫边的牌是假的。点它，写一个假字，再点确认。确认以后不能改。'],
    ['spec', '然后', '先看这句话认不认可。再选质疑，或放行。'],
    ['win', '怎么赢', '句子是真的，胡牌 +3。假字没人发现，胡牌 +1。'],
    ['lose', '怎么输', '假字被发现，你 -2。发现的人，每人 +1。']
  ],
  night: [
    ['play', '玩法', '名字藏起来。每打一步，座位就换。表情可以发给别人，挂在对方头上。'],
    ['spec', '然后', '别人猜这句话是谁写的。猜对打勾，没猜对打一个叉。'],
    ['win', '怎么赢', '猜你的人不到两个，你 +3，其他人 -1。'],
    ['lose', '怎么输', '两个人猜对，你 -3，其他人 +1。']
  ],
  swap: [
    ['play', '玩法', '轮到你，先从三张牌里抽一张。牌翻开，停在你面前，看清再消失。'],
    ['spec', '对调', '点一位对手。你们各打出一张，然后换到对方那张。手里还是 7 张。'],
    ['spec', '重铸', '点自己的两张。这两张打出去，然后牌墙再给你两张。'],
    ['spec', '盲换', '你先盖一张。其他人也各盖一张，然后你和随机的一位交换。另外两张退还。'],
    ['win', '怎么赢', '胡牌 +1。'],
    ['lose', '不想用', '点跳过。这张能力就不用了，接着摸牌。']
  ],
  tour: [
    ['play', '玩法', '先打平凡岛。然后每座岛打两局，一共十局。'],
    ['spec', '然后', '换岛以后，就等那座岛自己的规则。'],
    ['win', '怎么赢', '平凡和火山胡牌 +1。置换也是 +1。'],
    ['lose', '怎么输', '谎言看真假。暗夜看有没有猜中。扣分跟着那座岛。']
  ]
};
function briefKey(source) {
  if (source?.phase && source.phase !== 'lobby' && source.island) return source.island;
  if (source?.mode === 'tour') return 'tour';
  return source?.isle || 'plain';
}
function fillBrief(node, source) {
  if (!node) return;
  const rows = islandBrief[briefKey(source)] || islandBrief.plain;
  node.replaceChildren();
  node.classList.add('brief');
  for (const [kind, label, text] of rows) {
    const line = document.createElement('p');
    const mark = document.createElement('b');
    mark.className = kind;
    mark.textContent = label;
    line.append(mark, document.createTextNode(text));
    node.append(line);
  }
}
const scoreCard = {
  plain: [['win', '+1', '胡牌']],
  volcano: [['win', '+1', '胡牌'], ['lose', '0', '牌不够补，这一局不算']],
  lie: [['win', '+3', '句子是真的'], ['lose', '−1', '质疑错的人，每人'], ['win', '+1', '幻影没人质疑'], ['lose', '−2', '幻影被抓住，作者'], ['win', '+1', '抓对的人，每人']],
  night: [['win', '+3', '猜对不到两个人，作者'], ['lose', '−1', '这时其他人'], ['lose', '−3', '两个人猜对，作者'], ['win', '+1', '这时其他人']],
  swap: [['win', '+1', '胡牌']]
};
function routeStops(route) {
  const stops = [];
  (route || []).forEach((id, index) => {
    const last = stops.at(-1);
    if (last && last.id === id) last.to = index + 1;
    else stops.push({id, from: index + 1, to: index + 1});
  });
  return stops;
}
function paintLedger(s) {
  const button = el('ledger');
  const box = el('ledgerBox');
  if (!button || !box) return;
  const tour = s?.mode === 'tour';
  button.hidden = !tour;
  if (!tour) {
    box.hidden = true;
    button.setAttribute('aria-pressed', 'false');
    return;
  }
  button.setAttribute('aria-pressed', box.hidden ? 'false' : 'true');
  if (box.hidden) return;
  const scores = (s.people || []).map(person => person.score);
  const key = [s.phase, s.round, s.island, (s.route || []).join(','), scores.join(',')].join('|');
  if (box.dataset.key === key) return;
  box.dataset.key = key;
  box.replaceChildren();
  const title = document.createElement('h3');
  title.textContent = '记分板';
  const now = document.createElement('p');
  now.className = 'leg-now';
  const round = s.round || 0;
  now.textContent = round ? '第 ' + round + ' / ' + (s.rounds || 10) + ' 局 · ' + (s.islandName || '五岛') : '还没开局 · 一共十局';
  box.append(title, now);
  if (scores.some(score => score != null)) {
    const who = document.createElement('div');
    who.className = 'who';
    s.people.forEach(person => {
      if (!person || person.score == null) return;
      const chip = document.createElement('span');
      chip.textContent = person.name + '  ' + person.score + ' 分';
      who.append(chip);
    });
    box.append(who);
  } else if (s.night) {
    const hidden = document.createElement('p');
    hidden.className = 'leg-now';
    hidden.textContent = '暗夜这一局，分数先藏着。';
    box.append(hidden);
  }
  const stops = routeStops(s.route);
  const list = document.createElement('div');
  list.className = 'stops';
  const shown = stops.length ? stops : ['plain', 'volcano', 'lie', 'night', 'swap'].map(id => ({id, from: 0, to: 0}));
  for (const stop of shown) {
    const card = document.createElement('article');
    if (round && round >= stop.from && round <= stop.to) card.className = 'now';
    const head = document.createElement('b');
    const name = isleName[stop.id] || stop.id;
    head.textContent = name;
    if (stop.from) {
      const span = document.createElement('small');
      span.textContent = stop.from === stop.to ? '  第' + stop.from + '局' : '  第' + stop.from + '–' + stop.to + '局';
      head.append(span);
    }
    const pts = document.createElement('div');
    pts.className = 'pts';
    for (const [kind, mark, text] of scoreCard[stop.id] || []) {
      const line = document.createElement('span');
      const num = document.createElement('i');
      num.className = kind;
      num.textContent = mark;
      line.append(num, document.createTextNode(text));
      pts.append(line);
    }
    card.append(head, pts);
    list.append(card);
  }
  box.append(list);
}
const powers = {
  trade: {name: '对调', kid: '和一位朋友各换一张。', steps: '点一位对手的头像，再点「确认交换」。你们各随机换走一张，手里还是 7 张。'},
  recast: {name: '重铸', kid: '丢掉两张，再摸两张。', steps: '点自己的两张牌，它们会亮起来。再点「重铸这两张」。旧的离开，牌墙补两张新的。'},
  blind: {name: '盲换', kid: '大家各盖一张，你随机换一位。', steps: '先点一张自己的牌盖上。另外三人也各盖一张。你只和其中随机的一位交换，另外两张还给他们。'}
};
let state = null, order = [], selected = null, pendingDiscard = null, pendingDelete = null, busy = false, signature = '', table = null, emoteTo = null;
let seenBurn = '', seenVerdict = '', seenPower = '', coverNoted = '';
let burnBarKey = '';
let burnBarUntil = 0;
let tableMode = 'isle', tableIsle = 'plain', aimSeat = null, pair = [], seenEvents = new Set(), eventsReady = false, seenLines = new Set(), linesReady = false, localVoice = '', localVoiceAt = 0, helpFocus = null, previewRole = '', reselecting = false, modePick = null, launchSent = false;
let flatFallback = false, listOpen = false, maskId = null;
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

function abilityCue(text) {
  const node = document.createElement('p');
  node.className = 'ability-cue';
  node.textContent = text;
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

el('felt').addEventListener('webglcontextlost', event => {
  event.preventDefault();
  flatFallback = true;
  if (state) paint();
});
el('felt').addEventListener('webglcontextrestored', () => {
  flatFallback = false;
  if (state) {
    paint();
    table?.resize();
  }
});
let freshTile = null;
function update(next) {
  const previous = state;
  if (previous?.round === next.round && previous.hand.length === 7 && next.hand.length === 8) {
    freshTile = next.hand.find(tile => !previous.hand.some(old => old.id === tile.id))?.id ?? null;
  } else if (previous?.round !== next.round || next.hand.length !== 8) freshTile = null;
  if (state && state.stage !== next.stage) {
    el('note').value = '';
    pair = [];
    aimSeat = null;
    el('poke').hidden = true;
  }
  if (!(next.phase === 'aim' && next.ability === 'recast')) pair = [];
  if (!(next.phase === 'aim' && next.ability === 'trade')) aimSeat = null;
  if (state && next.notice && next.notice !== state.notice) say(next.notice);
  window.tableAudio?.transition(previous, next);
  if (modePick && next.mode === modePick.mode && (next.isle || '') === (modePick.isle || '')) modePick = null;
  if (previous?.phase === 'lobby' && next.phase !== 'lobby') showEntrance(next);
  state = next;
  updateScene(previous, next);
  reconcile(state.hand || []);
  const sig = JSON.stringify(next);
  if (signature !== sig) {
    signature = sig;
    paint();
    playMoments(previous, next);
  }
}

async function act(op, data = {}) {
  if (busy || (!state && !['create', 'join', 'solo'].includes(op))) return;
  busy = true;
  generation++;
  try {
    const next = await api({op, code: state?.code, stage: state?.stage, match: state?.match, ...data});
    update(next);
    history.replaceState(null, '', '?room=' + next.code);
    return next;
  } catch (error) {
    if (!(launchSent && error.message === '已经开局')) say(error.message);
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
      onZoom(id) {
        const tile = state?.hand.find(item => item.id === id);
        if (tile?.phantom && !tile.mask) openMask(tile);
      },
      onZoomOut() {
        if (el('maskSheet')?.open) el('maskSheet').close();
      },
      onSelect(id) {
        const tile = state?.hand.find(item => item.id === id);
        if (!tile) return;
        if (tile.phantom && !tile.mask) {
          openMask(tile);
          return;
        }
        pendingDelete = null;
        pendingDiscard = null;
        if (state?.phase === 'aim' && state.ability === 'recast') {
          pair = pair.includes(id) ? pair.filter(item => item !== id) : [...pair, id].slice(-2);
        }
        selected = selected === id ? null : id;
        paint();
      },
      onDiscard(id) {
        if (!state || state.seat !== state.active || !['compose', 'discard'].includes(state.phase)) {
          say('现在不能打出');
          paint();
          return;
        }
        selected = id;
        pendingDiscard = id;
        paint();
      },
      onGift(n) {
        if (!state || state.phase !== 'gift' || state.seat !== state.active) return;
        table?.armFlip?.(n);
        act('pick', {n});
      },
      onSeat(seat) {
        if (!state || seat === state.seat || !state.people[seat]) return;
        if (state.phase === 'aim' && state.ability === 'trade' && state.seat === state.active) {
          aimSeat = seat;
          say('和 ' + state.people[seat].name + ' 各换一张。再点确认。');
          paint();
          return;
        }
        openEmote(seat);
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
  const who = s.night && s.seat !== s.active ? '有人' : (s.people[s.active]?.name || '');
  el('entry').hidden = true;
  el('booting').hidden = true;
  const waitingRoom = s.phase === 'lobby';
  el('stage').hidden = waitingRoom;
  el('dock').hidden = false;
  el('app').classList.add('playing');
  el('app').classList.toggle('lobby', waitingRoom);
  el('app').classList.remove('flat');
  const look = s.island || 'plain';
  el('app').dataset.island = look;
  el('room').textContent = '房号 ' + s.code;
  const titles = {
    lobby: `等待入座 · ${s.people.length}/4 · ${modeLabel(s)}`,
    take: `轮到${who}取字`,
    compose: `${who}在组句`,
    discard: `没有通过，${who}请弃一张`,
    vote: '这句话说得通吗？',
    ended: '本局结束',
    finished: '本场结束',
    gift: `轮到${who}抽能力`,
    aim: who + (s.ability === 'trade' ? '在选对调对象' : s.ability === 'recast' ? '在重铸' : '在盖牌'),
    cover: '各自盖一张',
    doubt: '要质疑这句吗？',
    guess: '猜这句是谁写的'
  };
  const offer = meldOffer(s);
  el('status').textContent = titles[s.phase] || '';
  el('hint').hidden = true;
  el('farewell').hidden = true;
  el('scene').hidden = true;
  el('sentence').hidden = true;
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
      const portrait = seatFace(person, i);
      const name = document.createElement('b');
      name.textContent = person.name + (i === s.seat ? '（我）' : '');
      const meta = document.createElement('small');
      const relative = (i-s.seat+4)%4;
      const bits = [[ '本家','下家','对家','上家' ][relative]];
      if (person.score != null) bits.push(person.score + (s.mode && s.mode !== 'classic' ? '分' : '胜'));
      if (s.round && s.counts?.[i] != null) bits.push(s.counts[i]+'张');
      name.title=person.name;
      if (live) bits[0] = s.phase === 'vote' ? '亮句' : '行动中';
      if (person.role && !s.night) bits.push(roleOf(person.role)?.name || '');
      if (['lobby', 'ended'].includes(s.phase)) bits.push(person.ready ? '已准备' : '未准备');
      if (s.phase === 'discard' && s.bonus && i === s.active) bits.push('多' + s.bonus + '秒');
      meta.textContent = bits.join(' · ');
      const track = document.createElement('span');
      track.className = 'time off';
      track.dataset.seat = String(i);
      const fill = document.createElement('i');
      track.append(fill);
      cell.dataset.seat = String(i);
      cell.append(portrait, name, meta, track);
      if (i !== s.seat) {
        cell.classList.add('aim');
        cell.tabIndex = 0;
        cell.setAttribute('role','button');
        cell.setAttribute('aria-label', person.name + '，' + bits.join('，'));
        cell.onkeydown = event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); cell.click(); } };
        cell.onclick = () => openEmote(i);
      }
    }
    board.append(cell);
  }
  el('emote').hidden = false;
  el('voice').hidden = false;
  const actions = el('actions');
  actions.replaceChildren();
  const canDrop = mine && ['compose', 'discard'].includes(s.phase);
  const liveHand = s.hand?.length && !['lobby', 'finished'].includes(s.phase);
  const picked = selected != null ? s.hand.find(tile => tile.id === selected) : null;
  {
    if (['ended', 'finished'].includes(s.phase)) {
      const label = me.ready ? '取消准备' : '同房再开';
      actions.append(button(label, () => act('ready', {ready: !me.ready})));
    }
    if (s.phase === 'lobby' && s.host && s.people.length < 4) actions.append(button('补上机器人', () => act('bots'), false, 'quiet'));
    if (s.phase === 'lobby' && s.host) {
      const readyOpen = s.people.length === 4 && s.people.every(person => person.bot || (person.role && person.ready));
      const counting = !!s.launchAt && s.launchAt > Date.now();
      actions.append(button(counting ? '取消 · B' : '进入战场 · Enter', () => counting ? act('hold') : beginLaunch(), !readyOpen && !counting));
    }
    if (s.phase === 'take' && mine && pendingDiscard == null) {
      actions.append(button('摸一张', () => act('draw')));
      if (offer) actions.append(button((offer.kind === 'gang' ? '杠「' : '碰「') + offer.g + '」', () => act(offer.kind), false, 'meld'));
      if (s.river.length) actions.append(button('拿「' + s.river.at(-1) + '」', () => act('claim'), false, 'quiet'));
    }
    if (s.phase === 'aim' && mine) {
      if (s.ability === 'trade') {
        actions.append(abilityCue(aimSeat == null ? '点一位对手，或点下面的名字。双方各随机换一张。' : '再点确认，和 ' + (s.people[aimSeat]?.name || '') + ' 各换一张。'));
        for (let i = 0; i < s.people.length; i++) {
          if (i === s.seat || !s.people[i]) continue;
          const name = s.people[i].name;
          actions.append(button((aimSeat === i ? '已选 · ' : '对调 · ') + name, () => {
            aimSeat = i;
            say('和 ' + name + ' 各换一张。再点确认。');
            paint();
          }, false, 'quiet'));
        }
        if (aimSeat != null) actions.append(button('确认与 ' + (s.people[aimSeat]?.name || '') + ' 交换', () => act('swap', {to: aimSeat})));
      } else if (s.ability === 'recast') {
        const names = pair.map(id => s.hand.find(tile => tile.id === id)?.g).filter(Boolean);
        actions.append(abilityCue(names.length === 2 ? '红框的两张会离开，牌墙再补两张。' : '点自己的两张牌。红框表示这两张要丢掉。'));
        actions.append(button(names.length === 2 ? '重铸「' + names.join('」「') + '」' : '先点两张牌', () => act('recast', {ids: pair}), pair.length !== 2));
      } else if (s.ability === 'blind') {
        actions.append(abilityCue(picked ? '这张盖上后，你会和随机一位交换。' : '点自己的一张牌，再盖上。'));
        if (picked) actions.append(button('盖上「' + picked.g + '」', () => act('blind', {id: picked.id})));
      } else actions.append(abilityCue('这张能力现在不能用。'));
      actions.append(button('跳过', () => act('pass'), false, 'quiet'));
    }
    if (s.phase === 'cover' && !mine && !s.covered) {
      actions.append(abilityCue(picked ? '盖上这张，交给这一轮。' : '点自己的一张牌盖上。'));
      if (picked) actions.append(button('盖上「' + picked.g + '」', () => act('cover', {id: picked.id})));
    }
    if (s.phase === 'cover' && mine) actions.append(abilityCue('你的牌已经盖上，等另外三人。'));
    if (s.phase === 'doubt' && !mine && !s.voted) {
      actions.append(button('质疑', () => act('vote', {yes: true})));
      actions.append(button('放行', () => act('vote', {yes: false}), false, 'quiet'));
    }
    if (s.phase === 'guess' && !s.author && !s.voted) {
      for (const choice of s.choices || []) {
        actions.append(button(choice.name, () => act('guess', {token: choice.token})));
      }
    }
    if (s.phase === 'vote' && !mine && !s.voted) {
      actions.append(button('认可', () => act('vote', {yes: true})));
      actions.append(button('不认可', () => act('vote', {yes: false}), false, 'quiet'));
    }
    if (canDrop && pendingDiscard != null) {
      const glyph = s.hand.find(tile => tile.id === pendingDiscard)?.g || '';
      actions.append(button('打出「' + glyph + '」', () => act('discard', {tile: pendingDiscard})));
      actions.append(button('取消', () => { pendingDiscard = null; paint(); }, false, 'quiet'));
    } else if (canDrop && picked) {
      actions.append(button('打出「' + picked.g + '」', () => act('discard', {tile: picked.id})));
    }
  }
  const outcome = s.phase === 'ended' || s.phase === 'finished';
  el('detail').hidden = !outcome;
  if (outcome) {
    let text = [s.result, s.tally].filter(Boolean).join('　');
    if (s.phase === 'finished') {
      const best = Math.max(...s.people.map(person => person.score));
      const names = s.people.filter(person => person.score === best).map(person => person.name);
      text += names.length > 1 ? `　并列冠军：${names.join('、')}` : `　冠军：${names[0]}`;
    }
    el('detail').textContent = text;
    el('detail').className = 'reveal';
  }
  const editing = mine && s.phase === 'compose';
  el('editor').hidden = !editing;
  el('propose').disabled = !(editing && order.length === 8 && pendingDiscard == null);
  el('home').hidden = false;
  const livePlay = !['lobby', 'ended', 'finished'].includes(s.phase);
  el('app').classList.toggle('live', livePlay);
  fillBrief(el('playNote'), s);
  const sound = el('soundToggle');
  const fx = el('fxToggle');
  if (sound && fx) {
    if (livePlay) {
      el('rail').insertBefore(fx, el('emote'));
      el('rail').insertBefore(sound, fx);
    } else {
      el('top').append(sound, fx);
    }
  }
  paintLex(picked, liveHand);
  paintFlames(s);
  if (me.role) localStorage.role = me.role;
  paintCast();
  paintScene();
  paintTarot();
  paintFlat();
  paintRack();
  paintDeploy();
  paintCoverNotice();
  paintLedger(s);
  ensureTable();
  table?.setMood?.(look);
  const marks = emoteMarks(s);
  table?.sync(s, {order, selected, pending: pendingDiscard, fresh: freshTile, pair, marks, lines: s.lines || []});
  const showDock = !el('cast').hidden || el('actions').childElementCount > 0 || !el('editor').hidden || !el('detail').hidden;
  el('dock').hidden = !showDock;
  clock();
  playEvents(s);
  playLines(s);
}

function paintLex(picked, liveHand) {
  const drop = el('lexDrop');
  if (!drop) return;
  if (pendingDelete) {
    drop.hidden = false;
    drop.textContent = '确认删掉「' + pendingDelete + '」';
    drop.className = 'danger';
    drop.onclick = async () => {
      const glyph = pendingDelete;
      const next = await act('drop', {glyphs: [glyph]});
      pendingDelete = null;
      selected = null;
      if (next) say('「' + glyph + '」下一局不见');
      else paint();
    };
    return;
  }
  if (!(picked && liveHand)) {
    drop.hidden = true;
    return;
  }
  drop.hidden = false;
  drop.className = '';
  if ((state.gone || []).includes(picked.g)) {
    drop.textContent = '留下「' + picked.g + '」';
    drop.onclick = async () => {
      const glyph = picked.g;
      const next = await act('keep', {glyphs: [glyph]});
      selected = null;
      if (next) say('「' + glyph + '」留下了');
    };
  } else {
    drop.textContent = '删掉「' + picked.g + '」';
    drop.onclick = () => {
      pendingDelete = picked.g;
      paint();
    };
  }
}

function meldOffer(s) {
  if (s.phase !== 'take' || s.seat !== s.active || s.meldOff || !s.river?.length) return null;
  const glyph = s.river.at(-1);
  const count = s.hand.filter(tile => tile.g === glyph).length;
  if (count === 3) return {kind: 'gang', g: glyph};
  if (count === 2) return {kind: 'peng', g: glyph};
  return null;
}

function phoneHand() {
  return flatFallback;
}
function coachHint(s) {
  const mine = s.seat === s.active;
  const who = s.night && !mine ? '有人' : (s.people[s.active]?.name || '对方');
  if (s.island === 'volcano' && !['lobby', 'ended', 'finished'].includes(s.phase)) {
    const burned = (s.burn || []).find(item => item.seat === s.seat && item.lost);
    if (burned) return `你的「${burned.lost}」烧掉了，补进的是「${burned.got}」。手里还是这么多张。`;
    return '四个人都打过一张以后，轮到你，才烧掉你自己的一张，再补一张。';
  }
  if (s.island === 'lie' && !['lobby', 'ended', 'finished'].includes(s.phase)) {
    const blank = (s.hand || []).find(tile => tile.phantom && !tile.mask);
    if (blank) return '点那张紫边的牌。真字印在牌上，写一个假字，再点确认。确认以后不能改，打出前必须确认。';
    const masked = (s.hand || []).find(tile => tile.phantom && tile.mask);
    if (masked) return `「${masked.mask}」是假字，「${masked.real}」是真字。别人只能看见「${masked.mask}」。`;
    if (s.phase === 'doubt' && !mine) return '点「质疑」表示你觉得有假字。点「放行」表示让这句过去。';
    if (s.phase === 'doubt') return '等三位朋友选择质疑或放行。';
  }
  if (s.island === 'night' && !['lobby', 'ended', 'finished'].includes(s.phase)) {
    if (s.phase === 'guess' && !s.author) return '名字被打乱了。点你觉得写下这句话的人。不要看座位，座位每次都在换。';
    if (s.phase === 'guess') return '等别人猜。两个人猜对，你会得到一个紫色的叉。';
    return '三个人都叫匿名，位置刚换过。点头像，或点发表情，可以把表情发给别人。';
  }
  if (s.island === 'swap') {
    if (s.phase === 'gift') return mine
      ? '三张塔罗封面一样。点一张翻开。这一张必须抽。'
      : `${who}正在翻牌。翻开之前，谁也不知道是哪一种。`;
    const info = powers[s.ability];
    if (info && ['aim', 'cover'].includes(s.phase)) return info.steps;
  }
  return '';
}

function roleOf(id) {
  return roles.find(item => item.id === id) || null;
}

function faceNode(role, label) {
  const node = document.createElement('span');
  node.className = 'cast-face';
  if (role) node.dataset.role = role;
  node.setAttribute('role', 'img');
  node.setAttribute('aria-label', label || roleOf(role)?.name || '牌友');
  return node;
}

function stamp(text) {
  const node = document.createElement('span');
  node.className = 'stamp';
  node.textContent = text;
  return node;
}

function seatFace(person) {
  if (state?.night) return stamp('匿');
  if (person?.role) return faceNode(person.role, person.name);
  return stamp((person?.name || '位').slice(0, 1));
}

function paintCast() {
  const box = el('cast');
  const open = state.phase === 'lobby' || (['ended', 'finished'].includes(state.phase) && !state.people[state.seat]?.locked);
  box.hidden = state.phase !== 'lobby' && !['ended', 'finished'].includes(state.phase);
  if (box.hidden) return;
  const mine = state.people[state.seat];
  const locked = !!mine.locked;
  if (locked) {
    reselecting = false;
    previewRole = mine.role || previewRole;
  } else if (!reselecting && !previewRole) previewRole = mine.role || '';
  box.replaceChildren();
  const note = document.createElement('details');
  note.className = 'letter';
  const summary = document.createElement('summary');
  summary.textContent = '五岛来信';
  const prose = document.createElement('p');
  prose.textContent = letter;
  note.append(summary, prose);
  box.append(note);
  if (state.phase !== 'lobby') {
    const again = document.createElement('p');
    again.textContent = roleOf(mine.role)?.name ? '这一趟你是' + roleOf(mine.role).name + '。' : '同房再开，角色还是这一位。';
    box.append(again);
    return;
  }
  const picked = roleOf(locked ? mine.role : previewRole);
  const row = document.createElement('div');
  row.className = 'cast-row';
  for (const role of roles) {
    const node = document.createElement('button');
    node.type = 'button';
    node.className = 'portrait';
    const photo = document.createElement('img');
    photo.src = '/cast/' + role.id + '.jpg?v=panel';
    photo.alt = role.name;
    const caption = document.createElement('span');
    caption.append(document.createTextNode(role.name));
    const job = document.createElement('small');
    job.textContent = role.job;
    caption.append(job);
    node.append(photo, caption);
    node.setAttribute('aria-pressed', picked?.id === role.id ? 'true' : 'false');
    node.disabled = locked;
    node.onclick = () => {
      previewRole = role.id;
      paint();
    };
    row.append(node);
  }
  const line = document.createElement('p');
  line.className = 'role-line';
  line.textContent = picked ? picked.name + ' · ' + picked.job + '　' + picked.line : '点一位，先看介绍。';
  box.append(row, line);
  if (!locked) {
    box.append(button('使用角色并准备', async () => {
      if (!previewRole) {
        say('先点一位');
        return;
      }
      if (mine.ready && mine.role !== previewRole) await act('ready', {ready: false});
      const seated = await act('role', {role: previewRole});
      if (seated) {
        reselecting = false;
        await act('ready', {ready: true});
      }
    }));
    if (previewRole || mine.role) {
      box.append(button('取消选择', async () => {
        reselecting = true;
        previewRole = '';
        if (mine.ready) await act('ready', {ready: false});
        else paint();
      }, false, 'quiet'));
    }
  } else {
    box.append(button(mine.ready ? '取消准备' : '准备', () => act('ready', {ready: !mine.ready})));
  }
  box.append(fieldMark());
  if (state.host) box.append(modePicker());
}

function fieldMark() {
  const chosen = shownMode();
  const node = document.createElement('div');
  node.className = 'field-mark';
  const kicker = document.createElement('small');
  kicker.textContent = '本场';
  const name = document.createElement('b');
  name.textContent = modeLabel(chosen);
  const brief = document.createElement('div');
  fillBrief(brief, chosen.mode === 'tour' ? {mode: 'tour', phase: 'lobby'} : {mode: 'isle', isle: chosen.isle || 'plain', phase: 'lobby'});
  node.append(kicker, name, brief);
  return node;
}

function shownMode() {
  if (modePick) return modePick;
  return {mode: state.mode, isle: state.isle || ''};
}

function modeLabel(s) {
  if (s.mode === 'tour') return '五岛排位';
  if (s.mode === 'isle' && s.isle && s.isle !== 'plain') return '单岛 · ' + (isleName[s.isle] || '');
  return '经典 · 平凡岛';
}

function modePicker() {
  const wrap = document.createElement('div');
  wrap.className = 'mode-pick';
  const choices = [
    ['经典 · 平凡岛', 'isle', 'plain'],
    ['五岛排位', 'tour', ''],
    ['火山岛', 'isle', 'volcano'],
    ['谎言岛', 'isle', 'lie'],
    ['暗夜岛', 'isle', 'night'],
    ['置换岛', 'isle', 'swap']
  ];
  const chosen = shownMode();
  for (const [label, mode, isle] of choices) {
    const on = chosen.mode === mode && (chosen.isle || '') === isle;
    const node = button(label, () => chooseMode(mode, isle), false, on ? 'marked' : 'quiet');
    node.setAttribute('aria-pressed', on ? 'true' : 'false');
    wrap.append(node);
  }
  return wrap;
}

function chooseMode(mode, isle) {
  modePick = {mode, isle};
  paint();
  act('mode', {mode, isle});
}

function beginLaunch() {
  if (!state?.host || state.phase !== 'lobby' || state.launchAt) return;
  const readyOpen = state.people.length === 4 && state.people.every(person => person.bot || (person.role && person.ready));
  if (!readyOpen) {
    say('等人选角并准备');
    return;
  }
  launchSent = false;
  act('launch');
}

function paintCoverNotice() {
  const need = state?.phase === 'cover' && state.seat !== state.active && !state.covered;
  const key = need ? String(state.match) + ':' + state.round + ':' + state.stage + ':' + state.active : '';
  let node = document.getElementById('coverNotice');
  if (!need || coverNoted === key) {
    if (!need) node?.remove();
    return;
  }
  if (node?.dataset.key === key) return;
  node?.remove();
  node = document.createElement('div');
  node.id = 'coverNotice';
  node.dataset.key = key;
  const who = state.night ? '有人' : (state.people[state.active]?.name || '有人');
  const title = document.createElement('b');
  title.textContent = who + ' 获得了盲换';
  const line = document.createElement('p');
  line.textContent = '要和你换一张';
  const hint = document.createElement('small');
  hint.textContent = '请从手里盖上一张';
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = '去盖牌';
  close.onclick = () => {
    coverNoted = key;
    node.remove();
  };
  node.append(title, line, hint, close);
  document.body.append(node);
}

function paintDeploy() {
  const node = el('deploy');
  if (!node) return;
  const at = state?.phase === 'lobby' ? state.launchAt || 0 : 0;
  const left = at - Date.now();
  const show = at > 0 && left > -500;
  node.hidden = !show;
  if (!show) {
    launchSent = false;
    return;
  }
  const n = Math.max(1, Math.ceil(left / 1000));
  node.querySelector('b').textContent = String(Math.min(3, n));
  node.querySelector('small').textContent = modeLabel(state);
  if (state.host && left <= 0 && !launchSent) {
    launchSent = true;
    act('start');
  }
}

function showEntrance(next) {
  const node = el('entrance');
  if (!node) return;
  node.querySelector('b').textContent = next.islandName || modeLabel(next);
  node.hidden = false;
  node.classList.remove('go');
  void node.offsetWidth;
  node.classList.add('go');
  window.tableAudio?.effect?.('deal');
  setTimeout(() => {
    node.hidden = true;
    node.classList.remove('go');
  }, 1400);
}

function paintScene() {
  el('scene').hidden = true;
}

function paintFlames() {
  const box = el('flames');
  if (!box) return;
  box.hidden = true;
  box.classList.remove('burning');
  box.replaceChildren();
}

function paintFlat() {
  el('flat').hidden = true;
  el('felt').hidden = false;
  return;
  const show = false;
  if (!show) return;
  const seats = el('flatSeats');
  const lineup = state.night
    ? mixSeats([0, 1, 2, 3].filter(index => index !== state.seat), (state.stage || 1) * 17 + (state.round || 1))
    : [3, 2, 1].map(relative => (state.seat + relative) % 4);
  if (state.night && seats.dataset.stage !== String(state.stage)) {
    seats.dataset.stage = String(state.stage);
    seats.classList.remove('reshuffle');
    void seats.offsetWidth;
    seats.classList.add('reshuffle');
  }
  if (!state.night) seats.classList.remove('reshuffle');
  seats.replaceChildren();
  for (const index of lineup) {
    const relative = (index - state.seat + 4) % 4;
    const person = state.people[index];
    const node = document.createElement('button');
    node.type = 'button';
    node.className = 'flat-seat' + (['take', 'compose', 'discard', 'gift', 'aim', 'vote'].includes(state.phase) && index === state.active ? ' live' : '');
    node.dataset.seat = String(index);
    const place = state.night ? '匿名' : ['本家', '下家', '对家', '上家'][relative];
    if (!person) node.textContent = '空位';
    else {
      node.append(seatFace(person));
      const name = document.createElement('b');
      name.textContent = person.name;
      const meta = document.createElement('small');
      meta.textContent = place + (person.score == null ? '' : ' · ' + person.score + '分');
      node.append(name, meta);
      if (state.ability && index === state.active) {
        const chip = document.createElement('small');
        chip.className = 'power';
        chip.textContent = powers[state.ability]?.name || '';
        node.append(chip);
      }
      node.onclick = () => openEmote(index);
    }
    seats.append(node);
  }
  const river = el('flatRiver');
  river.replaceChildren();
  const latest = document.createElement('strong');
  latest.textContent = state.river?.at(-1) || '—';
  const label = document.createElement('small');
  label.textContent = (state.islandName || '牌河') + ' · 余 ' + (state.remaining ?? 0);
  river.append(label, latest);
}

function paintRack() {
  const rack = el('rack');
  const writing = false;
  const show = phoneHand() && state.hand?.length && !['lobby', 'finished'].includes(state.phase);
  rack.hidden = !show;
  if (!show) {
    rack.replaceChildren();
    return;
  }
  const width = window.innerWidth - 24;
  rack.classList.toggle('wrap', state.hand.length >= 8 && width < 8 * 44 + 36);
  const typing = document.activeElement?.classList?.contains('fake-input') && rack.contains(document.activeElement);
  if (typing) {
    const pending = state.hand.find(item => String(item.id) === document.activeElement.dataset.id);
    if (pending?.phantom && !pending.mask) return;
  }
  rack.replaceChildren();
  for (const id of order) {
    const tile = state.hand.find(item => item.id === id);
    if (!tile) continue;
    const blank = tile.phantom && !tile.mask;
    const node = document.createElement('button');
    node.type = 'button';
    node.className = 'tile' + (pair.includes(id) ? ' drop' : '') + (selected === id || pair.includes(id) ? ' up' : '') + (tile.phantom ? ' phantom' + (tile.mask ? '' : ' blank') : '');
    node.dataset.id = String(id);
    node.dataset.glyph = tile.phantom ? (tile.mask || '') : tile.g;
    node.setAttribute('aria-pressed', selected === id ? 'true' : 'false');
    if (tile.phantom) {
      if (!tile.mask) node.textContent = '紫';
      else {
        const fake = document.createElement('b');
        fake.className = 'fake';
        fake.textContent = tile.mask;
        const truth = document.createElement('small');
        truth.className = 'truth';
        truth.textContent = tile.real;
        node.append(fake, truth);
      }
    } else node.textContent = tile.g;
    if (!tile.phantom && id === freshTile) {
      const mark = document.createElement('i');
      mark.textContent = '新';
      node.append(mark);
    }
    node.onclick = () => {
      if (blank) {
        openMask(tile);
        return;
      }
      pendingDelete = null;
      pendingDiscard = null;
      if (state.ability === 'recast' && state.phase === 'aim') {
        pair = pair.includes(id) ? pair.filter(item => item !== id) : [...pair, id].slice(-2);
        selected = id;
      } else selected = selected === id ? null : id;
      paint();
    };
    rack.append(node);
  }
}

function emoteMarks(s) {
  if (!s.emote) return [];
  const face = faces.find(entry => entry[0] === s.emote.face);
  return face ? [{seat: s.emote.to, glyph: face[2]}] : [];
}

function seenRel(s, seat) {
  if (!s?.night || seat === s.seat) return (seat - s.seat + 4) % 4;
  const others = [0, 1, 2, 3].filter(index => index !== s.seat);
  const mixed = mixSeats(others, (s.stage || 1) * 17 + (s.round || 1));
  return [3, 2, 1][mixed.indexOf(seat)];
}

const voiceLines = [
  ['hule', '我胡了'],
  ['xixi', '嘻嘻'],
  ['kuai', '快一点'],
  ['ganma', '你干什么'],
  ['simiao', '寺妙飞天冰绷绑'],
  ['kinki', '这把输了kinki请吃饭'],
  ['hua', '还是我家花最聪明']
];

function renderVoice() {
  const box = el('voiceBox');
  box.replaceChildren();
  const title = document.createElement('p');
  title.id = 'emoteWho';
  title.textContent = '点一句，头像上冒出来，大家都能听见。';
  box.append(title);
  const row = document.createElement('div');
  row.id = 'emoteFaces';
  for (const [id, text] of voiceLines) {
    const node = document.createElement('button');
    node.type = 'button';
    node.textContent = text;
    node.onclick = () => {
      localVoice = id;
      localVoiceAt = Date.now();
      window.tableAudio?.voice?.(id);
      act('line', {line: id});
      box.hidden = true;
    };
    row.append(node);
  }
  box.append(row);
}

function playLines(s) {
  const list = s.lines || [];
  if (!linesReady) {
    for (const item of list) seenLines.add(item.id);
    linesReady = true;
    return;
  }
  for (const item of list) {
    if (!item || seenLines.has(item.id)) continue;
    seenLines.add(item.id);
    if (item.from === s.seat && item.line === localVoice && Date.now() - localVoiceAt < 2500) continue;
    window.tableAudio?.voice?.(item.line);
  }
}

function openEmote(seat) {
  if (!state || !state.people[seat]) return;
  if (seat === state.seat) return;
  if (state.phase === 'aim' && state.ability === 'trade' && state.seat === state.active) {
    aimSeat = seat;
    el('emoteBox').hidden = true;
    paint();
    return;
  }
  emoteTo = seat;
  el('emoteBox').hidden = false;
  renderEmotes(state);
}

function renderEmotes(s) {
  if (emoteTo != null && !s.people[emoteTo]) emoteTo = null;
  const targets = el('emoteTargets');
  targets.replaceChildren();
  targets.hidden = false;
  const place = {1: '右边', 2: '对面', 3: '左边'};
  const who = emoteTo == null ? '' : (s.night ? (place[seenRel(s, emoteTo)] || '匿名') : s.people[emoteTo].name);
  el('emoteWho').textContent = emoteTo == null ? '先选一个对手' : '发给 ' + who;
  s.people.forEach((person, index) => {
    if (index === s.seat) return;
    const node = document.createElement('button');
    node.type = 'button';
    node.append(seatFace(person), document.createTextNode(s.night ? ({1: '右边', 2: '对面', 3: '左边'}[seenRel(s, index)] || '匿名') : person.name));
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
      if (emoteTo == null) {
        say('先点上面一位对手，再点表情');
        return;
      }
      act('emote', {to: emoteTo, face: id});
      el('emoteBox').hidden = true;
    };
    grid.append(node);
  }
}

function seatSpot(seat) {
  const rel = state?.night ? seenRel(state, seat) : (seat - state.seat + 4) % 4;
  return [['50%', '70%'], ['76%', '52%'], ['50%', '36%'], ['24%', '52%']][rel];
}

function seatBox(seat) {
  return document.querySelector(`[data-seat="${seat}"]`);
}

function playEvents(s) {
  const list = s.events || [];
  if (!eventsReady) {
    for (const item of list) seenEvents.add(item.id);
    eventsReady = true;
    return;
  }
  list.forEach((item, index) => {
    if (!item || seenEvents.has(item.id)) return;
    seenEvents.add(item.id);
    setTimeout(() => fly(item), index * 180);
  });
}

function fly(item) {
  const face = faces.find(entry => entry[0] === item.face);
  if (!face || !state) return;
  const fromName = state.people[item.from]?.name || '';
  const toName = state.people[item.to]?.name || '';
  const line = `${fromName} → ${toName} · ${face[1]}`;
  el('pokeLog').textContent = line;
  const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches || localStorage.plainEmote === '1';
  if (quiet) return;
  const [sx, sy] = seatSpot(item.from);
  const [tx, ty] = seatSpot(item.to);
  const node = document.createElement('div');
  node.className = 'fly ' + face[3];
  node.style.setProperty('--sx', sx);
  node.style.setProperty('--sy', sy);
  node.style.setProperty('--tx', tx);
  node.style.setProperty('--ty', ty);
  const glyph = document.createElement('b');
  glyph.textContent = face[2];
  const who = document.createElement('span');
  who.textContent = line;
  node.append(glyph, who);
  for (let n = 0; n < 8; n++) {
    const spark = document.createElement('i');
    spark.className = 'spark';
    const angle = (Math.PI * 2 * n) / 8;
    spark.style.setProperty('--dx', Math.round(Math.cos(angle) * 52) + 'px');
    spark.style.setProperty('--dy', Math.round(Math.sin(angle) * 40) + 'px');
    node.append(spark);
  }
  el('flys').append(node);
  joke(face[3]);
  setTimeout(() => node.remove(), 2800);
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

function joke() {
  return;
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
  const round = state.round ? `第 ${state.round} / ${state.rounds || 4} 局` : '尚未开局';
  const isle = state.islandName ? state.islandName + ' · ' : '';
  const wall = state.phase === 'lobby' ? '' : ` · 牌墙 ${state.remaining} 张`;
  const leftMs = state.until ? Math.max(0, state.until - Date.now()) : 0;
  const left = state.until ? ` · ${Math.max(0, Math.ceil(leftMs / 1000))} 秒` : '';
  el('clock').textContent = isle + round + wall + left;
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
  const shifted = viewport.offsetTop > 1;
  app.style.height = shifted ? viewport.height + 'px' : '';
  app.style.transform = shifted ? `translateY(${viewport.offsetTop}px)` : '';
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
function paintTarot() {
  const box = el('tarot');
  box.hidden = true;
  if (box.hidden) return;
  const mine = state.phase === 'gift' && state.seat === state.active;
  el('tarotTitle').textContent = mine ? '三张都洗过，点哪张都不知道' : '牌还扣着，等翻开';
  el('tarotPass').hidden = !mine;
  const row = el('tarotRow');
  const placed = tarotSpots((state.stage || 1) * 13 + (state.round || 1) * 7 + (state.match || 1) * 29);
  const fresh = row.dataset.stage !== String(state.stage);
  row.dataset.stage = String(state.stage);
  row.replaceChildren();
  for (let n = 0; n < 3; n++) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'tarot-card' + (fresh ? ' dealt' : '');
    card.disabled = !mine;
    card.style.left = placed[n].left.toFixed(1) + '%';
    card.style.top = placed[n].top.toFixed(0) + 'px';
    card.style.transform = 'rotate(' + placed[n].rot.toFixed(1) + 'deg)';
    const mark = document.createElement('b');
    mark.textContent = '？';
    const cap = document.createElement('small');
    cap.textContent = '未知';
    card.append(mark, cap);
    card.setAttribute('aria-label', '一张洗过的牌，翻开才知道能力');
    card.onclick = () => act('pick', {n});
    row.append(card);
  }
}
function tarotSpots(seed) {
  let n = seed || 1;
  const next = () => {
    n = (n * 1103515245 + 12345) >>> 0;
    return n / 4294967296;
  };
  return mixSeats([0, 1, 2], seed).map(col => ({
    left: col * 33 + next() * 2,
    top: next() * 18,
    rot: next() * 12 - 6
  }));
}
function mixSeats(list, seed) {
  const out = list.slice();
  let n = seed || 1;
  for (let i = out.length - 1; i > 0; i--) {
    n = (n * 1103515245 + 12345) >>> 0;
    const j = n % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
function fxLayer() {
  let node = document.getElementById('fxLayer');
  if (!node) {
    node = document.createElement('div');
    node.id = 'fxLayer';
    document.body.append(node);
  }
  return node;
}
function motionOff() {
  return matchMedia('(prefers-reduced-motion: reduce)').matches;
}
function playMoments(previous, next) {
  if (!previous || !next) return;
  const mine = (next.burn || []).find(item => item.seat === next.seat && item.lost);
  const burnKey = next.match + ':' + next.round + ':' + next.ashes;
  if (mine && next.island === 'volcano' && next.ashes > previous.ashes && burnKey !== seenBurn) seenBurn = burnKey;
  if (next.reveal?.length && previous.phase === 'doubt' && next.phase === 'discard') table?.burst?.(next.reveal);
  const verdictKey = next.verdict ? String(next.verdict.stage) + next.verdict.mark : '';
  if (next.verdict && verdictKey !== seenVerdict) seenVerdict = verdictKey;
  if (!next.ability) seenPower = '';
  else if (!previous.ability) seenPower = next.ability;
}
function showBurn(lost, got, previous, next) {
  const layer = fxLayer();
  const card = document.createElement('div');
  card.className = 'burn-card ash';
  card.innerHTML = '<b>' + lost + '</b><small>烧掉</small>';
  layer.append(card);
  const old = new Set((previous.hand || []).map(tile => tile.id));
  const arrived = (next.hand || []).find(tile => !old.has(tile.id));
  if (arrived) document.querySelector('#rack .tile[data-id="' + arrived.id + '"]')?.classList.add('ember');
  const wait = motionOff() ? 600 : 740;
  setTimeout(() => {
    card.remove();
    const drawn = document.createElement('div');
    drawn.className = 'burn-card arrive';
    drawn.innerHTML = '<b>' + got + '</b><small>补进</small>';
    layer.append(drawn);
    setTimeout(() => drawn.remove(), 800);
  }, wait);
}
function showReveal(pairs) {
  const layer = fxLayer();
  for (const pair of pairs) {
    for (let n = 0; n < 6; n++) {
      const shard = document.createElement('span');
      shard.className = 'shard';
      shard.textContent = pair.fake;
      layer.append(shard);
      const angle = (Math.PI * 2 * n) / 6;
      const dx = Math.cos(angle) * 110;
      const dy = Math.sin(angle) * 80;
      if (!motionOff()) shard.animate([
        {transform: 'translate(-50%,-50%)', opacity: 1},
        {transform: 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px)) scale(.4)', opacity: 0}
      ], {duration: 700, easing: 'ease-out'});
      setTimeout(() => shard.remove(), 800);
    }
    const real = document.createElement('div');
    real.className = 'burn-card arrive';
    real.innerHTML = '<b>' + pair.real + '</b><small>真字</small>';
    layer.append(real);
    setTimeout(() => real.remove(), 1100);
  }
}
function showVerdict(verdict) {
  const layer = fxLayer();
  const stamp = document.createElement('div');
  stamp.className = 'verdict ' + verdict.mark;
  stamp.innerHTML = '<b>' + (verdict.mark === 'cross' ? '✕' : '✓') + '</b><small>' + verdict.name + ' · ' + verdict.text + '</small>';
  layer.append(stamp);
  if (!motionOff()) stamp.animate([
    {transform: 'translate(-50%,-50%) scale(1.35)', opacity: 0},
    {transform: 'translate(-50%,-50%) scale(1)', opacity: 1}
  ], {duration: 280, easing: 'ease-out'});
  setTimeout(() => stamp.remove(), 1600);
}
function showPower(ability, seat) {
  const layer = fxLayer();
  const card = document.createElement('div');
  card.className = 'power-card';
  const info = powers[ability] || {name: ability, kid: '全桌都看得见'};
  card.innerHTML = '<b>' + info.name + '</b><small>' + info.kid + '</small>';
  layer.append(card);
  const target = document.querySelector('#flatSeats [data-seat="' + seat + '"]') || document.querySelector('#rack');
  const end = target?.getBoundingClientRect();
  if (end && !motionOff()) card.animate([
    {left: '50%', top: '40%', transform: 'translate(-50%,-50%) rotateY(80deg)', opacity: .2},
    {left: '50%', top: '40%', transform: 'translate(-50%,-50%)', opacity: 1, offset: .45},
    {left: (end.left + end.width / 2) + 'px', top: (end.top + end.height / 2) + 'px', transform: 'translate(-50%,-50%) scale(.5)', opacity: 1}
  ], {duration: 900, easing: 'ease-in-out', fill: 'forwards'});
  setTimeout(() => card.remove(), 2400);
}
function seatName() {
  const name = el('nick').value.trim() || '牌友';
  el('nick').value = name;
  localStorage.nick = name;
  return name;
}
el('tarotPass').onclick = () => act('pass');
let taleAfter = null;
function storyPage(chapter) {
  const folder = matchMedia('(max-width:700px)').matches ? 'mobile' : 'desktop';
  return '/story/' + folder + '/chapter_0' + chapter + '.html';
}
function openTale(after) {
  taleAfter = after;
  el('story').hidden = false;
  el('story').classList.add('open');
  el('storyFrame').src = storyPage(1);
  window.tableAudio?.narrate?.(true);
}
function closeTale() {
  if (el('story').hidden) return;
  el('storyFrame').src = 'about:blank';
  el('story').classList.remove('open');
  el('story').hidden = true;
  window.tableAudio?.narrate?.(false);
  const after = taleAfter;
  taleAfter = null;
  after?.();
}
window.addEventListener('message', event => {
  if (event.origin !== location.origin) return;
  if (event.data?.type === 'story-complete') closeTale();
});
window.addEventListener('resize', () => {
  if (el('story').hidden) return;
  const frame = el('storyFrame');
  const current = frame.contentWindow?.location?.pathname || '';
  const chapter = current.match(/chapter_0(\d)/)?.[1];
  if (!chapter) return;
  const next = storyPage(chapter);
  if (!current.endsWith(next)) frame.src = next;
});
let joining = false;
function setJoin(on) {
  joining = on;
  el('joinBox').hidden = !on;
  el('create').textContent = on ? '进入好友房' : '进入房间';
  el('joinOpen').textContent = on ? '取消加入' : '加入房间';
  if (on) el('code').focus();
}
el('joinOpen').onclick = () => setJoin(!joining);
function enter(op) {
  const name = seatName();
  const data = {name, wait: true};
  if (op !== 'join') {
    data.mode = 'isle';
    data.isle = 'plain';
  }
  if (op === 'join') {
    data.code = el('code').value.trim();
    if (!data.code) {
      setJoin(true);
      say('请填写六位房号');
      return;
    }
  }
  previewRole = '';
  reselecting = false;
  openTale(() => act(op, data));
}
el('create').onclick = () => enter(joining ? 'join' : 'create');
el('solo').onclick = () => enter('solo');
el('nick').addEventListener('keydown', event => {
  if (event.key === 'Enter') el('create').click();
});
el('code').addEventListener('keydown', event => {
  if (event.key === 'Enter') enter('join');
});
const isleName = {plain: '平凡岛', volcano: '火山岛', lie: '谎言岛', night: '暗夜岛', swap: '置换岛'};
el('rules').onclick = () => el('help').click();
el('help').onclick = () => {
  helpFocus = document.activeElement;
  el('helpNow').textContent = state ? (coachHint(state) || '摸一张，点一张，再打出。') : '填写称呼，点开始，或创建好友房。';
  fillBrief(el('helpScore'), state || {mode: 'isle', isle: 'plain', phase: 'lobby'});
  el('helpSheet').showModal();
};
el('hold').onclick = () => {
  if (state?.phase === 'lobby' && state.launchAt) act('hold');
};
el('ledger').onclick = () => {
  const box = el('ledgerBox');
  if (!box || el('ledger').hidden) return;
  box.hidden = !box.hidden;
  box.dataset.key = '';
  if (state) paintLedger(state);
};
el('helpClose').onclick = () => {
  el('helpSheet').close();
  helpFocus?.focus?.();
};
el('helpSheet').addEventListener('click', event => {
  if (event.target === el('helpSheet')) el('helpClose').click();
});
function openMask(tile) {
  if (!tile?.phantom || tile.mask) return;
  maskId = tile.id;
  el('maskReal').textContent = tile.real || '';
  el('maskFake').value = '';
  el('maskSheet').show();
  el('maskSheet').dataset.opened = String(performance.now());
  el('maskFake').focus();
}
el('maskOk').onclick = () => {
  const glyph = [...el('maskFake').value].slice(-1)[0] || '';
  if (!/^\p{Script=Han}$/u.test(glyph)) {
    say('假字要写一个汉字，确认以后不能改');
    return;
  }
  const id = maskId;
  el('maskSheet').close();
  act('mask', {id, glyph});
};
el('maskCancel').onclick = () => el('maskSheet').close();
el('maskSheet').addEventListener('click', event => {
  if (event.target !== el('maskSheet')) return;
  if (performance.now() - Number(el('maskSheet').dataset.opened || 0) < 450) return;
  el('maskSheet').close();
  table?.clearZoom?.();
});
el('emote').onclick = () => {
  if (el('maskSheet')?.open) el('maskSheet').close();
  el('voiceBox').hidden = true;
  el('emoteBox').hidden = !el('emoteBox').hidden;
  if (state && !el('emoteBox').hidden) renderEmotes(state);
};
el('voice').onclick = () => {
  if (el('maskSheet')?.open) el('maskSheet').close();
  el('emoteBox').hidden = true;
  el('voiceBox').hidden = !el('voiceBox').hidden;
  if (!el('voiceBox').hidden) renderVoice();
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
function showMenu() {
  generation++;
  delete localStorage.role;
  previewRole = '';
  reselecting = false;
  el('sideMore').open = false;
  el('emoteBox').hidden = true;
  el('voiceBox').hidden = true;
  el('poke').hidden = true;
  state = null;
  signature = '';
  order = [];
  selected = null;
  pendingDiscard = null;
  pendingDelete = null;
  el('stage').hidden = true;
  el('dock').hidden = true;
  el('app').classList.remove('playing', 'live', 'lobby');
  el('entry').hidden = false;
  window.tableAudio?.gate?.();
  if (el('soundToggle')) el('top').appendChild(el('soundToggle'));
  if (el('fxToggle')) el('top').appendChild(el('fxToggle'));
}
async function leaveTable() {
  const current = state;
  if (current?.code) {
    let next;
    try {
      next = await api({op: 'leave', code: current.code, stage: current.stage, match: current.match});
    } catch (error) {
      say(error.message);
      return;
    }
    if (next?.rejoin) {
      const code = next.code;
      showMenu();
      el('code').value = code;
      setJoin(true);
      history.replaceState(null, '', '?room=' + code);
      say('房间还在，可以再加入');
      return;
    }
    if (next && !next.left) {
      update(next);
      say('这一局先停在房间里');
      return;
    }
  }
  showMenu();
  history.replaceState(null, '', location.pathname);
}
el('home').onclick = () => leaveTable();
document.addEventListener('pointerdown', event => {
  pokeAudio();
  const menu = el('poke');
  if (!menu.hidden && !menu.contains(event.target)) menu.hidden = true;
  const ledger = el('ledgerBox');
  if (ledger && !ledger.hidden && !event.target.closest('#ledger, #ledgerBox')) {
    ledger.hidden = true;
    el('ledger').setAttribute('aria-pressed', 'false');
  }
  if (table?.zoomed?.() && !event.target.closest('#maskSheet, #felt')) table.clearZoom();
}, {passive: true});
document.addEventListener('keydown', event => {
  if (!el('story').hidden) {
    if (event.key === 'Escape') closeTale();
    return;
  }
  if (event.target.matches('input, textarea')) return;
  if (state?.phase === 'lobby' && state.host && !state.launchAt && event.key === 'Enter') {
    event.preventDefault();
    beginLaunch();
    return;
  }
  if (state?.phase === 'lobby' && state.host && state.launchAt && (event.key === 'b' || event.key === 'B')) {
    event.preventDefault();
    launchSent = false;
    act('hold');
    return;
  }
  if (event.key === 'Escape') {
    el('poke').hidden = true;
    el('emoteBox').hidden = true;
    el('voiceBox').hidden = true;
    table?.clearZoom?.();
    if (el('ledgerBox')) el('ledgerBox').hidden = true;
    if (el('helpSheet').open) el('helpClose').click();
    selected = null;
    pendingDiscard = null;
    aimSeat = null;
    pair = [];
    if (state) paint();
    return;
  }
  if (!state?.hand?.length) return;
  const index = Number(event.key);
  if (index >= 1 && index <= Math.min(8, order.length)) {
    selected = order[index - 1];
    pendingDiscard = null;
    paint();
  } else if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
    const at = Math.max(0, order.indexOf(selected));
    const next = event.key === 'ArrowRight' ? Math.min(order.length - 1, at + 1) : Math.max(0, at - 1);
    selected = order[next];
    paint();
  }
});
window.addEventListener('resize', () => { if (state) paint(); });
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
      if (codeFromLink) setJoin(true);
      el('app').classList.remove('playing');
      say(error.message);
    }
  } finally {
    polling = false;
  }
}
if (codeFromLink) poll(codeFromLink);
setInterval(() => { if (state && !document.hidden) poll(state.code); }, 500);
setInterval(() => { if (state?.launchAt) paintDeploy(); }, 100);
setInterval(clock, 500);
document.addEventListener('visibilitychange', () => { if (!document.hidden && state) poll(state.code); });
window.addEventListener('online', () => { if (state) poll(state.code); });
