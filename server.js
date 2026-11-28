import http from 'node:http';
import {pathToFileURL} from 'node:url';
import {randomInt,randomBytes} from 'node:crypto';
import {readFileSync, writeFileSync, createReadStream, statSync} from 'node:fs';
import {normalizeMode, makeRoute, roundsIn, roleOk, ROLES, seedRound, beginTurn, afterDiscard, divertSentence, play as playIsland, voteDoubt, voteGuess, timeout as islandTimeout, present, botStep, islandAt} from './islands.js';

const fileTypes={
 'index.html':'text/html; charset=utf-8',
 'ui.js':'text/javascript; charset=utf-8',
 'table.js':'text/javascript; charset=utf-8',
 'table-audio.js':'text/javascript; charset=utf-8',
 'skin.js':'text/javascript; charset=utf-8',
 'style.css':'text/css; charset=utf-8',
 'three.module.js':'text/javascript; charset=utf-8',
 'cast/artists.jpg':'image/jpeg',
 'cast/afei.jpg':'image/jpeg',
 'cast/qingxu.jpg':'image/jpeg',
 'cast/chengye.jpg':'image/jpeg',
 'cast/yinlv.jpg':'image/jpeg',
 'cast/afei-head.jpg':'image/jpeg',
 'cast/qingxu-head.jpg':'image/jpeg',
 'cast/chengye-head.jpg':'image/jpeg',
 'cast/yinlv-head.jpg':'image/jpeg',
 'cast/login.png':'image/png',
 'cast/login-desk.png':'image/png',
 'cast/login-phone.png':'image/png'
};
for (let chapter = 1; chapter <= 6; chapter++) {
  const name = '0' + chapter;
  fileTypes['story/' + name + '.png'] = 'image/png';
  fileTypes['story/desktop/chapter_' + name + '.html'] = 'text/html; charset=utf-8';
  fileTypes['story/mobile/chapter_' + name + '.html'] = 'text/html; charset=utf-8';
}
for(const clip of ['harbor','claim','deal','discard','draw','join','lantern','propose','ready','reject','showdown','sort','teahouse','win'])fileTypes['audio/'+clip+'.wav']='audio/wav';
for(const island of ['plain','volcano','lie','night','swap','stage'])fileTypes['scenes/'+island+'.jpg']='image/jpeg';
fileTypes['showroom.html']='text/html; charset=utf-8';
fileTypes['island-stage.js']='text/javascript; charset=utf-8';
fileTypes['scene.js']='text/javascript; charset=utf-8';
fileTypes['scene.css']='text/css; charset=utf-8';
const pages=Object.fromEntries(Object.keys(fileTypes).map(name=>[name,readFileSync(new URL(name,import.meta.url))]));
const routes={'/':'index.html','/index.html':'index.html','/ui.js':'ui.js','/table.js':'table.js','/table-audio.js':'table-audio.js','/skin.js':'skin.js','/style.css':'style.css','/three.module.js':'three.module.js','/cast/artists.jpg':'cast/artists.jpg'};
for(const name of Object.keys(fileTypes))if(!Object.values(routes).includes(name))routes['/'+name]=name;
const rooms=new Map();
const base=[...'我的猫今天不上班你的狗明天要上班他的鱼今天想回家她的鸟明天要搬家我的猫半夜去买菜你的狗每天都做饭他的鱼半夜想唱歌她的鸟今天去看海'];
const extra=JSON.parse(readFileSync(new URL('./glyphs-extra.json',import.meta.url),'utf8'));
if(!Array.isArray(extra)||extra.some(g=>typeof g!=='string'||[...g].length!==1))throw Error('词表有误');
const builtin=new Set([...base,...extra]);
const added=new Set();
const gone=new Set();
const MIN_DECK=64;
let lexiconFile=new URL('./lexicon.json',import.meta.url);
function saveLexicon(){writeFileSync(lexiconFile,JSON.stringify({added:[...added],gone:[...gone]}))}
function loadLexicon(){
  added.clear();gone.clear();
  try{
    const data=JSON.parse(readFileSync(lexiconFile,'utf8'));
    const more=Array.isArray(data)?data:Array.isArray(data.added)?data.added:[];
    const banned=Array.isArray(data)||!Array.isArray(data.gone)?[]:data.gone;
    for(const g of more)if(typeof g==='string'&&[...g].length===1&&/\p{L}/u.test(g)&&!builtin.has(g))added.add(g);
    for(const g of banned)if(typeof g==='string'&&[...g].length===1&&/\p{L}/u.test(g))gone.add(g);
  }catch{/* 还没有追加词库 */}
}
loadLexicon();
export function useLexiconFile(file){lexiconFile=file;loadLexicon()}
let nextDeck=null;
let nextPhantom=null;
let nextWall=null;
export function useDeal(ids){nextDeck=ids.slice()}
export function usePhantoms(ids){nextPhantom=ids.slice()}
export function useWall(n){nextWall=n}
function tally(skip){
  const seen=new Map();
  const list=[];
  for(const g of [...base,...base,...extra,...extra,...added,...added]){
    if(skip.has(g))continue;
    const n=seen.get(g)||0;
    if(n>=4)continue;
    seen.set(g,n+1);list.push(g);
  }
  return list;
}
export function currentGlyphs(){return tally(gone)}
function keepWords(glyphs){
  let n=0;
  for(const g of glyphs){
    if(typeof g!=='string'||!gone.has(g))continue;
    gone.delete(g);
    if(!builtin.has(g))added.add(g);
    n++;
  }
  if(n)saveLexicon();
  return n;
}
export function dropWords(glyphs){
  const unique=[];
  for(const g of glyphs){
    if(typeof g!=='string'||[...g].length!==1||!/\p{L}/u.test(g)||gone.has(g)||unique.includes(g))continue;
    unique.push(g);
  }
  if(!unique.length)throw Error('请选择手里的字');
  const trial=new Set(gone);
  for(const g of unique)trial.add(g);
  if(tally(trial).length<MIN_DECK)throw Error('再删就没牌可摸了');
  for(const g of unique){gone.add(g);added.delete(g)}
  saveLexicon();
  return unique;
}
export function addWords(text){
  let fresh=0;
  for(const g of [...String(text)]){
    if(!/\p{L}/u.test(g))continue;
    if(gone.has(g)){
      gone.delete(g);
      if(!builtin.has(g))added.add(g);
      fresh++;
      if(fresh>=40)break;
      continue;
    }
    if(builtin.has(g)||added.has(g))continue;
    if(added.size>=2000)break;
    added.add(g);fresh++;
    if(fresh>=40)break;
  }
  saveLexicon();
  return fresh;
}
function need(ok,msg='操作已过期，请重试'){if(!ok)throw Error(msg)}
function phase(r,value,seconds=0,bonus=0){r.phase=value;r.stage++;r.limit=seconds;r.bonus=bonus;r.until=seconds?Date.now()+seconds*1000:0}
function rejectProposal(r){
  if(r.proposal?.meld){r.skipMeld=r.proposal.tile;r.proposal=null;phase(r,'take',15);return}
  phase(r,'discard',40,30)
}
function finish(r,text){
  r.result=text;
  phase(r,r.round>=roundsIn(r)?'finished':'ended');
}
function acceptProposal(r){
  if(r.proposal?.meld){
    const id=r.river.at(-1);
    if(id!==r.proposal.tile){r.proposal=null;phase(r,'take',15);return}
    r.river.pop();r.hands[r.active].push(id);r.claim=true;r.got=id;keepWords([r.tiles[id]]);
    if(r.phantom?.has(id)){r.phantom.delete(id);delete r.masks[id]}
  }else if(divertSentence(r,phase)) return;
  end(r,r.active)
}
function start(r){
  const tiles=currentGlyphs();r.tiles=tiles;
  const rigged=nextDeck&&nextDeck.length===tiles.length?nextDeck:null;
  nextDeck=null;
  const deck=rigged||tiles.map((_,i)=>i);
  if(!rigged)for(let i=deck.length-1;i>0;i--){const j=randomInt(i+1);[deck[i],deck[j]]=[deck[j],deck[i]]}
  Object.assign(r,{round:r.round+1,active:r.round%4,deck,claim:false,river:[],count:0,proposal:null,result:'',skipMeld:null,hands:r.people.map(()=>deck.splice(-7))});
  r.people.forEach(p=>{p.ready=false;if(p.role)p.roleLock=true});
  const planted=nextPhantom;nextPhantom=null;
  r.emote=null;
  seedRound(r,planted);
  if(nextWall!=null){while(r.deck.length>nextWall)r.ashes.push(r.deck.shift());nextWall=null}
  beginTurn(r,phase,finish)
}
function end(r,winner){
  if(winner===null)return finish(r,'流局');
  r.people[winner].score++;
  const tag=r.proposal?.meld==='gang'?'杠':r.proposal?.meld==='peng'?'碰':'胡牌';
  finish(r,r.people[winner].name+' '+tag+' · '+r.proposal.sentence)
}
function rematch(r){
  r.match=(r.match||1)+1;
  r.round=0;
  r.result='';
  r.people.forEach(p=>{p.score=0});
  if(r.mode==='tour')r.route=makeRoute('tour');
}
function take(r,claim){
  need(!claim||r.river.length,'没有可拿的弃字');
  if(!claim&&!r.deck.length)return end(r,null);
  if(claim){
    const id=r.river.at(-1);
    keepWords([r.tiles[id]]);
    if(r.phantom?.has(id)){r.phantom.delete(id);delete r.masks[id]}
  }
  r.skipMeld=null;r.got=claim?r.river.pop():r.deck.pop();r.claim=claim;r.hands[r.active].push(r.got);phase(r,'compose',45);
  if(r.people[r.active]?.bot)r.beat=r.people[r.active].name+(claim?'拿了一张':'摸了一张')
}
function callMeld(r,kind){
  need(r.river.length,'没有可碰的字');
  const id=r.river.at(-1),g=r.tiles[id];
  need(r.skipMeld!==id,'这张已经问过，请摸一张或拿来组句');
  const owned=r.hands[r.active].filter(x=>r.tiles[x]===g);
  const needCount=kind==='gang'?3:2;
  need(owned.length===needCount,kind==='gang'?'手里要有三张一样的，才能杠上家':'手里要有两张一样的，才能碰上家');
  r.proposal={sentence:g.repeat(needCount+1),note:(kind==='gang'?'杠':'碰')+'：上家打出的「'+g+'」',votes:{},meld:kind,tile:id};
  phase(r,'vote',20)
}
function discard(r,id){
  const hand=r.hands[r.active];need(hand.includes(id),'请选择其他可打出的牌');
  need(!(r.phantom?.has(id)&&!r.masks?.[id]),'先给这张幻影牌写一个伪装字');
  hand.splice(hand.indexOf(id),1);r.river.push(id);r.proposal=null;
  const face=r.phantom?.has(id)&&r.masks?.[id]?r.masks[id]:r.tiles[id];
  if(r.people[r.active]?.bot)r.beat=r.people[r.active].name+'打出「'+face+'」';
  if(++r.count>=32||!r.deck.length)return end(r,null);
  if(afterDiscard(r,phase,finish))return;
  r.active=(r.active+1)%4;beginTurn(r,phase,finish)
}
function tick(r){
  if(!r.until||Date.now()<r.until)return;
  if(islandTimeout(r,phase,finish))return;
  if(r.phase==='take')take(r,false);
  else if(r.phase==='vote')rejectProposal(r);
  else {
    const hand=r.hands[r.active];
    const id=hand.includes(r.got)?r.got:hand[0];
    if(r.phantom?.has(id)&&!r.masks?.[id])r.masks[id]='伪';
    discard(r,id)
  }
}
function addBots(r){
  const used=new Set(r.people.map(p=>p.role).filter(Boolean));
  const free=ROLES.filter(role=>!used.has(role.id));
  let n=0;
  while(r.people.length<4){
    const role=free[n]||ROLES[n%ROLES.length];
    r.people.push({name:role.name,token:'bot:'+randomBytes(8).toString('hex'),bot:true,ready:false,score:0,role:role.id,roleLock:!!r.wait});
    n++
  }
}
function botDiscard(r){
  const hand=r.hands[r.active];
  for(const id of hand)if(r.phantom?.has(id)&&!r.masks?.[id])r.masks[id]='伪';
  discard(r,hand.includes(r.got)?r.got:hand[0])
}
function sentenceOf(r,ids){
  need(ids.every(id=>!r.phantom?.has(id)||r.masks[id]),'先给幻影牌写一个伪装字');
  return ids.map(id=>r.masks?.[id]||r.tiles[id]).join('')
}
function closeVote(r){
  const votes=Object.values(r.proposal.votes);
  if(votes.filter(Boolean).length>=2)acceptProposal(r);
  else if(votes.filter(v=>!v).length>=2)rejectProposal(r)
}
function stepBots(r){
  const auto=p=>p?.bot||p?.away;
  if(r.phase==='vote'){
    const pending=[];
    r.people.forEach((p,i)=>{if(auto(p)&&i!==r.active&&!(i in r.proposal.votes))pending.push(i)});
    if(!pending.length)return false;
    if(!auto(r.people[r.active])){
      for(const i of pending){r.proposal.votes[i]=true;if(Object.values(r.proposal.votes).filter(Boolean).length>=2)break}
      closeVote(r);return true
    }
    let human;
    r.people.forEach((p,i)=>{if(!p.bot&&!p.away&&i!==r.active&&i in r.proposal.votes)human=r.proposal.votes[i]});
    if(human===undefined)return false;
    r.proposal.votes[pending[0]]=human;closeVote(r);return true
  }
  if(botStep(r,phase,finish))return true;
  if(!auto(r.people[r.active]))return false;
  if(r.phase==='take'){take(r,false);return true}
  if(r.phase==='compose'||r.phase==='discard'){botDiscard(r);return true}
  return false
}
let botPace=900;
export function useBotPace(ms){botPace=ms}
function runBots(r){
  if(!r?.people?.some(p=>p.bot||p.away))return;
  const steps=botPace>0?1:24;
  for(let n=0;n<steps;n++){
    if(botPace>0&&r.botAt&&Date.now()-r.botAt<botPace)return;
    if(['lobby','ended'].includes(r.phase)){
      for(const p of r.people)if(p.bot)p.ready=true;
      const open=r.people.length===4&&r.people.every(p=>p.ready);
      if(open&&!(r.wait&&r.phase==='lobby')){start(r);continue}
      return
    }
    if(r.phase==='finished'){for(const p of r.people)if(p.bot)p.ready=true;return}
    const actor=r.people[r.active];
    const stepping=actor?.bot||actor?.away;
    if(['take','compose','discard','gift','aim'].includes(r.phase)&&!stepping)return;
    if(r.phase==='vote'&&r.people.some((p,i)=>!p.bot&&!p.away&&i!==r.active&&!(i in r.proposal.votes)))return;
    if(r.phase==='cover'&&r.people.some((p,i)=>!p.bot&&!p.away&&i!==r.active&&r.covers?.[i]==null))return;
    if(r.phase==='guess'||r.phase==='doubt'){stepBots(r);r.botAt=Date.now();return}
    if(!stepBots(r))return;
    r.botAt=Date.now()
  }
}
const faces=new Set(['haha','jiuzhe','bufu','jile','shenle','wuyu','haopai','mogui','guile','kanwo','chouxiang','aile','chaofeng','guzhang','tanqi','wenhao','huole','chonga','xiaci','wenle','shit','shit2','shit3','chou','la','pen','liekai','goutou','chigua']);
const lines=new Map([['hule','我胡了'],['xixi','嘻嘻'],['kuai','快一点'],['ganma','你干什么'],['simiao','寺妙飞天冰绷绑'],['kinki','这把输了kinki请吃饭'],['hua','还是我家花最聪明']]);
function move(r,i,b){
  if(b.op==='words'){
    need(typeof b.text==='string'&&b.text.trim(),'请写入要加的字');
    addWords(b.text);
    return
  }
  if(b.op==='drop'||b.op==='keep'){
    need(r.hands,'开局后才能删字');
    need(Array.isArray(b.glyphs)&&b.glyphs.length&&b.glyphs.length<=8,'请选择手里的字');
    const held=new Set(r.hands[i].map(id=>r.tiles[id]));
    const glyphs=b.glyphs.filter(g=>held.has(g));
    need(glyphs.length,'请选择手里的字');
    if(b.op==='keep')need(keepWords(glyphs),'这张还留在牌里');
    else dropWords(glyphs);
    return
  }
  if(b.op==='emote'){
    const to=b.to;
    need(Number.isInteger(to)&&to>=0&&to<r.people.length&&to!==i&&r.people[to],'请选择一位对手');
    need(faces.has(b.face),'没有这个表情');
    need(!r.people[i].emoteAt||Date.now()-r.people[i].emoteAt>=1200,'表情发得太快了');
    r.people[i].emoteAt=Date.now();
    const ev={id:(r.eventSeq=(r.eventSeq||0)+1),from:i,to,face:b.face,at:r.people[i].emoteAt};
    r.events=r.events||[];r.events.push(ev);if(r.events.length>24)r.events.shift();
    r.emote=ev;
    return
  }
  if(b.op==='line'){
    need(lines.has(b.line),'没有这句');
    need(!r.people[i].lineAt||Date.now()-r.people[i].lineAt>=280,'说得太快了');
    r.people[i].lineAt=Date.now();
    const said={id:(r.eventSeq=(r.eventSeq||0)+1),from:i,line:b.line,text:lines.get(b.line),at:r.people[i].lineAt};
    r.lines=r.lines||[];r.lines.push(said);if(r.lines.length>32)r.lines.shift();
    return
  }
  if(b.op==='role'){
    need(['lobby','ended','finished'].includes(r.phase),'开局后不能换人');
    need(!r.people[i].roleLock,'这一趟已经选定角色');
    need(!r.people[i].ready,'先取消准备，再换人');
    need(roleOk(b.role),'没有这个角色');
    r.people[i].role=b.role;
    return
  }
  if(b.op==='mode'){
    need(i===0,'只有房主可以换模式');
    need(r.phase==='lobby','已经开局');
    const picked=normalizeMode(b.mode,b.isle);
    r.mode=picked.mode;r.isle=picked.isle;r.route=makeRoute(picked.mode,picked.isle);
    r.launchAt=0;
    r.people.forEach((p,n)=>{if(!p.bot&&n!==0)p.ready=false});
    return
  }
  if(b.op==='launch'){
    need(i===0,'只有房主可以开始');
    need(r.phase==='lobby','已经开局');
    need(r.people.length===4&&r.people.every(p=>p.bot||(p.role&&p.ready)),'等人选角并准备');
    r.launchAt=Date.now()+3000;
    r.held=false;
    return
  }
  if(b.op==='hold'){
    need(r.phase==='lobby','已经开局');
    r.launchAt=0;
    r.held=true;
    return
  }
  if(b.op==='start'){
    need(i===0,'只有房主可以开始');
    need(r.phase==='lobby','已经开局');
    need(r.people.length===4&&r.people.every(p=>p.bot||(p.role&&p.ready)),'等人选角并准备');
    if(r.held){r.held=false;r.launchAt=0;return}
    r.launchAt=0;
    start(r);
    return
  }
  if(b.op==='guess'){need(r.phase==='guess');voteGuess(r,i,b.token,finish);return}
  if(r.phase==='doubt'&&b.op==='vote'){voteDoubt(r,i,b.yes,phase,finish);if(r.phase==='discard')return;return}
  if(playIsland(r,i,b,phase))return;
  if(b.op==='bots'){
    need(r.phase==='lobby','已经开局');addBots(r);
    for(const p of r.people)if(p.bot)p.ready=true;
    if(!r.wait&&r.people.length===4&&r.people.every(p=>p.ready))start(r);
    return
  }
  if(b.op==='ready'){
    need(['lobby','ended','finished'].includes(r.phase));r.people[i].ready=b.ready===true;
    if(r.wait&&r.phase==='lobby')return;
    if(r.people.length===4&&r.people.every(p=>p.ready)){if(r.phase==='finished')rematch(r);start(r)}
    return
  }
  if(r.phase==='vote'&&b.op==='vote'){
    const p=r.proposal;need(i!==r.active&&!(i in p.votes)&&typeof b.yes==='boolean');
    p.votes[i]=b.yes;const votes=Object.values(p.votes);
    if(votes.filter(Boolean).length>=2)acceptProposal(r);
    else if(votes.filter(v=>!v).length>=2)rejectProposal(r);
    return
  }
  need(i===r.active,'请等待自己的回合');
  if(r.phase==='take'&&['draw','claim','peng','gang'].includes(b.op))return b.op==='peng'||b.op==='gang'?callMeld(r,b.op):take(r,b.op==='claim');
  if(['compose','discard'].includes(r.phase)&&b.op==='discard'){
    if(b.drop){
      const hand=r.hands[r.active];
      const g=r.tiles?.[b.tile];
      if(hand.includes(b.tile)&&g&&!gone.has(g))dropWords([g]);
    }
    return discard(r,b.tile);
  }
  need(r.phase==='compose'&&b.op==='propose');
  need(Array.isArray(b.ids)&&b.ids.length===8&&new Set(b.ids).size===8&&b.ids.every(x=>r.hands[i].includes(x)),'请排好全部八张牌');
  r.proposal={sentence:sentenceOf(r,b.ids),note:String(b.note||'').slice(0,40),votes:{},ids:b.ids.slice()};phase(r,'vote',20)
}
function clockSeats(r){
  if(['take','compose','discard','gift','aim'].includes(r.phase))return [r.active];
  if(r.phase==='cover')return [0,1,2,3].filter(n=>n!==r.active&&r.covers?.[n]==null);
  if(r.phase==='guess'&&r.proposal)return r.people.map((_,n)=>n).filter(n=>n!==r.active&&!(n in r.proposal.guesses));
  if(['vote','doubt'].includes(r.phase)&&r.proposal)return r.people.map((_,n)=>n).filter(n=>n!==r.active&&!(n in r.proposal.votes));
  return []
}
function shownRiver(r,id){
  const mask=r.masks?.[id];
  if(r.phantom?.has(id)&&mask)return mask;
  return r.tiles?.[id]
}
function view(r,i){
 const p=r.proposal;
 const glyph=id=>r.tiles?.[id];
 const base={code:r.code,seat:i,phase:r.phase,stage:r.stage,round:r.round,active:r.active,until:r.until,limit:r.limit||0,
 bonus:r.phase==='discard'?r.bonus||0:0,waiting:clockSeats(r),lexicon:added.size,gone:[...gone],
 mode:r.mode||'classic',isle:r.isle||'',host:i===0,launchAt:r.launchAt||0,
 people:r.people.map(({name,ready,score,bot,role,roleLock,away})=>({name:away?'暂离':name,ready,score,bot:!!bot,role:away?'':(role||''),locked:!!roleLock,away:!!away})),
 hand:(r.hands?.[i]||[]).map(id=>{
   const real=glyph(id),phantom=!!r.phantom?.has(id),mask=r.masks?.[id]||'';
   return phantom?{id,g:mask||'',phantom:true,mask,real}:{id,g:real}
 }),
 counts:(r.hands||[]).map(h=>h.length),
 river:r.river?.map(id=>shownRiver(r,id))||[],remaining:r.deck?.length??0,blocked:null,
 sentence:p?.sentence,note:p?.note,meld:p?.meld||'',voted:p?i in (p.guesses||p.votes):false,result:r.result,
 meldOff:r.phase==='take'&&r.skipMeld!=null&&r.skipMeld===r.river.at(-1),
 emote:r.emote&&Date.now()-r.emote.at<8000?{id:r.emote.id,from:r.emote.from,to:r.emote.to,face:r.emote.face,at:r.emote.at}:null,
 lines:(r.lines||[]).filter(item=>Date.now()-item.at<6500).map(({id,from,line,text})=>({id,from,line,text})),
 tally:p&&!['vote','doubt','guess'].includes(r.phase)?Object.values(p.votes||{}).filter(Boolean).length+' 票认可 / '+Object.values(p.votes||{}).length+' 票已投':''
 };
 return present(r,i,base)
}
const musicFiles={
 '/audio/login.m4a':'audio/login.m4a','/audio/lobby.m4a':'audio/lobby.m4a','/audio/plain.m4a':'audio/plain.m4a',
 '/audio/volcano.m4a':'audio/volcano.m4a','/audio/lie.m4a':'audio/lie.m4a','/audio/night.m4a':'audio/night.m4a','/audio/swap.m4a':'audio/swap.m4a',
 '/audio/lines/hule.m4a':'audio/lines/hule.m4a','/audio/lines/xixi.m4a':'audio/lines/xixi.m4a','/audio/lines/kuai.m4a':'audio/lines/kuai.m4a',
 '/audio/lines/ganma.m4a':'audio/lines/ganma.m4a','/audio/lines/simiao.m4a':'audio/lines/simiao.m4a','/audio/lines/kinki.m4a':'audio/lines/kinki.m4a','/audio/lines/hua.m4a':'audio/lines/hua.m4a'
};
function streamFile(req,res,name,type='audio/mp4'){
 const file=new URL(name,import.meta.url);
 const size=statSync(file).size;
 const range=req.headers.range;
 if(range){
  const match=/bytes=(\d+)-(\d*)/.exec(range);
  const start=match?Number(match[1]):0;
  const end=match&&match[2]?Number(match[2]):size-1;
  res.writeHead(206,{'content-type':type,'accept-ranges':'bytes','content-range':`bytes ${start}-${end}/${size}`,'content-length':end-start+1,'cache-control':'public, max-age=86400'});
  createReadStream(file,{start,end}).pipe(res);
  return
 }
 res.writeHead(200,{'content-type':type,'accept-ranges':'bytes','content-length':size,'cache-control':'public, max-age=86400'});
 createReadStream(file).pipe(res)
}
export async function handle(req,res){
 const send=(n,data)=>{res.writeHead(n,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(data))};
 try{
  const url=new URL(req.url,'http://localhost');const path=url.pathname;
  if(req.method==='GET'&&path==='/health')return send(200,{ok:true});
  if((req.method==='GET'||req.method==='HEAD')&&musicFiles[path]){
    if(req.method==='HEAD'){const size=statSync(new URL(musicFiles[path],import.meta.url)).size;res.writeHead(200,{'content-type':'audio/mp4','accept-ranges':'bytes','content-length':size});return res.end()}
    return streamFile(req,res,musicFiles[path])
  }
  if(path==='/favicon.ico'){res.writeHead(204);return res.end()}
  if(req.method==='GET'&&routes[path]){
    const name=routes[path];
    res.writeHead(200,{'content-type':fileTypes[name],'cache-control':name==='three.module.js'||name.endsWith('.wav')||name.endsWith('.jpg')?'public, max-age=86400':'no-store'});
    return res.end(pages[name])
  }
  if(path!='/api')return send(404,{error:'未找到'});
  let token=(req.headers.cookie||'').match(/(?:^|; )seat=([0-9a-f]{48})(?:;|$)/)?.[1];
  let b={};if(req.method==='POST'){
    need(req.headers['content-type']==='application/json','请求格式错误');
    let chunks=[],n=0;for await(const chunk of req){n+=chunk.length;need(n<=4096);chunks.push(chunk)}
    b=JSON.parse(Buffer.concat(chunks).toString());
  }else need(req.method==='GET');
  if(['create','join','solo'].includes(b.op)&&!token){
    token=randomBytes(24).toString('hex');
    const https=String(req.headers['x-forwarded-proto']||'').split(',')[0].trim()==='https'||Boolean(process.env.RENDER);
    res.setHeader('set-cookie','seat='+token+'; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400'+(https?'; Secure':''))
  }
  let code=b.code??url.searchParams.get('code');
  if(b.op==='create'||b.op==='solo'){
    need(typeof b.name==='string'&&b.name.trim(),'请填写昵称');need(rooms.size<500,'房间已满');
    do{code=String(randomInt(100000,1000000))}while(rooms.has(code));
    const picked=normalizeMode(b.mode,b.isle);
    rooms.set(code,{code,people:[],round:0,phase:'lobby',stage:0,last:Date.now(),mode:picked.mode,isle:picked.isle,match:1,route:makeRoute(picked.mode,picked.isle),eventSeq:0,events:[],wait:b.wait===true})
  }
  const r=rooms.get(code);need(r,'房间不存在或已结束');let i=r.people.findIndex(p=>p.token===token);
  if(i<0&&['create','join','solo'].includes(b.op)){
    const open=b.op==='join'?r.people.findIndex(p=>p.away):-1;
    if(open>=0){
      need(typeof b.name==='string'&&b.name.trim(),'请填写昵称');
      const seat=r.people[open];
      seat.name=b.name.trim().slice(0,12);seat.token=token;seat.away=false;seat.bot=false;seat.ready=false;
      i=open
    }else{
      need(r.people.length<4&&r.phase==='lobby','房间已满');need(typeof b.name==='string'&&b.name.trim(),'请填写昵称');
      i=r.people.push({name:b.name.trim().slice(0,12),token,ready:false,score:0,role:roleOk(b.role)?b.role:''})-1
    }
  }
  need(i>=0,'请先加入房间');r.last=Date.now();tick(r);
  if(b.op==='leave'){
    const playing=['lobby','ended','finished'].includes(r.phase);
    const humans=r.people.filter((p,n)=>n!==i&&!p.bot&&!p.away);
    if(!playing&&humans.length){
      r.people[i].away=true;r.people[i].token='';r.people[i].ready=false;
      return send(200,{left:true,rejoin:true,code})
    }
    if(!playing){
      r.phase='lobby';r.until=0;r.limit=0;r.bonus=0;r.launchAt=0;r.held=false;r.proposal=null;r.hands=null;r.deck=null;r.river=[];r.result='';r.claim=false;r.got=null;r.stage++;
      for(const p of r.people){p.away=false;if(p.bot)p.ready=!!r.wait;else p.ready=false}
      runBots(r);
      return send(200,view(r,i))
    }
    r.people.splice(i,1);
    return send(200,{left:true,code,stage:r.stage,match:r.match})
  }
  if(b.op==='solo'){
    addBots(r);
    if(r.wait){for(const p of r.people)if(p.bot)p.ready=true}
    else{r.people.forEach(p=>p.ready=true);start(r)}
  }
  else if(b.op==='emote'||b.op==='line'||b.op==='words'||b.op==='drop'||b.op==='keep')move(r,i,b);
  else if(b.op&&!['create','join'].includes(b.op)){need(b.match==null||b.match===r.match,'这一局已经重新开始');need(b.stage===r.stage);move(r,i,b)}
  runBots(r);
  send(200,view(r,i))
 }catch(e){send(400,{error:e.message})}
}
setInterval(()=>{for(const [code,r] of rooms){if(Date.now()-r.last>30*60000)rooms.delete(code);else{if(r.phase==='lobby'&&r.launchAt&&Date.now()>=r.launchAt+900){r.launchAt=0;if(r.people.length===4&&r.people.every(p=>p.bot||(p.role&&p.ready)))start(r)}tick(r);runBots(r)}}},1000).unref();
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
const server=http.createServer(handle);server.listen(Number(process.env.PORT||3000),'0.0.0.0',()=>console.log('Listening',server.address().port));
}
