import {randomInt, randomBytes} from 'node:crypto';

export const ROLES = [
  {id: 'afei', name: '阿绯', job: '主唱'},
  {id: 'qingxu', name: '青序', job: '领舞'},
  {id: 'chengye', name: '澄夜', job: '贝斯'},
  {id: 'yinlv', name: '银律', job: '鼓手'}
];
const roleIds = new Set(ROLES.map(role => role.id));
export const ISLANDS = {
  plain: {name: '平凡岛', score: '胡牌得 1 分。'},
  volcano: {name: '火山岛', score: '四人各完成一次行动后，每人烧掉一张、补一张。牌库不足四张就流局。胡牌得 1 分。'},
  lie: {name: '谎言岛', score: '先判句子。真牌胡得 3 分，质疑错的人各扣 1 分。幻影没人质疑，胡得 1 分。有人识破，申请者扣 2 分，猜中的人各得 1 分，翻开底字，本局继续。'},
  night: {name: '暗夜岛', score: '先判句子。再凭乱序昵称猜作者。至少两人猜中，作者扣 3 分，其余各得 1 分。否则作者得 3 分，其余各扣 1 分。本岛没有定向表情。'},
  swap: {name: '置换岛', score: '取字前抽一张能力：对调、重铸或盲换，也可以跳过。胡牌得 1 分。'}
};

export function normalizeMode(mode, isle) {
  if (mode === 'tour') return {mode: 'tour', isle: ''};
  if (mode === 'isle' && ISLANDS[isle]) return {mode: 'isle', isle};
  return {mode: 'classic', isle: ''};
}

export function roleOk(id) {
  return roleIds.has(id);
}

