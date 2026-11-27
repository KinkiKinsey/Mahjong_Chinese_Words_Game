import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {handle} from './server.js';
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
   assert.equal(s.counts.reduce((a,b)=>a+b,0)+s.remaining+s.river.length,128);
   await req(round,'draw',{},false);
   const tile=s.hand[0];await req(round,'discard',{tile:tile.id});
   const author=(round+1)%4;
   s=await req(author,'claim');assert(s.hand.some(x=>x.id===tile.id));
   assert.equal(s.counts.reduce((a,b)=>a+b,0)+s.remaining+s.river.length,128);
   await req(author,'discard',{tile:tile.id},false);
   const other=await req(round);assert.equal(other.hand.length,7);assert.equal(other.blocked,null);assert(!('hands' in other));
   assert.equal(other.hand.some(x=>x.id===tile.id),false);
   assert.equal(other.counts[author],8);
   assert.equal(other.counts[other.seat],7);
   assert.equal(other.counts.reduce((a,b)=>a+b,0)+other.remaining+other.river.length,128);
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
 assert.equal(s.counts.reduce((a,b)=>a+b,0)+s.remaining+s.river.length,128);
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
  assert.match(home.body,/three\.module\.js/);
  const three=await get('/three.module.js');
  assert.equal(three.status,200);
  assert.match(three.body,/REVISION = '170'/);
});
