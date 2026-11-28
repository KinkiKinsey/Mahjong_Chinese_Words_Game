import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Readable} from 'node:stream';
import {currentGlyphs, dropWords, handle, useDeal, useLexiconFile, usePhantoms, useWall, useBotPace} from './server.js';
useBotPace(0);
const lexiconDir=mkdtempSync(join(tmpdir(),'mj-'));
writeFileSync(join(lexiconDir,'lexicon.json'),'[]');
useLexiconFile(pathToFileURL(join(lexiconDir,'lexicon.json')));
test('meme characters sit in the deck beside the original sentences',()=>{
 const deck=currentGlyphs();
 assert.equal(deck.length,676);
 const counts=new Map();
 for(const g of deck)counts.set(g,(counts.get(g)||0)+1);
 for(const n of counts.values())assert.ok(n<=4);
 assert.equal(counts.get('的'),4);
 for(const g of ['抽','疯','哈','基','耄','耋','鳄'])assert.equal(counts.get(g),2);
});
test('four private sessions play four rounds',async ()=>{
 const cookies=[];let code,stage;
 async function req(i,op,data={},valid=true){
   const post=Boolean(op);
   const request=Readable.from(post?[Buffer.from(JSON.stringify({op,code,stage,...data}))]:[]);
   Object.assign(request,{url:post?'/api':'/api?code='+code,method:post?'POST':'GET',headers:{cookie:cookies[i]||'','content-type':'application/json'}});
   let result,status;
   await handle(request,{writeHead(n){status=n},end(text){result=JSON.parse(text)},setHeader(name,value){if(name==='set-cookie')cookies[i]=value.split(';')[0]}});
   const s=result;assert.equal(status===200,valid,JSON.stringify(s));
   if(valid){code=s.code;stage=s.stage}return s
 }
 await req(0,'create',{name:'A'});
 for(let i=1;i<4;i++)await req(i,'join',{name:String(i)});
 await req(4,'join',{name:'extra'},false);
 for(let round=0;round<4;round++){
   for(let i=0;i<4;i++)await req(i,'ready',{ready:true});
   let s=await req(round,'draw');assert.equal(s.hand.length,8);
   assert.equal(s.counts[s.seat],8);
   assert.equal(s.counts.reduce((a,b)=>a+b,0)+s.remaining+s.river.length,currentGlyphs().length);
   await req(round,'draw',{},false);
   const tile=s.hand[0];await req(round,'discard',{tile:tile.id});
   const author=(round+1)%4;
   s=await req(author,'claim');assert(s.hand.some(x=>x.id===tile.id));
   assert.equal(s.counts.reduce((a,b)=>a+b,0)+s.remaining+s.river.length,currentGlyphs().length);
   assert.equal(s.blocked,null);
   const other=await req(round);assert.equal(other.hand.length,7);assert.equal(other.blocked,null);assert(!('hands' in other));
   assert.equal(other.hand.some(x=>x.id===tile.id),false);
   assert.equal(other.counts[author],8);
   assert.equal(other.counts[other.seat],7);
   assert.equal(other.counts.reduce((a,b)=>a+b,0)+other.remaining+other.river.length,currentGlyphs().length);
   await req(author,'propose',{ids:s.hand.map(x=>x.id)});
   await req(author,'vote',{yes:true},false);await req(round,'vote',{yes:true});await req(round,'vote',{yes:true},false);
   s=await req((round+2)%4,'vote',{yes:true});assert.equal(s.people[author].score,1);
   assert.equal(s.phase,round===3?'finished':'ended');
   if(round===3){
     const scores=s.people.map(p=>p.score);
     assert.deepEqual(scores,[1,1,1,1]);
     assert.equal(s.result.includes('胡牌'),true);
   }
 }
});
test('one player can practice against bots',async()=>{
 const cookies=[];let code,stage;
 async function req(op,data={},valid=true){
   const post=Boolean(op);
   const request=Readable.from(post?[Buffer.from(JSON.stringify({op,code,stage,...data}))]:[]);
   Object.assign(request,{url:post?'/api':'/api?code='+code,method:post?'POST':'GET',headers:{cookie:cookies[0]||'','content-type':'application/json'}});
   let result,status;
   await handle(request,{writeHead(n){status=n},end(text){result=JSON.parse(text)},setHeader(name,value){if(name==='set-cookie')cookies[0]=value.split(';')[0]}});
   assert.equal(status===200,valid,JSON.stringify(result));
   if(valid){code=result.code;stage=result.stage}
   return result
 }
 let s=await req('solo',{name:'小明'});
 assert.equal(s.people.length,4);
 assert.equal(s.people.filter(p=>p.bot).length,3);
 assert.equal(s.phase,'take');
 assert.equal(s.hand.length,7);
 assert.equal(s.seat,s.active);
 s=await req('draw');
 assert.equal(s.hand.length,8);
 s=await req('propose',{ids:s.hand.map(t=>t.id),note:'试一句'});
 assert.equal(s.phase,'ended');
 assert.equal(s.people[s.seat].score,1);
 assert.match(s.sentence,/^.{8}$/);
 s=await req('ready',{ready:true});
 assert.equal(s.phase,'take');
 assert.equal(s.seat,s.active);
 assert.equal(s.river.length,3);
 assert.match(s.beat,/打出/);
 assert.equal(s.counts.reduce((a,b)=>a+b,0)+s.remaining+s.river.length,currentGlyphs().length);
});
test('four different networks join one room and keep the same seat',async()=>{
 const cookies=[];let code,stage;
 const ips=['203.0.113.10','198.51.100.20','203.0.113.30','192.0.2.40'];
 async function req(i,op,data={},ip=ips[i]){
   const post=Boolean(op);
   const request=Readable.from(post?[Buffer.from(JSON.stringify({op,code,stage,...data}))]:[]);
   Object.assign(request,{url:post?'/api':'/api?code='+code,method:post?'POST':'GET',headers:{cookie:cookies[i]||'','content-type':'application/json','x-forwarded-for':ip,'x-forwarded-proto':'https'}});
   let result,status,setCookie;
   await handle(request,{writeHead(n){status=n},end(text){result=JSON.parse(text)},setHeader(name,value){if(name==='set-cookie'){setCookie=value;cookies[i]=value.split(';')[0]}}});
   assert.equal(status,200,JSON.stringify(result));
   if(setCookie)assert.match(setCookie,/Secure/);
   code=result.code;stage=result.stage;return result
 }
 const host=await req(0,'create',{name:'甲'});
 assert.equal(host.seat,0);
 for(let i=1;i<4;i++){
   const joined=await req(i,'join',{name:'友'+i});
   assert.equal(joined.seat,i);
 }
 const moved=await req(0,null,{},'8.8.8.8');
 assert.equal(moved.seat,0);
 assert.equal(moved.people.map(p=>p.name).join(','),'甲,友1,友2,友3');
});
test('an emote reaches every seat without moving the tiles',async()=>{
 const cookies=[];let code,stage;
 async function req(i,op,data={},ok=true){
   const post=Boolean(op);
   const request=Readable.from(post?[Buffer.from(JSON.stringify({op,code,stage,...data}))]:[]);
   Object.assign(request,{url:post?'/api':'/api?code='+code,method:post?'POST':'GET',headers:{cookie:cookies[i]||'','content-type':'application/json'}});
   let result,status;
   await handle(request,{writeHead(n){status=n},end(text){result=JSON.parse(text)},setHeader(name,value){if(name==='set-cookie')cookies[i]=value.split(';')[0]}});
   assert.equal(status,ok?200:400);
   if(ok){code=result.code;stage=result.stage}
   return result
 }
 const host=await req(0,'solo',{name:'小明'});
 const before={phase:host.phase,stage:host.stage,hand:host.hand.length,counts:host.counts.join(',')};
 const sent=await req(0,'emote',{to:1,face:'jiuzhe'});
 assert.equal(sent.emote.from,0);
 assert.equal(sent.emote.to,1);
 assert.equal(sent.emote.face,'jiuzhe');
 const said=await req(0,'line',{line:'hule'});
 assert.equal(said.lines.some(item=>item.line==='hule'&&item.from===0&&item.text==='我胡了'),true);
 assert.equal(said.hand.length,before.hand);
 assert.equal(sent.phase,before.phase);
 assert.equal(sent.stage,before.stage);
 assert.equal(sent.hand.length,before.hand);
 assert.equal(sent.counts.join(','),before.counts);
 const again=await req(0,'emote',{to:2,face:'haha'},false);
 assert.equal(again.error,'表情发得太快了');
 const self=await req(0,'emote',{to:0,face:'haha'},false);
 assert.equal(self.error,'请选择一位对手');
 const missing=await req(0,'emote',{to:1,face:'nope'},false);
 assert.equal(missing.error,'没有这个表情');
 code=undefined;stage=undefined;
 await req(0,'create',{name:'甲'});
 await req(1,'join',{name:'乙'});
 await req(0,'emote',{to:1,face:'chaofeng'});
 const heard=await req(0,'line',{line:'kuai'});
 const reply=await req(1,'line',{line:'ganma'});
 assert.equal(reply.lines.filter(item=>item.from===0&&item.text==='快一点').length,1);
 assert.equal(reply.lines.filter(item=>item.from===1&&item.text==='你干什么').length,1);
 const seen=await req(1);
 assert.equal(seen.phase,'lobby');
 assert.equal(seen.emote.from,0);
 assert.equal(seen.emote.to,1);
 assert.equal(seen.emote.face,'chaofeng');
 assert.equal(seen.people[0].name,'甲');
 assert.equal(seen.people[1].name,'乙');
 await req(2,'join',{name:'丙'});
 await req(3,'join',{name:'丁'});
 for(let i=0;i<4;i++)await req(i,'ready',{ready:true});
 const drawn=await req(0,'draw');
 await req(0,'propose',{ids:drawn.hand.map(tile=>tile.id)});
 const during=await req(1,'emote',{to:0,face:'wenhao'});
 assert.equal(during.phase,'vote');
 assert.equal(during.voted,false);
 assert.equal(during.sentence.length,8);
 assert.equal(during.emote.face,'wenhao');
 assert.equal(during.hand.length,7);
 const poop=await req(2,'emote',{to:0,face:'shit3'});
 assert.equal(poop.phase,'vote');
 assert.equal(poop.emote.face,'shit3');
 assert.equal(poop.emote.from,2);
 assert.equal(poop.hand.length,7);
});
test('a rejected sentence refreshes only the discarder and adds thirty seconds',async()=>{
 const cookies=[];let code,stage;
 async function req(i,op,data={},ok=true){
   const post=Boolean(op);
   const request=Readable.from(post?[Buffer.from(JSON.stringify({op,code,stage,...data}))]:[]);
   Object.assign(request,{url:post?'/api':'/api?code='+code,method:post?'POST':'GET',headers:{cookie:cookies[i]||'','content-type':'application/json'}});
   let result,status;
   await handle(request,{writeHead(n){status=n},end(text){result=JSON.parse(text)},setHeader(name,value){if(name==='set-cookie')cookies[i]=value.split(';')[0]}});
   assert.equal(status,ok?200:400);
   if(ok){code=result.code;stage=result.stage}
   return result
 }
 await req(0,'create',{name:'甲'});
 for(let i=1;i<4;i++)await req(i,'join',{name:'友'+i});
 let started;
 for(let i=0;i<4;i++)started=await req(i,'ready',{ready:true});
 assert.equal(started.phase,'take');
 assert.equal(started.limit,15);
 assert.deepEqual(started.waiting,[0]);
 assert.equal(started.bonus,0);
 const drawn=await req(0,'draw');
 assert.equal(drawn.phase,'compose');
 assert.equal(drawn.limit,45);
 assert.deepEqual(drawn.waiting,[0]);
 await req(0,'propose',{ids:drawn.hand.map(tile=>tile.id)});
 await req(1,'vote',{yes:false});
 const rejected=await req(2,'vote',{yes:false});
 assert.equal(rejected.phase,'discard');
 assert.equal(rejected.limit,40);
 assert.equal(rejected.bonus,30);
 assert.deepEqual(rejected.waiting,[0]);
 assert.ok(rejected.until-Date.now()>30000);
 assert.ok(rejected.until-Date.now()<=40000);
 const others=await req(3);
 assert.deepEqual(others.waiting,[0]);
 assert.equal(others.bonus,30);
});
test('added words are one shared lexicon and enter the next deal',async()=>{
 const cookies=[];let code,stage;
 async function req(i,op,data={},ok=true){
   const post=Boolean(op);
   const request=Readable.from(post?[Buffer.from(JSON.stringify({op,code,stage,...data}))]:[]);
   Object.assign(request,{url:post?'/api':'/api?code='+code,method:post?'POST':'GET',headers:{cookie:cookies[i]||'','content-type':'application/json'}});
   let result,status;
   await handle(request,{writeHead(n){status=n},end(text){result=JSON.parse(text)},setHeader(name,value){if(name==='set-cookie')cookies[i]=value.split(';')[0]}});
   assert.equal(status,ok?200:400);
   if(ok){code=result.code;stage=result.stage}
   return result
 }
 await req(0,'create',{name:'甲'});
 await req(1,'join',{name:'乙'});
 const added=await req(0,'words',{text:'囧囧抽'});
 assert.equal(added.lexicon,1);
 assert.equal(added.phase,'lobby');
 const seen=await req(1);
 assert.equal(seen.lexicon,1);
 const again=await req(1,'words',{text:'囧'});
 assert.equal(again.lexicon,1);
 const blank=await req(0,'words',{text:'   '},false);
 assert.equal(blank.error,'请写入要加的字');
 for(let i=2;i<4;i++)await req(i,'join',{name:'友'+i});
 for(let i=0;i<4;i++)await req(i,'ready',{ready:true});
 const live=await req(0);
 assert.equal(live.counts.reduce((a,b)=>a+b,0)+live.remaining+live.river.length,678);
 const mid=await req(0,'words',{text:'氘'});
 assert.equal(mid.lexicon,2);
 assert.equal(mid.counts.reduce((a,b)=>a+b,0)+mid.remaining+mid.river.length,678);
 const saved=JSON.parse(readFileSync(join(lexiconDir,'lexicon.json'),'utf8'));
 assert.deepEqual(saved,{added:['囧','氘'],gone:[]});
});
test('a deleted word stays this round and leaves unless someone takes it',async()=>{
 const cookies=[];let code,stage;
 async function req(i,op,data={},ok=true){
   const post=Boolean(op);
   const request=Readable.from(post?[Buffer.from(JSON.stringify({op,code,stage,...data}))]:[]);
   Object.assign(request,{url:post?'/api':'/api?code='+code,method:post?'POST':'GET',headers:{cookie:cookies[i]||'','content-type':'application/json'}});
   let result,status;
   await handle(request,{writeHead(n){status=n},end(text){result=JSON.parse(text)},setHeader(name,value){if(name==='set-cookie')cookies[i]=value.split(';')[0]}});
   assert.equal(status,ok?200:400,JSON.stringify(result));
   if(ok){code=result.code;stage=result.stage}
   return result
 }
 function pile(s){return s.counts.reduce((a,b)=>a+b,0)+s.remaining+s.river.length}
 await req(0,'create',{name:'甲'});
 for(let i=1;i<4;i++)await req(i,'join',{name:'友'+i});
 for(let i=0;i<4;i++)await req(i,'ready',{ready:true});
 const mine=await req(0);
 const g=mine.hand[0].g;
 const size=pile(mine);
 const marked=await req(0,'drop',{glyphs:[g]});
 assert.equal(marked.phase,'take');
 assert.equal(marked.hand.some(tile=>tile.g===g),true);
 assert.equal(pile(marked),size);
 assert.equal(currentGlyphs().includes(g),false);
 assert.equal(marked.gone.includes(g),true);
 const back=await req(0,'keep',{glyphs:[g]});
 assert.equal(back.gone.includes(g),false);
 assert.equal(currentGlyphs().includes(g),true);
 const other=await req(1);
 const h=other.hand[0].g;
 await req(1,'drop',{glyphs:[h]});
 const miss=await req(0,'drop',{glyphs:['龘']},false);
 assert.equal(miss.error,'请选择手里的字');
 const drawn=await req(0,'draw');
 await req(0,'propose',{ids:drawn.hand.map(tile=>tile.id)});
 await req(1,'vote',{yes:true});
 await req(2,'vote',{yes:true});
 for(let i=0;i<4;i++)await req(i,'ready',{ready:true});
 const next=await req(0);
 assert.equal(next.phase,'take');
 assert.equal(currentGlyphs().includes(h),false);
 assert.equal(pile(next),currentGlyphs().length);
 assert.equal(next.hand.some(tile=>tile.g===h),false);
 code=undefined;stage=undefined;
 await req(0,'create',{name:'甲'});
 for(let i=1;i<4;i++)await req(i,'join',{name:'友'+i});
 for(let i=0;i<4;i++)await req(i,'ready',{ready:true});
 const opened=await req(0,'draw');
 const tile=opened.hand[0];
 const tossed=await req(0,'discard',{tile:tile.id,drop:true});
 assert.equal(tossed.river.at(-1),tile.g);
 assert.equal(currentGlyphs().includes(tile.g),false);
 assert.equal(pile(tossed),opened.counts.reduce((a,b)=>a+b,0)+opened.remaining+opened.river.length);
 const ignored=await req(1,'draw');
 assert.equal(ignored.gone.includes(tile.g),true);
 assert.equal(ignored.river.includes(tile.g),true);
 code=undefined;stage=undefined;
 await req(0,'create',{name:'甲'});
 for(let i=1;i<4;i++)await req(i,'join',{name:'友'+i});
 for(let i=0;i<4;i++)await req(i,'ready',{ready:true});
 const again=await req(0,'draw');
 const kept=again.hand[0];
 await req(0,'discard',{tile:kept.id,drop:true});
 const claimed=await req(1,'claim');
 assert.equal(claimed.hand.some(item=>item.g===kept.g),true);
 assert.equal(claimed.blocked,null);
 const taken=claimed.hand.find(item=>item.g===kept.g);
 const returned=await req(1,'discard',{tile:taken.id});
 assert.equal(returned.hand.length,7);
 assert.equal(returned.river.at(-1),kept.g);
 assert.equal(claimed.gone.includes(kept.g),false);
 assert.equal(currentGlyphs().includes(kept.g),true);
 const before=currentGlyphs().length;
 assert.throws(()=>dropWords([...new Set(currentGlyphs())]),/再删就没牌可摸了/);
 assert.equal(currentGlyphs().length,before);
 const saved=JSON.parse(readFileSync(join(lexiconDir,'lexicon.json'),'utf8'));
 assert.equal(saved.gone.includes(h),true);
});
function rigMeld(copies){
 const tiles=currentGlyphs();
 const groups=new Map();
 tiles.forEach((glyph,id)=>{const list=groups.get(glyph)||[];list.push(id);groups.set(glyph,list)});
 const found=[...groups.entries()].find(([,ids])=>ids.length>=copies+1);
 assert.ok(found);
 const [glyph,ids]=found;
 const used=new Set(ids.slice(0,copies+1));
 const rest=tiles.map((_,id)=>id).filter(id=>!used.has(id));
 const seat0=[ids[0],...rest.splice(0,6)];
 const seat1=[...ids.slice(1,copies+1),...rest.splice(0,7-copies)];
 const seat2=rest.splice(0,7);
 const seat3=rest.splice(0,7);
 useDeal([...rest,...seat3,...seat2,...seat1,...seat0]);
 return glyph;
}
test('only the next player can peng or gang the previous discard',async()=>{
 const cookies=[];let code,stage;
 async function req(i,op,data={},ok=true){
   const post=Boolean(op);
   const request=Readable.from(post?[Buffer.from(JSON.stringify({op,code,stage,...data}))]:[]);
   Object.assign(request,{url:post?'/api':'/api?code='+code,method:post?'POST':'GET',headers:{cookie:cookies[i]||'','content-type':'application/json'}});
   let result,status;
   await handle(request,{writeHead(n){status=n},end(text){result=JSON.parse(text)},setHeader(name,value){if(name==='set-cookie')cookies[i]=value.split(';')[0]}});
   assert.equal(status,ok?200:400,JSON.stringify(result));
   if(ok){code=result.code;stage=result.stage}
   return result
 }
 async function open(glyph){
   code=undefined;stage=undefined;cookies.length=0;
   await req(0,'create',{name:'甲'});
   for(let i=1;i<4;i++)await req(i,'join',{name:'友'+i});
   for(let i=0;i<4;i++)await req(i,'ready',{ready:true});
   const mine=await req(0,'draw');
   const tile=mine.hand.find(item=>item.g===glyph&&item.id!==mine.blocked);
   assert.ok(tile);
   const thrown=await req(0,'discard',{tile:tile.id});
   assert.equal(thrown.active,1);
   assert.equal(thrown.river.at(-1),glyph);
   return tile
 }
 const peng=rigMeld(2);
 await open(peng);
 const outsider=await req(2,'peng',{},false);
 assert.equal(outsider.error,'请等待自己的回合');
 const asked=await req(1,'peng');
 assert.equal(asked.phase,'vote');
 assert.equal(asked.meld,'peng');
 assert.equal(asked.sentence,peng.repeat(3));
 assert.equal(asked.hand.filter(item=>item.g===peng).length,2);
 await req(2,'vote',{yes:false});
 const closed=await req(3,'vote',{yes:false});
 assert.equal(closed.phase,'take');
 assert.equal(closed.active,1);
 assert.equal(closed.river.at(-1),peng);
 const twice=await req(1,'peng',{},false);
 assert.equal(twice.error,'这张已经问过，请摸一张或拿来组句');
 const gang=rigMeld(3);
 const taken=await open(gang);
 const offered=await req(1,'gang');
 assert.equal(offered.meld,'gang');
 assert.equal(offered.sentence,gang.repeat(4));
 await req(2,'vote',{yes:true});
 const yes=await req(3,'vote',{yes:true});
 assert.equal(yes.phase,'ended');
 assert.equal(yes.people[1].score,1);
 assert.match(yes.result,/杠/);
 assert.equal(yes.sentence,gang.repeat(4));
 const holder=await req(1);
 assert.equal(holder.hand.filter(item=>item.g===gang).length,4);
 assert.equal(holder.hand.length,offered.hand.length+1);
 assert.equal(holder.river.includes(taken.g),false);
});
test('chinese page and three.js are served',async()=>{
  async function get(url){
    const request=Readable.from([]);
    Object.assign(request,{url,method:'GET',headers:{}});
    let status,body,type='';
    await handle(request,{writeHead(n,headers){status=n;if(headers?.['content-type'])type=headers['content-type']},setHeader(name,value){if(name==='content-type')type=value},end(text){body=Buffer.isBuffer(text)?text.toString('utf8'):String(text)}});
    return {status,body,type};
  }
  const home=await get('/');
  assert.equal(home.status,200);
  assert.equal(home.type.includes('text/html'),true);
  assert.match(home.body,/文字麻将/);
  assert.match(home.body,/进入房间/);
  assert.match(home.body,/申请胡牌/);
  assert.match(home.body,/发表情/);
  assert.match(home.body,/语音包/);
  assert.match(home.body,/fxToggle/);
  assert.match(home.body,/加入词库/);
  assert.match(home.body,/每种字最多四张/);
  assert.match(home.body,/准备、打牌、认可时都能发/);
  const skin=await get('/skin.js');
  assert.equal(skin.status,200);
  assert.match(skin.body,/麻将|东/);
  assert.match(home.body,/three\.module\.js/);
  const ui=await get('/ui.js');
  assert.equal(ui.status,200);
  assert.match(ui.body,/一坨屎/);
  assert.match(ui.body,/两坨屎/);
  assert.match(ui.body,/三坨屎/);
  const three=await get('/three.module.js');
  assert.equal(three.status,200);
  assert.match(three.body,/REVISION = '170'/);
  assert.match(home.body,/table-audio\.js/);
  assert.match(home.body,/soundToggle/);
  const clip=await get('/audio/lantern.wav');
  assert.equal(clip.status,200);
  assert.equal(clip.type,'audio/wav');
  const art=await get('/cast/artists.jpg');
  assert.equal(art.status,200);
  assert.equal(art.type,'image/jpeg');
  assert.match(home.body,/玩法/);
  const sound=await get('/table-audio.js');
  assert.equal(sound.status,200);
  assert.match(sound.body,/showdown/);
});
function four(){
  const cookies=[];let code,stage,match;
  async function req(i,op,data={},ok=true){
    const post=Boolean(op);
    const request=Readable.from(post?[Buffer.from(JSON.stringify({op,code,stage,match,...data}))]:[]);
    Object.assign(request,{url:post?'/api':'/api?code='+code,method:post?'POST':'GET',headers:{cookie:cookies[i]||'','content-type':'application/json'}});
    let result,status;
    await handle(request,{writeHead(n){status=n},end(text){result=JSON.parse(text)},setHeader(name,value){if(name==='set-cookie')cookies[i]=value.split(';')[0]}});
    assert.equal(status,ok?200:400,JSON.stringify(result));
    if(ok){code=result.code;stage=result.stage;match=result.match}
    return result
  }
  return req
}
async function seat(req,data){
  await req(0,'create',data);
  for(let i=1;i<4;i++)await req(i,'join',{name:'友'+i});
}
test('friends pick roles, see one emote on every seat, and replay the same room',async()=>{
  const req=four();
  await seat(req,{name:'甲'});
  await req(0,'role',{role:'afei'});
  await req(1,'role',{role:'afei'});
  await req(2,'role',{role:'chengye'});
  await req(3,'role',{role:'yinlv'});
  const cast=await req(2);
  assert.equal(cast.people[0].role,'afei');
  assert.equal(cast.people[1].role,'afei');
  assert.equal(cast.people[0].name,'甲');
  await req(0,'ready',{ready:true});
  const locked=await req(0,'role',{role:'qingxu'},false);
  assert.equal(locked.error,'先取消准备，再换人');
  await req(0,'ready',{ready:false});
  await req(0,'role',{role:'qingxu'});
  const sent=await req(0,'emote',{to:1,face:'guzhang'});
  const reply=await req(1,'emote',{to:0,face:'haha'});
  const seen=await req(3);
  assert.deepEqual(seen.events.map(item=>item.id),[sent.emote.id,reply.events.at(-1).id]);
  assert.deepEqual(seen.events.map(item=>item.face),['guzhang','haha']);
  assert.equal(seen.events.filter(item=>item.id===sent.emote.id).length,1);
  for(let round=0;round<4;round++){
    for(let i=0;i<4;i++)await req(i,'ready',{ready:true});
    const drawn=await req(round%4,'draw');
    assert.equal(drawn.hand.length,8);
    const fresh=drawn.hand.at(-1);
    await req(round%4,'discard',{tile:fresh.id});
    const author=(round+1)%4;
    const held=await req(author,'claim');
    await req(author,'propose',{ids:held.hand.map(tile=>tile.id)});
    await req((author+1)%4,'vote',{yes:true});
    const won=await req((author+2)%4,'vote',{yes:true});
    assert.equal(won.phase,round===3?'finished':'ended');
  }
  const again=await req(0,'ready',{ready:true});
  for(let i=1;i<4;i++)await req(i,'ready',{ready:true});
  const replay=await req(0);
  assert.equal(replay.code,again.code);
  assert.equal(replay.match,2);
  assert.equal(replay.round,1);
  assert.equal(replay.phase,'take');
  assert.deepEqual(replay.people.map(person=>person.score),[0,0,0,0]);
  assert.deepEqual(replay.people.map(person=>person.role),['qingxu','afei','chengye','yinlv']);
});
test('a night table hides seats and a volcano still spends four tiles',async()=>{
  const night=four();
  await seat(night,{name:'甲',mode:'isle',isle:'night'});
  for(let i=0;i<4;i++)await night(i,'ready',{ready:true});
  const hidden=await night(1);
  assert.equal(hidden.night,true);
  assert.equal(hidden.people[0].name,'匿名');
  assert.equal(hidden.people[1].name,'友1');
  assert.equal(hidden.active,-1);
  assert.equal(hidden.people[0].score,null);
  assert.equal(hidden.events.length,0);
  const sent=await night(1,'emote',{to:0,face:'guzhang'});
  assert.equal(sent.emote.from,1);
  assert.equal(sent.emote.to,0);
  assert.equal(sent.emote.face,'guzhang');
  assert.deepEqual(sent.events.at(-1),{id:sent.emote.id,from:1,to:0,face:'guzhang'});
  assert.equal(sent.people[0].name,'匿名');
  const watch=await night(0);
  assert.equal(watch.people[1].name,'匿名');
  assert.equal(watch.emote.to,0);
  assert.equal(watch.emote.from,1);
  assert.deepEqual(watch.events.at(-1),{id:sent.emote.id,from:1,to:0,face:'guzhang'});
  const mine=await night(0);
  assert.equal(mine.active,0);
  assert.equal(mine.people[0].name,'甲');
  const volcano=four();
  await seat(volcano,{name:'甲',mode:'isle',isle:'volcano'});
  for(let i=0;i<4;i++)await volcano(i,'ready',{ready:true});
  let last;
  for(let i=0;i<4;i++){
    const drawn=await volcano(i,'draw');
    last=await volcano(i,'discard',{tile:drawn.hand.at(-1).id});
  }
  assert.equal(last.phase,'take');
  assert.equal(last.active,0);
  assert.equal(last.burn.length,1);
  assert.equal(last.burn[0].seat,0);
  assert.equal(last.ashes,1);
  assert.deepEqual(last.counts,[7,7,7,7]);
  const next=await volcano(0,'draw');
  const passed=await volcano(0,'discard',{tile:next.hand.at(-1).id});
  assert.equal(passed.active,1);
  assert.equal(passed.burn.length,1);
  assert.equal(passed.burn[0].seat,1);
  assert.equal(passed.ashes,2);
  assert.equal(last.counts.reduce((sum,n)=>sum+n,0)+last.remaining+last.river.length+last.ashes,currentGlyphs().length);
  const stall=four();
  useWall(4);
  await seat(stall,{name:'甲',mode:'isle',isle:'volcano'});
  for(let i=0;i<4;i++)await stall(i,'ready',{ready:true});
  for(let i=0;i<4;i++){
    const drawn=await stall(i,'draw');
    last=await stall(i,'discard',{tile:drawn.hand.at(-1).id});
  }
  assert.equal(last.phase,'ended');
  assert.equal(last.result,'流局');
  assert.equal(last.burn,null);
});
test('robots wear the cast, and each island changes the opening',async()=>{
  const cookies=[];let code,stage;
  async function req(op,data={},ok=true){
    const post=Boolean(op);
    const request=Readable.from(post?[Buffer.from(JSON.stringify({op,code,stage,...data}))]:[]);
    Object.assign(request,{url:post?'/api':'/api?code='+code,method:post?'POST':'GET',headers:{cookie:cookies[0]||'','content-type':'application/json'}});
    let result,status;
    await handle(request,{writeHead(n){status=n},end(text){result=JSON.parse(text)},setHeader(name,value){if(name==='set-cookie')cookies[0]=value.split(';')[0]}});
    assert.equal(status,ok?200:400,JSON.stringify(result));
    if(ok){code=result.code;stage=result.stage}
    return result
  }
  const classic=await req('solo',{name:'小明',role:'afei'});
  assert.deepEqual(classic.people.map(person=>person.role),['afei','qingxu','chengye','yinlv']);
  assert.deepEqual(classic.people.slice(1).map(person=>person.name),['青序','澄夜','银律']);
  code=undefined;stage=undefined;cookies.length=0;
  const volcano=await req('solo',{name:'小明',role:'afei',mode:'isle',isle:'volcano'});
  assert.equal(volcano.island,'volcano');
  assert.equal(volcano.heat,0);
  assert.equal(volcano.phase,'take');
  code=undefined;stage=undefined;cookies.length=0;
  const lie=await req('solo',{name:'小明',role:'afei',mode:'isle',isle:'lie'});
  assert.equal(lie.hand.some(tile=>tile.phantom),true);
  code=undefined;stage=undefined;cookies.length=0;
  const swap=await req('solo',{name:'小明',role:'afei',mode:'isle',isle:'swap'});
  assert.equal(swap.phase,'gift');
  assert.equal(swap.hand.length,7);
  code=undefined;stage=undefined;cookies.length=0;
  const night=await req('solo',{name:'小明',role:'afei',mode:'isle',isle:'night'});
  assert.equal(night.night,true);
  assert.equal(night.people[1].name,'匿名');
  assert.equal(night.people[1].role,'');
  assert.equal(night.people[0].name,'小明');
});
test('a lie can be caught and a swap keeps every hand the same size',async()=>{
  const tiles=currentGlyphs();
  const id=0;
  const rest=tiles.map((_,index)=>index).filter(index=>index!==id);
  const seat0=[id,...rest.splice(0,6)];
  const seat1=rest.splice(0,7),seat2=rest.splice(0,7),seat3=rest.splice(0,7);
  useDeal([...rest,...seat3,...seat2,...seat1,...seat0]);
  usePhantoms([id]);
  const req=four();
  await seat(req,{name:'甲',mode:'isle',isle:'lie'});
  for(let i=0;i<4;i++)await req(i,'ready',{ready:true});
  const hand=await req(0);
  const phantom=hand.hand.find(tile=>tile.id===id);
  assert.equal(phantom.phantom,true);
  assert.equal(phantom.real,tiles[id]);
  const drawn=await req(0,'draw');
  const bare=await req(0,'discard',{tile:id},false);
  assert.equal(bare.error,'先给这张幻影牌写一个伪装字');
  await req(0,'mask',{id,glyph:'龙'});
  await req(0,'propose',{ids:drawn.hand.map(tile=>tile.id)});
  await req(1,'vote',{yes:true});
  const doubt=await req(2,'vote',{yes:true});
  assert.equal(doubt.phase,'doubt');
  await req(1,'vote',{yes:true});
  await req(2,'vote',{yes:false});
  const caught=await req(3,'vote',{yes:false});
  assert.equal(caught.phase,'discard');
  assert.equal(caught.people[0].score,-2);
  assert.equal(caught.people[1].score,1);
  assert.match(caught.notice,/识破/);
  assert.equal(caught.verdict.mark,'cross');
  assert.equal(caught.reveal[0].fake,'龙');
  assert.equal(caught.reveal[0].real,tiles[id]);
  const swap=four();
  await seat(swap,{name:'甲',mode:'isle',isle:'swap'});
  for(let i=0;i<4;i++)await swap(i,'ready',{ready:true});
  const gift=await swap(0);
  assert.equal(gift.phase,'gift');
  assert.equal(gift.hand.length,7);
  const picked=await swap(0,'pick',{n:0});
  assert.ok(['trade','recast','blind'].includes(picked.ability));
  let done=picked;
  if(picked.ability==='trade')done=await swap(0,'swap',{to:1});
  else if(picked.ability==='recast')done=await swap(0,'recast',{ids:picked.hand.slice(0,2).map(tile=>tile.id)});
  else{
    await swap(0,'blind',{id:picked.hand[0].id});
    for(let i=1;i<4;i++){
      const cover=await swap(i);
      done=await swap(i,'cover',{id:cover.hand[0].id});
    }
  }
  assert.equal(done.phase,'take');
  assert.deepEqual(done.counts,[7,7,7,7]);
  assert.equal(done.counts.reduce((sum,n)=>sum+n,0)+done.remaining+done.river.length+done.ashes,currentGlyphs().length);
});
test('illusion uses the committed Chinese face for every voter and freezes it during a vote',async()=>{
  const ids=currentGlyphs().map((_,i)=>i);
  useDeal(ids); usePhantoms([ids.at(-1)]);
  const req=four();await seat(req,{name:'东',mode:'isle',isle:'lie'});
  for(let i=0;i<4;i++)await req(i,'ready',{ready:true});
  const drawn=await req(0,'draw'), tiles=drawn.hand.map(t=>t.id), id=tiles.find(t=>t===ids.at(-1));
  await req(0,'propose',{ids:tiles},false);
  await req(0,'mask',{id,glyph:'A'},false);
  await req(0,'mask',{id,glyph:'鲸'});
  await req(0,'propose',{ids:tiles});
  await req(0,'mask',{id,glyph:'虎'},false);
  for(let i=0;i<4;i++)assert.equal(Array.from((await req(i)).sentence)[tiles.indexOf(id)],'鲸');
});
test('a waiting room keeps the role until someone leaves for the menu',async()=>{
  const req=four();
  await req(0,'create',{name:'甲',wait:true,mode:'isle',isle:'plain'});
  for(let i=1;i<4;i++)await req(i,'join',{name:'友'+i});
  const guestMode=await req(1,'mode',{mode:'tour'},false);
  assert.equal(guestMode.error,'只有房主可以换模式');
  const guestStart=await req(1,'start',{},false);
  assert.equal(guestStart.error,'只有房主可以开始');
  for(let i=0;i<4;i++)await req(i,'role',{role:'afei'});
  for(let i=0;i<3;i++)await req(i,'ready',{ready:true});
  const holding=await req(3,'ready',{ready:true});
  assert.equal(holding.phase,'lobby');
  await req(0,'ready',{ready:false});
  const changed=await req(0,'role',{role:'qingxu'});
  assert.equal(changed.people[0].role,'qingxu');
  assert.equal(changed.people[0].locked,false);
  await req(0,'role',{role:'afei'});
  const shifted=await req(0,'mode',{mode:'isle',isle:'volcano'});
  assert.equal(shifted.mode,'isle');
  assert.equal(shifted.isle,'volcano');
  assert.equal(shifted.people[1].ready,false);
  assert.equal(shifted.people[1].role,'afei');
  assert.equal(shifted.people[0].role,'afei');
  for(let i=1;i<4;i++)await req(i,'ready',{ready:true});
  await req(0,'ready',{ready:true});
  const still=await req(0);
  assert.equal(still.phase,'lobby');
  const dealt=await req(0,'start');
  assert.equal(dealt.phase,'take');
  assert.equal(dealt.hand.length,7);
  assert.equal(dealt.people[0].role,'afei');
  assert.equal(dealt.people[0].locked,true);
  const twice=await req(0,'start',{},false);
  assert.equal(twice.error,'已经开局');
  const mid=await req(0,'role',{role:'yinlv'},false);
  assert.equal(mid.error,'开局后不能换人');
  const back=await req(0);
  assert.equal(back.people[0].role,'afei');
});
test('leaving the menu unlocks the next role, and a bot room waits for start',async()=>{
  const req=four();
  await req(0,'create',{name:'甲',wait:true});
  await req(0,'role',{role:'afei'});
  await req(0,'leave');
  const again=await req(0,'join',{name:'甲'});
  assert.equal(again.people[again.seat].role,'');
  const next=await req(0,'role',{role:'yinlv'});
  assert.equal(next.people[next.seat].role,'yinlv');
  const cookies=[];let code,stage;
  async function solo(op,data={},ok=true){
    const post=Boolean(op);
    const request=Readable.from(post?[Buffer.from(JSON.stringify({op,code,stage,...data}))]:[]);
    Object.assign(request,{url:post?'/api':'/api?code='+code,method:post?'POST':'GET',headers:{cookie:cookies[0]||'','content-type':'application/json'}});
    let result,status;
    await handle(request,{writeHead(n){status=n},end(text){result=JSON.parse(text)},setHeader(name,value){if(name==='set-cookie')cookies[0]=value.split(';')[0]}});
    assert.equal(status,ok?200:400,JSON.stringify(result));
    if(ok){code=result.code;stage=result.stage}
    return result
  }
  const lobby=await solo('solo',{name:'小明',wait:true,mode:'isle',isle:'plain'});
  assert.equal(lobby.phase,'lobby');
  assert.equal(lobby.people.filter(p=>p.bot).length,3);
  assert.equal(lobby.people.filter(p=>p.bot&&p.role&&p.ready).length,3);
  await solo('start',{},false);
  await solo('role',{role:'chengye'});
  await solo('ready',{ready:true});
  const play=await solo('start');
  assert.equal(play.phase,'take');
  assert.equal(play.people[0].role,'chengye');
  assert.equal(play.people[0].locked,true);
  const replay=await solo('start',{},false);
  assert.equal(replay.error,'已经开局');
});