function shuffle(list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function makeRoute(mode, isle) {
  if (mode === 'tour') {
    const rest = shuffle(['volcano', 'lie', 'night', 'swap']);
    return ['plain', 'plain', ...rest.flatMap(id => [id, id])];
  }
  if (mode === 'isle') return [isle, isle, isle];
  return null;
}

export function roundsIn(room) {
  if (room.mode === 'tour') return 10;
  if (room.mode === 'isle') return 3;
  return 4;
}

export function islandAt(room) {
  if (!room.route?.length) return '';
  const index = Math.max(0, (room.round || 1) - 1);
  return room.route[Math.min(index, room.route.length - 1)] || '';
}

function need(ok, msg) {
  if (!ok) throw Error(msg);
}

export function seedRound(room, nextPhantom) {
  room.ashes = [];
  room.heat = 0;
  room.due = [];
  room.burn = null;
  room.ability = '';
  room.offer = null;
  room.covers = null;
  room.masks = {};
  room.phantom = null;
  room.reveal = null;
  room.verdict = null;
  room.events = [];
  room.notice = '';
  if (islandAt(room) !== 'lie') return null;
  if (nextPhantom?.length) {
    room.phantom = new Set(nextPhantom);
    return null;
  }
  const count = Math.max(1, Math.round(room.tiles.length * 0.05));
  room.phantom = new Set(shuffle(room.tiles.map((_, id) => id)).slice(0, count));
  const hand = room.hands?.[room.active] || [];
  if (hand.length && !hand.some(id => room.phantom.has(id))) {
    const fromWall = room.deck.findIndex(id => room.phantom.has(id));
    if (fromWall >= 0) {
      const incoming = room.deck[fromWall];
      room.deck[fromWall] = hand[0];
      hand[0] = incoming;
    } else room.phantom.add(hand[0]);
  }
  return null;
}

function markVerdict(room, mark, text) {
  const person = room.people?.[room.active] || {};
  room.verdict = {mark, name: person.name || '', text, stage: room.stage || 0, seat: room.active};
}

function noteMotion(room, motion) {
  room.motionSeq = (room.motionSeq || 0) + 1;
  room.motion = {id: room.motionSeq, ...motion};
}

export function beginTurn(room, phase, finish) {
  room.reveal = null;
  room.verdict = null;
  room.burn = null;
  if (islandAt(room) === 'volcano' && room.due?.includes(room.active)) {
    if (room.deck.length < 1) {
      room.due = [];
      finish(room, '流局');
      return;
    }
    const seat = room.active;
    const hand = room.hands[seat];
    const lost = hand.splice(randomInt(hand.length), 1)[0];
    const got = room.deck.pop();
    hand.push(got);
    room.ashes.push(lost);
    room.burn = [{seat, lost: room.tiles[lost], got: room.tiles[got]}];
    room.due = room.due.filter(n => n !== seat);
  }
  if (islandAt(room) === 'swap') {
    room.offer = shuffle(['trade', 'recast', 'blind']);
    room.ability = '';
    room.covers = null;
    phase(room, 'gift', 20);
    return;
  }
  phase(room, 'take', 15);
}

export function afterDiscard(room, phase, finish) {
  if (islandAt(room) !== 'volcano') return false;
  room.heat = (room.heat || 0) + 1;
  if (room.heat < 4) return false;
  room.heat = 0;
  room.due = [0, 1, 2, 3];
  return false;
}

function others(room) {
  return [0, 1, 2, 3].filter(seat => seat !== room.active);
}

export function divertSentence(room, phase) {
  const island = islandAt(room);
  if (island === 'night' && room.proposal && !room.proposal.opened) {
    room.proposal.opened = 'guess';
    room.proposal.votes = {};
    room.proposal.guesses = {};
    const seats = shuffle([0, 1, 2, 3]);
    room.proposal.tokens = seats.map(seat => ({
      token: randomBytes(3).toString('hex'),
      seat,
      name: room.people[seat].name
    }));
    phase(room, 'guess', 20);
    return true;
  }
  if (island === 'lie' && room.proposal && !room.proposal.opened) {
    room.proposal.opened = 'doubt';
    room.proposal.votes = {};
    phase(room, 'doubt', 20);
    return true;
  }
  return false;
}

export function voteDoubt(room, seat, yes, phase, finish) {
  const proposal = room.proposal;
  need(seat !== room.active && !(seat in proposal.votes), '已经表过态了');
  proposal.votes[seat] = yes === true;
  if (others(room).every(item => item in proposal.votes)) settleDoubt(room, phase, finish);
}

export function settleDoubt(room, phase, finish) {
  const proposal = room.proposal;
  const ids = proposal.ids || [];
  const sentence = proposal.sentence;
  const name = room.people[room.active].name;
  const fake = ids.some(id => room.phantom?.has(id));
  const challengers = others(room).filter(seat => proposal.votes[seat] === true);
  if (fake && challengers.length) {
    room.people[room.active].score -= 2;
    for (const seat of challengers) room.people[seat].score += 1;
    room.reveal = ids.filter(id => room.phantom?.has(id)).map(id => ({
      fake: room.masks?.[id] || room.tiles?.[id] || '',
      real: room.tiles?.[id] || ''
    }));
    for (const id of ids) {
      if (!room.phantom?.has(id)) continue;
      room.phantom.delete(id);
      delete room.masks[id];
    }
    room.notice = '幻影被识破，底字翻开，本局继续';
    room.proposal = null;
    room.result = '';
    phase(room, 'discard', 40, 30);
    markVerdict(room, 'cross', '幻影被识破');
    return 'discard';
  }
  if (fake) {
    room.people[room.active].score += 1;
    finish(room, `${name} 胡牌 · ${sentence}`);
    markVerdict(room, 'check', '幻影没有被质疑');
    return 'done';
  }
  room.people[room.active].score += 3;
  for (const seat of challengers) room.people[seat].score -= 1;
  finish(room, `${name} 真牌 · ${sentence}`);
  markVerdict(room, 'check', '真牌通过');
  return 'done';
}

export function voteGuess(room, seat, token, finish) {
  need(seat !== room.active, '申请人在等揭晓');
  const proposal = room.proposal;
  need(!(seat in proposal.guesses), '已经猜过了');
  const choice = proposal.tokens.find(item => item.token === token);
  need(choice, '没有这个候选人');
  proposal.guesses[seat] = choice.seat;
  if (others(room).every(item => item in proposal.guesses)) settleGuess(room, finish);
}

export function settleGuess(room, finish) {
  const proposal = room.proposal;
  const name = room.people[room.active].name;
  const sentence = proposal.sentence;
  const hits = others(room).filter(seat => proposal.guesses[seat] === room.active).length;
  if (hits >= 2) {
    room.people[room.active].score -= 3;
    for (const seat of others(room)) room.people[seat].score += 1;
    finish(room, `${name} 被识破 · ${sentence}`);
    markVerdict(room, 'cross', '被识破');
  } else {
    room.people[room.active].score += 3;
    for (const seat of others(room)) room.people[seat].score -= 1;
    finish(room, `${name} 匿名成立 · ${sentence}`);
    markVerdict(room, 'check', '没有被识破');
  }
}

function exchange(left, leftId, right, rightId) {
  const a = left.indexOf(leftId);
  const b = right.indexOf(rightId);
  need(a >= 0 && b >= 0, '这张牌已经不在手里');
  left[a] = rightId;
  right[b] = leftId;
}

export function play(room, seat, body, phase) {
  if (body.op === 'mask') {
    need(islandAt(room) === 'lie', '本阶段不能改写幻影牌');
    need(room.phantom?.has(body.id), '这张不是幻影牌');
    need(room.hands[seat].includes(body.id), '这张不在你手里');
    need(!room.masks[body.id], '这张已经写过伪装');
    const glyph = String(body.glyph || '');
    need([...glyph].length === 1 && /\p{Script=Han}/u.test(glyph), '伪装只能写一个字');
    room.masks[body.id] = glyph;
    room.notice = '伪装只有你知道底字';
    return true;
  }
  if (room.phase === 'gift' && body.op === 'pass') {
    need(false, '这三张必须抽一张');
  }
  if (room.phase === 'gift' && body.op === 'pick') {
    need(seat === room.active, '请等待自己的回合');
    const ability = room.offer?.[body.n];
    need(ability, '没有这张能力牌');
    room.ability = ability;
    if (ability === 'recast' && room.deck.length < 2) {
      room.notice = '牌库不够，不能重铸';
      room.ability = '';
      phase(room, 'take', 15);
      return true;
    }
    phase(room, 'aim', 20);
    return true;
  }
  if (room.phase === 'aim' && body.op === 'pass') {
    need(seat === room.active, '请等待自己的回合');
    room.ability = '';
    phase(room, 'take', 15);
    return true;
  }
  if (room.phase === 'aim' && body.op === 'swap') {
    need(seat === room.active && room.ability === 'trade', '现在不能对调');
    const target = body.to;
    need(Number.isInteger(target) && target >= 0 && target < 4 && target !== seat, '请选择一位对手');
    const mine = room.hands[seat];
    const theirs = room.hands[target];
    exchange(mine, mine[randomInt(mine.length)], theirs, theirs[randomInt(theirs.length)]);
    noteMotion(room, {kind: 'trade', from: seat, to: target});
    room.ability = '';
    room.notice = `已与 ${room.people[target].name} 对调一张`;
    phase(room, 'take', 15);
    return true;
  }
  if (room.phase === 'aim' && body.op === 'recast') {
    need(seat === room.active && room.ability === 'recast', '现在不能重铸');
    need(room.deck.length >= 2, '牌库不够，不能重铸');
    const ids = body.ids;
    need(Array.isArray(ids) && ids.length === 2 && new Set(ids).size === 2, '请选择两张牌');
    const hand = room.hands[seat];
    for (const id of ids) need(hand.includes(id), '请选择手里的两张');
    for (const id of ids) {
      hand.splice(hand.indexOf(id), 1);
      room.ashes.push(id);
    }
    const drawn = [room.deck.pop(), room.deck.pop()];
    hand.push(...drawn);
    noteMotion(room, {kind: 'recast', seat, out: ids});
    room.ability = '';
    room.notice = '两张已经重铸';
    phase(room, 'take', 15);
    return true;
  }
  if (room.phase === 'aim' && body.op === 'blind' && room.ability === 'blind') {
    need(seat === room.active, '请等待自己的回合');
    need(room.hands[seat].includes(body.id), '请选择手里的一张');
    room.covers = {[seat]: body.id};
    noteMotion(room, {kind: 'cover', seat});
    phase(room, 'cover', 20);
    return true;
  }
  if (room.phase === 'cover' && body.op === 'cover') {
    need(seat !== room.active, '请等对手盖牌');
    need(room.covers[seat] == null, '你已经盖过了');
    need(room.hands[seat].includes(body.id), '请选择手里的一张');
    room.covers[seat] = body.id;
    noteMotion(room, {kind: 'cover', seat});
    if (others(room).every(item => room.covers[item] != null)) settleBlind(room, phase);
    return true;
  }
  return false;
}

export function settleBlind(room, phase) {
  const seats = [room.active, ...others(room)];
  for (const seat of seats) {
    const hand = room.hands[seat];
    if (!hand.includes(room.covers?.[seat])) room.covers[seat] = hand[randomInt(hand.length)];
  }
  const choices = others(room);
  const partner = choices[randomInt(choices.length)];
  exchange(room.hands[room.active], room.covers[room.active], room.hands[partner], room.covers[partner]);
  noteMotion(room, {kind: 'blind', from: room.active, to: partner});
  room.covers = null;
  room.ability = '';
  room.notice = '盲换完成，另外两张已退还';
  phase(room, 'take', 15);
}

export function timeout(room, phase, finish) {
  if (room.phase === 'gift') {
    play(room, room.active, {op: 'pick', n: randomInt(room.offer.length)}, phase);
    return true;
  }
  if (room.phase === 'aim') {
    room.ability = '';
    phase(room, 'take', 15);
    return true;
  }
  if (room.phase === 'doubt') {
    settleDoubt(room, phase, finish);
    return true;
  }
  if (room.phase === 'guess') {
    settleGuess(room, finish);
    return true;
  }
  if (room.phase === 'cover') {
    settleBlind(room, phase);
    return true;
  }
  return false;
}

export function present(room, seat, view) {
  view.mode = room.mode || 'classic';
  view.match = room.match || 1;
  view.rounds = roundsIn(room);
  view.island = islandAt(room);
  view.islandName = ISLANDS[view.island]?.name || '';
  view.route = room.mode === 'tour' ? (room.route || []) : [];
  view.events = (room.events || []).filter(item => !item.self).slice(-8).map(({id, from, to, face}) => ({id, from, to, face}));
  view.marks = [];
  view.heat = islandAt(room) === 'volcano' ? (room.heat || 0) : null;
  view.beat = room.beat || '';
  view.ability = room.ability || '';
  view.notice = room.notice || '';
  view.ashes = (room.ashes || []).length;
  view.covered = !!(room.covers && room.covers[seat] != null);
  view.lids = room.covers ? Object.keys(room.covers).map(Number) : [];
  view.motion = room.motion || null;
  if (view.motion?.out && seat !== view.motion.seat) {
    view.motion = {...view.motion};
    delete view.motion.out;
  }
  view.burn = room.burn ? room.burn.map(item => ({
    seat: item.seat,
    lost: item.seat === seat ? item.lost : '',
    got: item.seat === seat ? item.got : ''
  })) : null;
  view.reveal = room.reveal || [];
  view.verdict = room.verdict || null;
  if (room.phase === 'guess' && room.proposal?.tokens) {
    view.choices = room.proposal.tokens.map(item => ({token: item.token, name: item.name}));
    view.author = seat === room.active;
  }
  if (room.phase === 'doubt') view.doubt = true;
  const hidden = view.island === 'night' && !['lobby', 'ended', 'finished'].includes(room.phase);
  if (!hidden) return view;
  view.night = true;
  view.beat = view.beat.includes('打出') ? '有人打出了一张' : view.beat ? '有人摸了一张' : '';
  view.people = view.people.map((person, index) => ({
    name: index === seat ? person.name : '匿名',
    ready: person.ready,
    score: null,
    bot: false,
    role: index === seat ? (person.role || '') : ''
  }));
  view.counts = (view.counts || []).map(() => null);
  view.active = seat === room.active ? seat : -1;
  view.events = [];
  view.burn = null;
  view.notice = room.phase === 'guess' ? '猜作者' : '';
  return view;
}

export function botStep(room, phase, finish) {
  if (room.phase === 'gift' && room.people[room.active]?.bot) {
    play(room, room.active, {op: 'pick', n: randomInt(room.offer.length)}, phase);
    return true;
  }
  if (room.phase === 'aim' && room.people[room.active]?.bot) {
    const seat = room.active;
    const hand = room.hands[seat];
    if (room.ability === 'trade') play(room, seat, {op: 'swap', to: (seat + 1) % 4}, phase);
    else if (room.ability === 'recast' && room.deck.length >= 2) play(room, seat, {op: 'recast', ids: hand.slice(0, 2)}, phase);
    else if (room.ability === 'blind') play(room, seat, {op: 'blind', id: hand[0]}, phase);
    else play(room, seat, {op: 'pass'}, phase);
    return true;
  }
  if (room.phase === 'cover') {
    const bot = others(room).find(seat => room.people[seat].bot && room.covers[seat] == null);
    if (bot == null) return false;
    const hand = room.hands[bot];
    play(room, bot, {op: 'cover', id: hand[randomInt(hand.length)]}, phase);
    return true;
  }
  if (room.phase === 'doubt') {
    const pending = others(room).filter(seat => room.people[seat].bot && !(seat in room.proposal.votes));
    if (!pending.length) return false;
    if (room.people[room.active].bot) {
      const human = others(room).find(seat => !room.people[seat].bot && seat in room.proposal.votes);
      if (human == null) return false;
      voteDoubt(room, pending[0], room.proposal.votes[human], phase, finish);
      return true;
    }
    voteDoubt(room, pending[0], false, phase, finish);
    return true;
  }
  if (room.phase === 'guess') {
    const pending = others(room).filter(seat => room.people[seat].bot && !(seat in room.proposal.guesses));
    if (!pending.length) return false;
    if (room.people[room.active].bot) {
      const human = others(room).find(seat => !room.people[seat].bot && seat in room.proposal.guesses);
      if (human == null) return false;
    }
    const token = room.proposal.tokens[randomInt(room.proposal.tokens.length)].token;
    voteGuess(room, pending[0], token, finish);
    return true;
  }
  return false;
}
