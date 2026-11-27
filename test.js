import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Readable} from 'node:stream';
import {currentGlyphs, dropWords, handle, useDeal, useLexiconFile} from './server.js';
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
   await req(author,'discard',{tile:tile.id},false);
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
 assert.equal(s.phase,'vote');
 assert.equal(s.people[s.active].bot,true);
 assert.equal(s.sentence.length,8);
 const winner=s.active;
 s=await req('vote',{yes:false});
 assert.equal(s.people[winner].score,0);
 assert.equal(s.phase,'take');
 assert.equal(s.seat,s.active);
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
  assert.match(home.body,/创建好友房/);
  assert.match(home.body,/申请胡牌/);
  assert.match(home.body,/发表情/);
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
  assert.match(home.body,/随牌局切换/);
  const clip=await get('/audio/lantern.wav');
  assert.equal(clip.status,200);
  assert.equal(clip.type,'audio/wav');
  const sound=await get('/table-audio.js');
  assert.equal(sound.status,200);
  assert.match(sound.body,/showdown/);
});
