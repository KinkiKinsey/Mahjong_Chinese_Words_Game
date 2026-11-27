import {createTable} from './table.js';

const el = id => document.getElementById(id);
let state = null, order = [], selected = null, pendingDiscard = null, busy = false, signature = '', table = null;
const codeFromLink = new URLSearchParams(location.search).get('room');
el('code').value = codeFromLink || '';
el('nick').value = localStorage.nick || '';
if (codeFromLink) {
  el('entry').hidden = true;
  el('booting').hidden = false;
}

function button(label, fn, disabled = false) {
  const node = document.createElement('button');
  node.type = 'button';
  node.textContent = label;
  node.disabled = disabled;
  node.onclick = fn;
  return node;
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
}

function update(next) {
  if (state && state.stage !== next.stage) el('note').value = '';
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
    el('msg').textContent = '';
  } catch (error) {
    el('msg').textContent = error.message;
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
          el('msg').textContent = state?.phase === 'take' ? '请等待自己的回合' : '现在还不能摸牌';
          return;
        }
        act('draw');
      },
      onClaim() {
        if (!state || state.phase !== 'take' || state.seat !== state.active) {
          el('msg').textContent = '还没轮到你拿牌';
          return;
        }
        if (!state.river.length) {
          el('msg').textContent = '没有可拿的弃字';
          return;
        }
        act('claim');
      },
      onSelect(id) {
        if (!state?.hand.some(tile => tile.id === id)) return;
        selected = selected === id ? null : id;
        pendingDiscard = null;
        paint();
      },
      onDiscard(id) {
        if (!state || state.seat !== state.active || !['compose', 'discard'].includes(state.phase)) {
          el('msg').textContent = '现在不能打出';
          paint();
          return;
        }
        if (id === state.blocked) {
          el('msg').textContent = '刚拿到的字不能原样打回去';
          paint();
          return;
        }
        selected = id;
        pendingDiscard = id;
        paint();
      },
      onArrange(ids) {
        if (!state || state.phase !== 'compose' || state.seat !== state.active) {
          paint();
          return;
        }
        order = ids.slice();
        paint();
      }
    });
  } catch {
    el('msg').textContent = '这台设备暂时显示不了立体牌桌';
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
  const hints = {
    lobby: s.people.some(p => p.bot) ? '机器人已经入座。你点准备就发牌。' : '四人到齐，各自点准备。最后一位准备后发牌。',
    take: mine ? '点牌墙摸一张，或点桌心刚打出的字。' : (s.people[s.active]?.bot ? `${who}会自己取字。` : `请等${who}取字。`),
    compose: mine ? '沿自己的牌架拖动排句。不要的牌滑到桌心，再确认打出。' : `${who}正在把八个字排成句子。`,
    discard: mine ? '这句没通过。滑出一张到桌心，再确认打出。' : `${who}需要弃掉一张牌。`,
    vote: mine
      ? (s.people.some(p => p.bot) ? '句子已亮到桌心。机器人会认可这句。' : '句子已亮到桌心。另外三人里，两人认可即胡牌。')
      : (s.people[s.active]?.bot ? '这是机器人排的一句。你点认可或不认可，机器人跟着你。' : '看清整句再投票。提交后不能改。'),
    ended: '看完这一句和分数，准备下一局。',
    finished: '四局已完。分数高的人获胜，相同则并列。'
  };
  el('status').textContent = titles[s.phase] || '';
  el('hint').textContent = hints[s.phase] || '';
  const board = el('board');
  board.replaceChildren();
  for (let i = 0; i < 4; i++) {
    const person = s.people[i];
    const cell = document.createElement('div');
    const live = ['take', 'compose', 'discard', 'vote'].includes(s.phase) && i === s.active;
    cell.className = `${live ? 'active' : ''} ${i === s.seat ? 'me' : ''}`.trim();
    if (!person) cell.textContent = '空位';
    else {
      const name = document.createElement('b');
      name.textContent = person.name + (i === s.seat ? '（我）' : '');
      const meta = document.createElement('small');
      const bits = [person.score + '胜'];
      if (['lobby', 'ended'].includes(s.phase)) bits.push(person.ready ? '已准备' : '未准备');
      meta.textContent = bits.join(' · ');
      cell.append(name, meta);
    }
    board.append(cell);
  }
  const actions = el('actions');
  actions.replaceChildren();
  if (['lobby', 'ended'].includes(s.phase)) {
    const label = me.ready ? '取消准备' : s.phase === 'ended' ? '准备下一局' : '准备';
    actions.append(button(label, () => act('ready', {ready: !me.ready})));
  }
  if (s.phase === 'lobby' && s.people.length < 4) actions.append(button('补上机器人', () => act('bots')));
  if (s.phase === 'take' && mine) {
    actions.append(button('摸一张', () => act('draw')));
    if (s.river.length) actions.append(button('拿「' + s.river.at(-1) + '」', () => act('claim')));
  }
  if (s.phase === 'vote') {
    if (!mine && !s.voted) {
      actions.append(button('认可', () => act('vote', {yes: true})));
      actions.append(button('不认可', () => act('vote', {yes: false})));
    } else actions.append(button(mine ? '等待朋友评审' : '已投票', () => {}, true));
  }
  const canDrop = mine && ['compose', 'discard'].includes(s.phase);
  if (canDrop && pendingDiscard != null) {
    const glyph = s.hand.find(tile => tile.id === pendingDiscard)?.g || '';
    actions.append(button('确认打出「' + glyph + '」', () => act('discard', {tile: pendingDiscard})));
    actions.append(button('取消', () => { pendingDiscard = null; paint(); }));
  } else if (canDrop && selected != null) {
    const glyph = s.hand.find(tile => tile.id === selected)?.g || '';
    const blocked = selected === s.blocked;
    actions.append(button(blocked ? '这张刚拿的不能打出' : '确认打出「' + glyph + '」', () => {
      if (blocked) {
        el('msg').textContent = '刚拿到的字不能原样打回去';
        return;
      }
      act('discard', {tile: selected});
    }, blocked));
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
  table?.sync(s, {order, selected, pending: pendingDiscard});
  requestAnimationFrame(() => table?.resize());
  clock();
}

function clock() {
  if (!state) {
    el('clock').textContent = '';
    return;
  }
  const round = state.round ? `第 ${state.round} / 4 局` : '尚未开局';
  const wall = state.phase === 'lobby' ? '' : ` · 牌墙 ${state.remaining} 张`;
  const left = state.until ? ` · ${Math.max(0, Math.ceil((state.until - Date.now()) / 1000))} 秒` : '';
  el('clock').textContent = round + wall + left;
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
    el('msg').textContent = '请先把八张牌排成一句';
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
for (const op of ['create', 'join', 'solo']) {
  el(op).onclick = () => {
    localStorage.nick = el('nick').value;
    const data = {name: el('nick').value};
    if (op !== 'solo') data.code = el('code').value.trim();
    act(op, data);
  };
}
el('nick').addEventListener('keydown', event => {
  if (event.key === 'Enter') el('create').click();
});
el('code').addEventListener('keydown', event => {
  if (event.key === 'Enter') el('join').click();
});
el('invite').onclick = async () => {
  const link = location.href;
  try {
    await navigator.clipboard.writeText(link);
    el('msg').textContent = '邀请链接已复制';
  } catch {
    el('msg').textContent = '请手动复制邀请链接：' + link;
  }
};
el('home').onclick = () => location.assign('/');
document.addEventListener('pointerdown', () => table?.unlock(), {passive: true});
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
    if (state) el('msg').textContent = '同步失败：' + error.message;
    else {
      el('booting').hidden = true;
      el('entry').hidden = false;
      el('msg').textContent = error.message;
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
