const crypto=require('node:crypto'),rooms=new Map();
const send=(res,s,d)=>{res.writeHead(s,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(d))};
const {course,stageSeconds,hazardPattern}=require('./dist/course.js');
function plan(seed){
 let n=seed;
 const rnd=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
 const events=[];
 for(const [index,stage] of course.entries()){
  const start=index*stageSeconds;
  for(let t=2;t<stageSeconds-3;t+=stage.interval){
   const hazards=hazardPattern(stage,rnd);
   for(const hazard of hazards)events.push({at:start+t,kind:'obstacle',...hazard,type:stage.type,variant:Math.floor(rnd()*3)});
   for(let i=0;i<6;i++)events.push({at:start+t,kind:'coin',offset:-60+i*48,y:416-(hazards[0].h>100?190:125)-Math.sin(i/5*Math.PI)*25,type:i===3?'star':'normal'});
  }
  for(let t=1;t<stageSeconds-2;t+=2.5)for(let i=0;i<5;i++)events.push({at:start+t,kind:'coin',offset:i*48,y:370,type:'normal'});
  for(let t=6;t<stageSeconds-4;t+=8)events.push({at:start+t,kind:'coin',y:290,type:['shield','magnet','heart'][Math.floor(rnd()*3)]});
  events.push({at:start+10,kind:'coin',y:290,type:'special'});
 }
 return events.sort((a,b)=>a.at-b.at);
}
const player=name=>({id:crypto.randomUUID(),token:crypto.randomBytes(24).toString('hex'),name:String(name||'모험가').trim().slice(0,12)||'모험가',score:0,y:416,jumps:0,boost:0,hearts:3,done:false,seen:Date.now()});
const view=r=>({code:r.code,status:r.status,startAt:r.startAt,now:Date.now(),winner:r.winner,reason:r.reason,players:r.players.map(({seen,token,...p})=>({...p,connected:Date.now()-seen<6000}))});
module.exports=async(req,res)=>{try{if(req.method!=='POST')return send(res,405,{error:'POST required'});let raw='';for await(const c of req){raw+=c;if(raw.length>10000)return send(res,413,{error:'요청 크기 초과'})}let b;try{b=JSON.parse(raw||'{}')}catch{return send(res,400,{error:'잘못된 요청'})}const action=req.url.split('?')[0].split('/').pop();if(action==='create'){if(rooms.size>=200)return send(res,503,{error:'현재 방이 많습니다. 잠시 후 다시 시도하세요.'});let code;do{code=crypto.randomBytes(3).toString('hex').toUpperCase()}while(rooms.has(code));const p=player(b.name),r={code,players:[p],status:'waiting',created:Date.now(),events:plan(crypto.randomBytes(4).readUInt32LE())};rooms.set(code,r);return send(res,200,{id:p.id,token:p.token,...view(r)})}
const r=rooms.get(String(b.code||'').toUpperCase());if(!r)return send(res,404,{error:'방을 찾을 수 없습니다.'});if(action==='join'){if(r.status!=='waiting'||r.players.length>=2)return send(res,409,{error:'가득 찼거나 시작한 방입니다.'});const p=player(b.name);r.players.push(p);return send(res,200,{id:p.id,token:p.token,...view(r)})}const p=r.players.find(p=>p.id===b.id&&p.token===b.token);if(!p)return send(res,403,{error:'입장 정보 오류'});p.seen=Date.now();if(action==='leave'){r.status='closed';r.reason='참가자가 방을 나갔습니다.'}else if(action==='start'){if(p!==r.players[0]||r.players.length!==2||r.status!=='waiting'||r.players.some(p=>Date.now()-p.seen>6000))return send(res,409,{error:'두 명 접속 후 방장이 시작하세요.'});r.startAt=Date.now()+3000;r.status='running'}else if(action==='tick'&&b.player&&r.status==='running'&&Date.now()>=r.startAt&&!p.done){const v=b.player||{};if(Number.isFinite(v.score))p.score=Math.max(p.score,Math.min(1000000,Math.floor(v.score)));if(Number.isFinite(v.y))p.y=Math.max(90,Math.min(416,v.y));p.jumps=Math.max(0,Math.min(2,Number(v.jumps)||0));p.boost=Math.max(0,Math.min(5,Number(v.boost)||0));p.hearts=Math.max(0,Math.min(3,Number(v.hearts)||0));if(v.pose){const q=v.pose,clamp=(n,a,b,f)=>Number.isFinite(n)?Math.max(a,Math.min(b,n)):f;p.pose={frame:Math.floor(clamp(q.frame,0,5,0)),sx:clamp(q.sx,.6,1.5,1),sy:clamp(q.sy,.6,1.5,1),rot:clamp(q.rot,-7,7,0),ox:clamp(q.ox,-20,20,0),oy:clamp(q.oy,-20,20,0)}}p.done=v.done===true;p.clear=v.clear===true}
if(r.status==='running'&&Date.now()>r.startAt+6000&&r.players.some(p=>Date.now()-p.seen>8000)){r.status='closed';r.reason='상대방 연결이 끊어졌습니다.'}if(r.status==='running'&&(r.players.every(p=>p.done)||Date.now()>r.startAt+125000)){r.status='finished';const[a,c]=r.players;r.winner=a.score===c.score?'draw':a.score>c.score?a.id:c.id}return send(res,200,{...view(r),...(b.needPlan?{events:r.events}:{})})}catch{send(res,500,{error:'서버 요청 처리 실패'})}};
setInterval(()=>{for(const[k,r]of rooms)if(Date.now()-r.created>1800000)rooms.delete(k)},60000).unref();
