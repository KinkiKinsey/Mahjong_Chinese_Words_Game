import http from 'node:http';
import {pathToFileURL} from 'node:url';
import {randomInt,randomBytes} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';

const fileTypes={
 'index.html':'text/html; charset=utf-8',
 'ui.js':'text/javascript; charset=utf-8',
 'table.js':'text/javascript; charset=utf-8',
 'table-audio.js':'text/javascript; charset=utf-8',
 'skin.js':'text/javascript; charset=utf-8',
 'style.css':'text/css; charset=utf-8',
 'three.module.js':'text/javascript; charset=utf-8'
};
for(const clip of ['claim','deal','discard','draw','join','lantern','propose','ready','reject','showdown','sort','teahouse','win'])fileTypes['audio/'+clip+'.wav']='audio/wav';
const pages=Object.fromEntries(Object.keys(fileTypes).map(name=>[name,readFileSync(new URL(name,import.meta.url))]));
const routes={'/':'index.html','/index.html':'index.html','/ui.js':'ui.js','/table.js':'table.js','/table-audio.js':'table-audio.js','/skin.js':'skin.js','/style.css':'style.css','/three.module.js':'three.module.js'};
for(const name of Object.keys(fileTypes))if(name.endsWith('.wav'))routes['/'+name]=name;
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
export function useDeal(ids){nextDeck=ids.slice()}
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
function acceptProposal(r){
  if(r.proposal?.meld){
    const id=r.river.at(-1);
    if(id!==r.proposal.tile){r.proposal=null;phase(r,'take',15);return}
    r.river.pop();r.hands[r.active].push(id);r.claim=true;r.got=id;keepWords([r.tiles[id]])
  }
  end(r,r.active)
}
function start(r){
  const tiles=currentGlyphs();r.tiles=tiles;
  const rigged=nextDeck&&nextDeck.length===tiles.length?nextDeck:null;
  nextDeck=null;
  const deck=rigged||tiles.map((_,i)=>i);
  if(!rigged)for(let i=deck.length-1;i>0;i--){const j=randomInt(i+1);[deck[i],deck[j]]=[deck[j],deck[i]]}
  Object.assign(r,{round:r.round+1,active:r.round%4,deck,claim:false,river:[],count:0,proposal:null,result:'',skipMeld:null,hands:r.people.map(()=>deck.splice(-7))});
  r.people.forEach(p=>p.ready=false);phase(r,'take',15)
}
function end(r,winner){
  if(winner===null)r.result='流局';
  else {
    r.people[winner].score++;
    const tag=r.proposal?.meld==='gang'?'杠':r.proposal?.meld==='peng'?'碰':'胡牌';
    r.result=r.people[winner].name+' '+tag+' · '+r.proposal.sentence
  }
  phase(r,r.round===4?'finished':'ended');
}
function take(r,claim){
  need(!claim||r.river.length,'没有可拿的弃字');
  if(!claim&&!r.deck.length)return end(r,null);
  if(claim)keepWords([r.tiles[r.river.at(-1)]]);
  r.skipMeld=null;r.got=claim?r.river.pop():r.deck.pop();r.claim=claim;r.hands[r.active].push(r.got);phase(r,'compose',45)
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
  const hand=r.hands[r.active];need(hand.includes(id)&&!(r.claim&&id===r.got),'请选择其他可打出的牌');
  hand.splice(hand.indexOf(id),1);r.river.push(id);r.proposal=null;
  if(++r.count>=32||!r.deck.length)return end(r,null);
  r.active=(r.active+1)%4;phase(r,'take',15)
}
function tick(r){
  if(!r.until||Date.now()<r.until)return;
  if(r.phase==='take')take(r,false);
  else if(r.phase==='vote')rejectProposal(r);
  else discard(r,r.claim?Math.min(...r.hands[r.active].filter(i=>i!==r.got)):r.got)
}
const botNames=['机器人甲','机器人乙','机器人丙'];
function addBots(r){
  let n=r.people.filter(p=>p.bot).length;
  while(r.people.length<4){
    r.people.push({name:botNames[n]||'机器人',token:'bot:'+randomBytes(8).toString('hex'),bot:true,ready:false,score:0});
    n++
  }
}
function botDiscard(r){
  const hand=r.hands[r.active],blocked=r.claim?r.got:null;
  const id=hand.includes(r.got)&&r.got!==blocked?r.got:hand.find(x=>x!==blocked);
  discard(r,id)
}
function closeVote(r){
  const votes=Object.values(r.proposal.votes);
  if(votes.filter(Boolean).length>=2)acceptProposal(r);
  else if(votes.filter(v=>!v).length>=2)rejectProposal(r)
}
function stepBots(r){
  if(r.phase==='vote'){
    const pending=[];
    r.people.forEach((p,i)=>{if(p.bot&&i!==r.active&&!(i in r.proposal.votes))pending.push(i)});
    if(!pending.length)return false;
    if(!r.people[r.active].bot){
      for(const i of pending){r.proposal.votes[i]=true;if(Object.values(r.proposal.votes).filter(Boolean).length>=2)break}
      closeVote(r);return true
    }
    let human;
    r.people.forEach((p,i)=>{if(!p.bot&&i!==r.active&&i in r.proposal.votes)human=r.proposal.votes[i]});
    if(human===undefined)return false;
    r.proposal.votes[pending[0]]=human;closeVote(r);return true
  }
  if(!r.people[r.active]?.bot)return false;
  if(r.phase==='take'){take(r,false);return true}
  if(r.phase==='compose'&&r.active===r.people.findIndex(p=>p.bot)){
    const ids=r.hands[r.active].slice();
    r.proposal={sentence:ids.map(id=>r.tiles[id]).join(''),note:'机器人排的一句，请你看看。',votes:{}};
    phase(r,'vote',20);return true
  }
  if(r.phase==='compose'||r.phase==='discard'){botDiscard(r);return true}
  return false
}
function runBots(r){
  if(!r?.people?.some(p=>p.bot))return;
  for(let n=0;n<24;n++){
    if(['lobby','ended'].includes(r.phase)){
      for(const p of r.people)if(p.bot)p.ready=true;
      if(r.people.length===4&&r.people.every(p=>p.ready)){start(r);continue}
      return
    }
    if(r.phase==='finished')return;
    if(['take','compose','discard'].includes(r.phase)&&!r.people[r.active]?.bot)return;
    if(r.phase==='vote'&&r.people.some((p,i)=>!p.bot&&i!==r.active&&!(i in r.proposal.votes)))return;
    if(!stepBots(r))return
  }
}
const faces=new Set(['haha','jiuzhe','bufu','jile','shenle','wuyu','haopai','mogui','guile','kanwo','chouxiang','aile','chaofeng','guzhang','tanqi','wenhao','huole','chonga','xiaci','wenle','shit','shit2','shit3','chou','la','pen','liekai','goutou','chigua']);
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
    r.emote={from:i,to,face:b.face,at:r.people[i].emoteAt};
    return
  }
  if(b.op==='bots'){
    need(r.phase==='lobby','已经开局');addBots(r);
    for(const p of r.people)if(p.bot)p.ready=true;
    if(r.people.length===4&&r.people.every(p=>p.ready))start(r);
    return
  }
  if(b.op==='ready'){
    need(['lobby','ended'].includes(r.phase));r.people[i].ready=b.ready===true;
    if(r.people.length===4&&r.people.every(p=>p.ready))start(r);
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
      if(hand.includes(b.tile)&&g&&!gone.has(g)&&!(r.claim&&b.tile===r.got))dropWords([g]);
    }
    return discard(r,b.tile);
  }
  need(r.phase==='compose'&&b.op==='propose');
  need(Array.isArray(b.ids)&&b.ids.length===8&&new Set(b.ids).size===8&&b.ids.every(x=>r.hands[i].includes(x)),'请排好全部八张牌');
  r.proposal={sentence:b.ids.map(x=>r.tiles[x]).join(''),note:String(b.note||'').slice(0,40),votes:{}};phase(r,'vote',20)
}
function clockSeats(r){
  if(['take','compose','discard'].includes(r.phase))return [r.active];
  if(r.phase==='vote'&&r.proposal)return r.people.map((_,n)=>n).filter(n=>n!==r.active&&!(n in r.proposal.votes));
  return []
}
function view(r,i){
 const p=r.proposal;
 const glyph=id=>r.tiles?.[id];
 return {code:r.code,seat:i,phase:r.phase,stage:r.stage,round:r.round,active:r.active,until:r.until,limit:r.limit||0,
 bonus:r.phase==='discard'?r.bonus||0:0,waiting:clockSeats(r),lexicon:added.size,gone:[...gone],
 people:r.people.map(({name,ready,score,bot})=>({name,ready,score,bot:!!bot})),hand:(r.hands?.[i]||[]).map(id=>({id,g:glyph(id)})),
 counts:(r.hands||[]).map(h=>h.length),
 river:r.river?.map(glyph)||[],remaining:r.deck?.length??0,blocked:i===r.active&&r.claim?r.got:null,
 sentence:p?.sentence,note:p?.note,meld:p?.meld||'',voted:p?i in p.votes:false,result:r.result,
 meldOff:r.phase==='take'&&r.skipMeld!=null&&r.skipMeld===r.river.at(-1),
 emote:r.emote&&Date.now()-r.emote.at<8000?r.emote:null,
 tally:p&&r.phase!=='vote'?Object.values(p.votes).filter(Boolean).length+' 票认可 / '+Object.values(p.votes).length+' 票已投':''
 }
}
export async function handle(req,res){
 const send=(n,data)=>{res.writeHead(n,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(data))};
 try{
  const url=new URL(req.url,'http://localhost');const path=url.pathname;
  if(req.method==='GET'&&path==='/health')return send(200,{ok:true});
  if(path==='/favicon.ico'){res.writeHead(204);return res.end()}
  if(req.method==='GET'&&routes[path]){
    const name=routes[path];
    res.writeHead(200,{'content-type':fileTypes[name],'cache-control':name==='three.module.js'||name.endsWith('.wav')?'public, max-age=86400':'no-store'});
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
    rooms.set(code,{code,people:[],round:0,phase:'lobby',stage:0,last:Date.now()})
  }
  const r=rooms.get(code);need(r,'房间不存在或已结束');let i=r.people.findIndex(p=>p.token===token);
  if(i<0&&['create','join','solo'].includes(b.op)){
    need(r.people.length<4&&r.phase==='lobby','房间已满');need(typeof b.name==='string'&&b.name.trim(),'请填写昵称');
    i=r.people.push({name:b.name.trim().slice(0,12),token,ready:false,score:0})-1
  }
  need(i>=0,'请先加入房间');r.last=Date.now();tick(r);
  if(b.op==='solo'){addBots(r);r.people.forEach(p=>p.ready=true);start(r)}
  else if(b.op==='emote'||b.op==='words'||b.op==='drop'||b.op==='keep')move(r,i,b);
  else if(b.op&&!['create','join'].includes(b.op)){need(b.stage===r.stage);move(r,i,b)}
  runBots(r);
  send(200,view(r,i))
 }catch(e){send(400,{error:e.message})}
}
setInterval(()=>{for(const [code,r] of rooms){if(Date.now()-r.last>30*60000)rooms.delete(code);else{tick(r);runBots(r)}}},1000).unref();
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
const server=http.createServer(handle);server.listen(Number(process.env.PORT||3000),'0.0.0.0',()=>console.log('Listening',server.address().port));
}
