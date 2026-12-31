import{load,save,onBack,close,boot}from'./platform.js';
import{adTurn,showAd,preloadAd}from'./ads.js';
import{canRank,openRank,sendRank}from'./rank.js';

const $=i=>document.getElementById(i),R=n=>Math.floor(Math.random()*n),pick=a=>a[R(a.length)],TAU=Math.PI*2;
const W=9,H=12,GW=W+.5,GH=H*.925+.275,TIME=60,STAR=9,SPIKE=8,SAFE=50,SPIKES=3,MAX=26,TOTAL=300,SLACK=.3,TIGHT=.42; // TIGHT: 줄이 떨리기 시작하는 지점
const STEP=[[12,3,'싹쓸이!'],[8,2,'콰광!'],[5,1,'펑!']]; // [묶은 개수, 덤 배수, 이름]
const step=n=>STEP.find(a=>n>=a[0])||[0,0,''];
const BAND=.32,TANK=40,FILL=.8,LEAST=7.5; // 고무줄 총량, 초당 회복량, 바닥나도 언제나 쓸 수 있는 길이(칸)
const need=k=>k+4.5; // k개를 넉넉히 두를 수 있는 길이. 고무줄이 모자랄 때 n개를 묶으면 다음에 n+1개를 묶을 만큼은 채워 준다
const back=n=>n>=8?1:n>=5?.6:n===4?.3:n===3?.2:n===2?.1:0; // 묶은 개수별로 돌려받는 비율 (12개부터는 가득 채움)
// MAX: 고무줄 한계 길이(칸)
const COL=['#ff5147','#36a4ff','#ffc928','#3ecf6e','#c77dff'],DARK=['#a81f1f','#1257a6','#b07400','#127a3a','#7130b0'];
COL[SPIKE]='#a59db8';DARK[SPIKE]='#3a3150'; // 가시 젤리: SAFE개를 없앤 뒤부터, 한 화면에 SPIKES개까지
const cv=$('c'),gx=cv.getContext('2d'),hc=$('hc'),hx2=hc.getContext('2d');let x=gx;let S=50,DPR=1; // S: 한 칸 크기
let it=[],path=null,len=0,fx=[],pool=0,gone=0,shown=TOTAL,left=TIME,run=false,over=false,most=0,pops=0,best=null,shake=0,last=0,ptr=null,demo=0,ac;
let calm=matchMedia('(prefers-reduced-motion:reduce)').matches,mute=false;
// 기록과 설정은 platform.js 의 저장소를 쓴다
let paused=false,plays=0;
const px=(r,c)=>.5+c+(r%2?.5:0)+.0,py=r=>.6+r*.925,say=t=>$('msg').textContent=t;
function beep(f,d=.12,to=f,type='triangle',at=0,v=.07){if(mute||quiet)return;try{ac=ac||new(window.AudioContext||webkitAudioContext)();ac.resume();const t=ac.currentTime+at,o=ac.createOscillator(),a=ac.createGain();o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(to,t+d);a.gain.setValueAtTime(v,t);a.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(a).connect(ac.destination);o.start(t);o.stop(t+d)}catch(e){}}
// ---- 음악: 직접 만든 16마디 반복곡. 효과음과 같은 라장조, 가장 높은 음도 라(440Hz)라서 귀가 편하다
const CH={D:[38,57,62,66],B:[35,59,62,66],G:[43,59,62,67],A:[33,57,61,64],F:[42,57,61,66]};
const SONG=[['D','62..66..69.66..64..62.'],['B','59..62..66.64...62...'],['G','62..64..67.66.64.62.59.'],['A','64..64..61.57...61..64.'],['D','62..66..69.66..64..62.'],['B','59..62..66.64...62...'],['G','62..64..67.66.64.62.64.'],['A','61..64..61.62.......'],['G','67.67...66.64...62...'],['A','64.64...66.64...61...'],['F','66..66..64.61..57....'],['B','59...62.64.66...64...'],['G','62..59..62.64...66...'],['A','64..61..64.66...64...'],['D','66..62..57.62.......'],['D','62...57.62...........']].map(([c,m])=>{const N=Array(16).fill(0);let i=0,p=0;while(i<m.length&&p<16){if(m[i]==='.'){p++;i++}else{N[p++]=+m.slice(i,i+2);i+=2}}return{c:CH[c],N}});
const hz=m=>440*2**((m-69)/12);
let bgm=true,band0=null,nextAt=0,beatN=0,hiss=null;
function voice(A,out,t,f,d,v,type='sine',to=f){const o=A.createOscillator(),g=A.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(to!==f)o.frequency.exponentialRampToValueAtTime(to,t+d*.6);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g).connect(out);o.start(t);o.stop(t+d+.02)}
function puff(A,out,t,f,d,v){if(!hiss||hiss.sampleRate!==A.sampleRate){hiss=A.createBuffer(1,A.sampleRate*.2,A.sampleRate);const b=hiss.getChannelData(0);for(let i=0;i<b.length;i++)b[i]=Math.random()*2-1}const s=A.createBufferSource(),q=A.createBiquadFilter(),g=A.createGain();s.buffer=hiss;q.type='bandpass';q.frequency.value=f;q.Q.value=.9;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);s.connect(q).connect(g).connect(out);s.start(t);s.stop(t+d)}
// 한 박의 1/4씩 연주한다. full: 게임 중에는 북과 베이스가 모두 나온다
function step16(A,out,t,n,full){
  const bar=SONG[(n>>4)%16],i=n%16,[b,...c]=bar.c,m=bar.N[i];
  const w={0:0,3:0,6:7,8:0,11:12,14:7}[i];if(w!==undefined&&(full||i%8===0)){voice(A,out,t,hz(b+12+w),.26,.16,'triangle');voice(A,out,t,hz(b+w),.3,.11)}
  if(i%4===2)c.forEach(k=>voice(A,out,t,hz(k),.13,full?.045:.03,'triangle'));
  if(m){voice(A,out,t,hz(m),.34,.17);voice(A,out,t,hz(m)*2,.09,.035);voice(A,out,t,hz(m-12),.2,.06,'triangle')}
  if(full){if(i%4===0)voice(A,out,t,135,.17,.22,'sine',52);if(i===4||i===12)puff(A,out,t,1100,.11,.16);if(i%2===0)puff(A,out,t,2200,.035,i%4===2?.05:.025)}
}
function hall(A){const g=A.createGain(),q=A.createBiquadFilter();q.type='lowpass';q.frequency.value=2400;g.gain.value=.8;g.connect(q).connect(A.destination);return g}
function play(){
  if(!bgm||mute||document.hidden||!ac||quiet||ac.state!=='running'){if(band0)band0.gain.setTargetAtTime(0,ac.currentTime,.03);nextAt=0;return}
  if(!band0)band0=hall(ac);const now=ac.currentTime,full=run&&!over;band0.gain.setTargetAtTime(over?.35:.8,now,.08);if(!nextAt||nextAt<now)nextAt=now+.06;
  while(nextAt<now+.3){step16(ac,band0,nextAt,beatN++,full);nextAt+=60/(full&&left<10?140:118)/4} // 마지막 10초에는 빨라진다
}
setInterval(play,90);
for(const n of['pointerup','keydown'])addEventListener(n,()=>{if(mute||quiet||!bgm)return;try{ac=ac||new(window.AudioContext||webkitAudioContext)();if(ac.state!=='running')ac.resume();play()}catch(e){}});
const SC=[0,2,4,7,9],note=i=>294*2**((SC[i%5]+12*Math.min(3,Math.floor(i/5)))/12);
// ---- 판: 새 젤리는 아래 이웃과 같은 색이 되기 쉬워 덩어리가 생긴다
const near=(r,c)=>it.find(p=>p.r===r&&p.c===c);
function color(r,c){
  const n=4;
  if(gone>=SAFE&&pool>8&&Math.random()<.07&&it.filter(p=>p.k===SPIKE).length<SPIKES)return SPIKE;
  if(Math.random()<.42){const q=[near(r+1,c),near(r+1,c+(r%2?1:-1)),near(r,c-1)].filter(p=>p&&p.k<n);if(q.length)return pick(q).k}
  return R(n);
}
function settle(){
  const top=[];for(let c=0;c<W;c++){let r=H-1;it.filter(p=>p.c===c).sort((a,b)=>b.r-a.r).forEach(p=>{p.r=r--});top[c]=r}
  const cnt=Array(W).fill(0);while(pool>0){const m=Math.max(...top);if(m<0)break;const c=pick(top.map((v,i)=>i).filter(i=>top[i]===m)),r0=top[c]--;pool--;it.push({r:r0,c,k:color(r0,c),x:px(r0,c),y:-.8-cnt[c]++*.95,vy:0,w:0,b:R(400)/100,q:0})}
  if(!pool)it.forEach(p=>{if(p.k===SPIKE){p.k=R(4);p.q=1}}); // 마지막에는 가시가 보통 젤리로 변한다
}
// ---- 고무줄 판정
function inside(p,P){let o=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)o=!o}return o}
// 후한 판정: 줄에 걸친 젤리는 같은 색이면 넣어 주고, 다른 색이면 못 본 척한다
function edge(p,P){let d=1e9;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j],L=(b.x-a.x)**2+(b.y-a.y)**2||1e-9,s=Math.max(0,Math.min(1,((p.x-a.x)*(b.x-a.x)+(p.y-a.y)*(b.y-a.y))/L));d=Math.min(d,Math.hypot(p.x-a.x-(b.x-a.x)*s,p.y-a.y-(b.y-a.y)*s))}return d}
function grab(P){
  if(P.length<4)return{s:[],k:STAR,bad:[]};const A=[],B=[];
  for(const p of it){const q={x:px(p.r,p.c),y:py(p.r)},i=inside(q,P),d=edge(q,P);if(i&&d>SLACK)A.push(p);else if(i||d<SLACK)B.push([p,i])}
  const v={};A.forEach(p=>p.k<SPIKE&&(v[p.k]=(v[p.k]||0)+3));if(!Object.keys(v).length)B.forEach(([p,i])=>p.k<SPIKE&&i&&(v[p.k]=(v[p.k]||0)+1));
  const ks=Object.keys(v).sort((a,b)=>v[b]-v[a]),k=ks.length?+ks[0]:STAR,bad=A.filter(p=>p.k!==STAR&&p.k!==k);
  return{s:A.concat(B.filter(([p,i])=>p.k===k||p.k===STAR&&i).map(b=>b[0])),k,bad};
}
function hull(P){P=P.slice().sort((a,b)=>a.x-b.x||a.y-b.y);const f=Q=>{const h=[];for(const p of Q){while(h.length>1&&(h[h.length-1].x-h[h.length-2].x)*(p.y-h[h.length-2].y)-(h[h.length-1].y-h[h.length-2].y)*(p.x-h[h.length-2].x)<=0)h.pop();h.push(p)}h.pop();return h};return f(P).concat(f(P.reverse()))}
// ---- 고무줄 물리: 줄 위의 점마다 옆으로 떨리는 파동을 계산한다 (판정은 손가락이 그린 길 그대로)
let met=false,tank=TANK,lack=false,off=[],vel=[],vis=[],creak=0;
function resample(P,g){const o=[P[0]];let rest=g;for(let i=1;i<P.length;i++){let a=P[i-1];const b=P[i];let d=Math.hypot(b.x-a.x,b.y-a.y);while(d>=rest&&d>0){const u=rest/d;a={x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u};o.push(a);d-=rest;rest=g}rest-=d}o.push(P[P.length-1]);return o}
function strum(dt){
  const Q=resample(path,.25),n=Q.length,T=Math.min(1,len/MAX);while(off.length<n){off.push(0);vel.push(0)}off.length=vel.length=n;
  if(!calm){if(T>TIGHT)for(let i=2;i<n-2;i+=5)vel[i]+=(Math.random()-.5)*(T-TIGHT)*5;
    for(let k=0;k<4;k++){const h=dt/4;for(let i=1;i<n-1;i++)vel[i]+=((off[i-1]-2*off[i]+off[i+1])*(900+T*1500)-off[i]*60-vel[i]*5)*h;for(let i=1;i<n-1;i++)off[i]=Math.max(-.2,Math.min(.2,off[i]+vel[i]*h))}}
  vis=Q.map((q,i)=>{const m=Math.min(3,i,n-1-i);let X=0,Y=0;for(let j=i-m;j<=i+m;j++){X+=Q[j].x;Y+=Q[j].y}X/=2*m+1;Y/=2*m+1;const a=Q[Math.max(0,i-1)],b=Q[Math.min(n-1,i+1)],l=Math.hypot(b.x-a.x,b.y-a.y)||1;return{x:X-(b.y-a.y)/l*off[i],y:Y+(b.x-a.x)/l*off[i]}});
}
// 줄에 닿은 젤리는 밀려난다
function press(p){let d=.52,X=0,Y=0;for(const q of vis){const e=Math.hypot(p.x-q.x,p.y-q.y);if(e<d){d=e;X=p.x-q.x;Y=p.y-q.y}}const l=Math.hypot(X,Y);return l>.02?[X/l*(.52-d)*.45,Y/l*(.52-d)*.45]:[0,0]}
// 5개 이상 묶으면, 묶음에서 가까운 순서대로 색에 상관없이 함께 터진다
function extra(g){const n=g.s.length,m=step(n)[1]*n;if(!m||g.bad.length)return[];const A=g.s.map(p=>[px(p.r,p.c),py(p.r)]),cx=A.reduce((a,b)=>a+b[0],0)/n,cy=A.reduce((a,b)=>a+b[1],0)/n;
  return it.filter(p=>!g.s.includes(p)).map(p=>{const X=px(p.r,p.c),Y=py(p.r);return[Math.min(...A.map(a=>Math.hypot(a[0]-X,a[1]-Y)))+Math.hypot(X-cx,Y-cy)*.12-(p.k===SPIKE?.7:0),p]}).sort((a,b)=>a[0]-b[0]).slice(0,m).map(a=>a[1])}
function twang(f,v=.09,d=.45){if(mute||quiet)return;try{ac=ac||new(window.AudioContext||webkitAudioContext)();const t=ac.currentTime,o=ac.createOscillator(),l=ac.createOscillator(),lg=ac.createGain(),a=ac.createGain(),q=ac.createBiquadFilter();o.type='sawtooth';o.frequency.setValueAtTime(f*1.7,t);o.frequency.exponentialRampToValueAtTime(f,t+.07);l.frequency.value=24;lg.gain.setValueAtTime(f*.16,t);lg.gain.exponentialRampToValueAtTime(1,t+d);q.type='lowpass';q.frequency.setValueAtTime(2600,t);q.frequency.exponentialRampToValueAtTime(300,t+d);a.gain.setValueAtTime(v,t);a.gain.exponentialRampToValueAtTime(.001,t+d);l.connect(lg).connect(o.frequency);o.connect(q).connect(a).connect(ac.destination);o.start(t);l.start(t);o.stop(t+d);l.stop(t+d)}catch(e){}}
let cur={s:[],k:STAR,bad:[],ex:[]};
function measure(){let l=0;for(let i=1;i<path.length;i++)l+=Math.hypot(path[i].x-path[i-1].x,path[i].y-path[i-1].y);const a=path[0],b=path[path.length-1];return l+Math.hypot(a.x-b.x,a.y-b.y)*.5}
function pos(e){const r=cv.getBoundingClientRect();return{x:Math.max(.05,Math.min(GW-.05,(e.clientX-r.left)/r.width*GW)),y:Math.max(.05,Math.min(GH-.05,(e.clientY-r.top)/r.height*GH))}}
let want=false;const busy=()=>fx.some(f=>f.type==='band');
cv.onpointerdown=e=>{if(over||path||paused)return;e.preventDefault();want=true;begin(e)};
function begin(e){if(busy()||over)return;want=false;try{cv.setPointerCapture(e.pointerId)}catch(_){}ptr=pos(e);path=[ptr];len=0;cur={s:[],k:STAR,bad:[],ex:[]};off=[];vel=[];vis=[];creak=0;demo=-1;if(!run&&!over){run=true;say('5개 이상 묶으면 주변까지 펑!')}beep(180,.08,240,'sine')}
cv.onpointermove=e=>{
  ptr=pos(e);if(!path&&want)begin(e);if(!path)return;lack=false;for(const v of(e.getCoalescedEvents?.()||[]).concat(e)){const p=pos(v),q=path[path.length-1];if(len+Math.hypot(p.x-q.x,p.y-q.y)>Math.max(tank,LEAST)){lack=true;break}if(Math.hypot(p.x-q.x,p.y-q.y)>.08){const o=path[path.length-2];path.push(p);const n=vel.length;if(o&&n>8){const X=q.x-o.x,Y=q.y-o.y,l=Math.hypot(X,Y)||1,side=((p.x-q.x)*-Y+(p.y-q.y)*X)/l;for(let i=2;i<8;i++)vel[n-i]+=side*9}len=measure()}}
  len=measure();const n=cur.s.length,b=cur.bad.length;cur=grab(path);cur.ex=extra(cur);const T=len/MAX;if(T>creak+.06){creak=T;beep(110+T*420,.06,140+T*560,'sawtooth',0,.018)}
  if(step(cur.s.length)[1]>step(n)[1]&&!cur.bad.length){const k=step(cur.s.length)[1];beep(300*k,.1,600*k,'square',0,.045);beep(450*k,.16,900*k,'square',.07,.045);try{navigator.vibrate?.(15*k)}catch(_){}}
  if(cur.bad.length&&!b)beep(150,.12,120,'square',0,.04);else if(cur.s.length>n&&!cur.bad.length)beep(note(cur.s.length-1),.1);
  if(len>MAX)snap('너무 늘어나서 끊어졌어요!');
};
cv.onpointerup=cv.onpointercancel=()=>{want=false;if(!path)return;cur=grab(path);cur.ex=extra(cur);if(cur.bad.length)return snap(prick()?'가시에 찔려서 끊어졌어요!':'다른 색이 섞여서 튕겨 나갔어요!');if(!cur.s.length){path=null;return}pop()};
const prick=()=>cur.bad.some(p=>p.k===SPIKE);
function kick(e,c){e.classList.remove(c);void e.offsetWidth;e.classList.add(c)}
function snap(t){tank=Math.max(0,tank-len*.5);cur.bad.forEach(p=>p.w=1);if(!calm&&vis.length>3){const T=len/MAX,m=vis.length>>1;fx.push({t:0,d:.75,type:'rope',P:vis.map((q,i)=>{const a=vis[Math.max(0,i-1)],b=vis[Math.min(vis.length-1,i+1)],e=(i<m?1:-1)*(1-Math.abs(i-m)/m);return{x:q.x,y:q.y,vx:(a.x-b.x)*e*(14+T*22)+(Math.random()-.5)*3,vy:(a.y-b.y)*e*(14+T*22)-2-Math.random()*3}}),m})}path=null;shake=.25;say(t);twang(95,.12,.35)}
function pop(){
  const T=Math.min(1,len/MAX),ex=cur.ex||[],s=cur.s,n=s.length,sp=step(n),k=cur.k===STAR?0:cur.k,mx=s.reduce((a,p)=>a+p.x,0)/n,my=s.reduce((a,p)=>a+p.y,0)/n;let H0=n>2?hull(s.map(p=>({x:p.x,y:p.y}))):s.map(p=>({x:p.x,y:p.y}));if(H0.length<1)H0=[{x:mx,y:my}];
  const all=n+ex.length;pops++;gone+=all;if(sp[1]>2)tank=TANK;else tank=Math.max(0,tank-len*(1-back(n))); const up=n>2&&tank<need(n+1);if(up)tank=need(n+1);
  if(n>1)kick(document.querySelector('.band'),'gain');most=Math.max(most,all);it=it.filter(p=>!s.includes(p)&&!ex.includes(p));const rest=TOTAL-gone;fx.push({t:0,d:calm?.05:BAND,type:'band',P:vis.length>3?vis:path,H:H0,s,x:mx,y:my,k,n,T,ex,sp,all});path=null;
  twang(150+T*170,.07+T*.05);if(!rest)return finish(true);
  say(rest<=15?`${rest}개만 더!`:ex.some(p=>p.k===SPIKE)?'가시까지 날려 버렸어요!':up?`${n}개 성공! 다음은 ${n+1}개까지 묶을 수 있어요`:sp[1]?sp[1]>2?'싹쓸이! 고무줄이 가득 찼어요':sp[1]>1?`${all}개 콰광! 고무줄을 돌려받았어요`:`${n}개 묶어서 ${all}개가 터졌어요!`:n===4?'하나만 더 묶었으면 폭발!':tank<LEAST?'고무줄이 얼마 없어요. 크게 묶으면 돌려받아요!':'5개부터는 주변까지 터져요');
}
// 남은 젤리가 모두 다른 색이면 같은 색으로 바꿔, 마지막 한 번에 묶을 수 있게 한다
function reroll(){
  if(pool||it.length<2)return;const c={};let star=0;it.forEach(p=>p.k===STAR?star++:c[p.k]=(c[p.k]||0)+1);if(star+Math.max(0,...Object.values(c))>1)return;
  tank=TANK;const k=pick(it).k;it.forEach((p,i)=>{p.k=k;p.q=1;beep(note(i+4),.18,note(i+4),'triangle',.15+i*.08)});fx.push({t:-.15,d:1.1,type:'txt',x:GW/2,y:GH*.4,s:'색깔 변신!',z:1.1,c:'#ffd23c'});say('모두 같은 색이 됐어요. 한 번에 묶으세요!');
}
function burst(f){
  const n=f.n,k=f.sp[1];if(!over){settle();reroll();if(!met&&it.some(p=>p.k===SPIKE)){met=true;say('가시다! 옆에서 5개를 터뜨려 날리세요');beep(200,.25,120,'square',.1,.04)}}shake=Math.max(shake,calm?0:[.1,.3,.5,.8][k]);
  for(let i=0;i<Math.min(12,f.all);i++)beep(note(i+k*3),.16,note(i+k*3),'triangle',i*.03);beep(120-k*18,.2+k*.18,38,'sine',0,.13+k*.05);if(k)beep(700,.12+k*.08,60,'sawtooth',0,.03+k*.015);try{navigator.vibrate?.([10,40,70,120][k])}catch(e){}
  if(!calm){
    fx.push({t:0,d:.85,type:'loop',x:f.x,y:f.y,vx:(Math.random()-.5)*7,vy:-8-k*2,a:Math.random()*3,z:.55+n*.03});
    const bit=(X,Y,c,v)=>{const a=Math.random()*TAU,w=v*(.4+Math.random());fx.push({t:0,d:.45+Math.random()*.5,type:'bit',x:X,y:Y,vx:Math.cos(a)*w,vy:Math.sin(a)*w-2,c,z:.1+Math.random()*.2})};
    for(let i=0;i<10+n*4;i++)bit(f.x,f.y,Math.random()<.2?'#fff':COL[f.k],4+k*4);
    for(const p of f.ex)for(let i=0;i<5;i++)bit(p.x,p.y,p.k===STAR?'#fff':COL[p.k],4);
    for(let i=0;i<=k;i++)fx.push({t:-i*.07,d:.4+k*.06,type:'ring',x:f.x,y:f.y,c:i%2?'#fff':COL[f.k],z:1+n*.12+k*1.5});
    if(k>1)fx.push({t:0,d:.18,type:'flash'});
  }
  fx.push({t:0,d:.8+k*.12,type:'txt',x:f.x,y:Math.max(1,Math.min(GH-1.6,f.y)),s:k?f.sp[2]:n+'개',s2:k?`${n}개 묶어 ${f.all}개!`:'',z:[.8,1.15,1.5,1.9][k],c:k>2?'#ffd23c':'#fff'});
}
// ---- 그리기
function jelly(p,X,Y,z,mood){
  const k=p.k,r=.4*z;x.save();x.translate(X,Y);if(mood===3&&!calm)x.translate(Math.sin(last*.06+p.b*9)*.035,0);if(p.w>0)x.translate(Math.sin(p.w*40)*.09*p.w,0);if(p.q>0)x.scale(1+p.q*.25,1-p.q*.2);
  x.beginPath();
  if(k===STAR){for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,q=r*(i%2?.62:1.12);x.lineTo(Math.cos(a)*q,Math.sin(a)*q)}x.closePath()}
  else if(k===SPIKE){for(let i=0;i<20;i++){const a=i*TAU/20-Math.PI/2,q=r*(i%2?.8:1.3);x.lineTo(Math.cos(a)*q,Math.sin(a)*q)}x.closePath()}
  else if(k===0)x.arc(0,0,r,0,TAU);
  else if(k===1)x.roundRect(-r*.92,-r*.92,r*1.84,r*1.84,r*.42);
  else if(k===2){x.moveTo(0,-r*.88);x.lineTo(r*.92,r*.72);x.lineTo(-r*.92,r*.72);x.closePath()}
  else if(k===3){for(let i=0;i<6;i++)x.lineTo(Math.cos(i*TAU/6)*r*1.02,Math.sin(i*TAU/6)*r*1.02);x.closePath()}
  else{x.moveTo(0,-r*1.12);x.lineTo(r*1.05,0);x.lineTo(0,r*1.12);x.lineTo(-r*1.05,0);x.closePath()}
  const c=k===STAR?'#fff':COL[k];x.lineJoin='round';x.lineWidth=(k===SPIKE?.03:.14)*z;x.strokeStyle=x.fillStyle=c;x.stroke();x.fill();
  if(mood===1){x.lineWidth=.06;x.strokeStyle='#fff';x.stroke()}else if(mood===3){x.lineWidth=.06;x.strokeStyle='#fff';x.setLineDash([.12,.1]);x.stroke();x.setLineDash([])}
  x.fillStyle='#ffffff70';x.beginPath();x.ellipse(-r*.32,-r*(k===2?.1:.5),r*.2,r*.11,-.6,0,TAU);x.fill();
  const ey=k===2?r*.2:-r*.02,d=k===STAR?'#5a4a7a':DARK[k];let lx=0,ly=0;if(ptr){const a=Math.atan2(ptr.y-Y,ptr.x-X);lx=Math.cos(a)*r*.09;ly=Math.sin(a)*r*.09}
  const blink=(last/1000+p.b)%4<.12;x.fillStyle='#fff';for(const s of[-1,1]){x.beginPath();x.ellipse(s*r*.33,ey,r*.21,blink?r*.03:r*.24,0,0,TAU);x.fill()}
  if(!blink){x.fillStyle='#25104a';for(const s of[-1,1]){x.beginPath();x.arc(s*r*.33+lx,ey+ly,r*.12,0,TAU);x.fill()}}
  x.strokeStyle=x.fillStyle=d;x.lineWidth=r*.11;x.lineCap='round';if(k===SPIKE){x.beginPath();for(const s of[-1,1]){x.moveTo(s*r*.6,ey-r*.42);x.lineTo(s*r*.14,ey-r*.2)}x.stroke();if(!mood)mood=2}x.beginPath();
  if(mood===1){x.arc(0,ey+r*.32,r*.17,0,Math.PI);x.fill()}else if(mood===3){x.ellipse(0,ey+r*.42,r*.13,r*.17,0,0,TAU);x.fill()}else if(mood===2){x.arc(0,ey+r*.56,r*.15,Math.PI*1.15,Math.PI*1.85);x.stroke()}else{x.arc(0,ey+r*.27,r*.14,.3,Math.PI-.3);x.stroke()}
  x.restore();
}
function trace(P,close){x.beginPath();x.moveTo(P[0].x,P[0].y);for(let i=1;i<P.length-1;i++)x.quadraticCurveTo(P[i].x,P[i].y,(P[i].x+P[i+1].x)/2,(P[i].y+P[i+1].y)/2);const l=P[P.length-1];x.lineTo(l.x,l.y);if(close)x.closePath()}
function text(s,X,Y,z,c,V=GW){z*=V/7.5;x.font=`${z}px Jua,sans-serif`;const m=x.measureText(s).width/2+z*.15;X=Math.max(m,Math.min(V-m,X));x.textAlign='center';x.textBaseline='middle';x.lineJoin='round';x.lineWidth=z*.24;x.strokeStyle='#25104a';x.strokeText(s,X,Y);x.fillStyle=c;x.fillText(s,X,Y)}
const eo=t=>1-(1-t)**3;
// 메인 화면 시범: 단계(펑, 콰광, 싹쓸이)마다 실제 규칙과 같은 수만큼 터지는 판을 만들어 되풀이한다
// [가로 칸, 세로 줄, {줄: [빨간 젤리 첫 칸, 끝 칸]}]
const HOME=[[7,5,{1:[2,3],2:[2,4]}],[7,5,{1:[2,3],2:[2,4],3:[1,3]}],[9,7,{2:[3,5],3:[2,5],4:[2,6]}],[7,5,{1:[2,3],2:[2,4]},[1,4]]].map(([C,N,red,th])=>{
  const V=C+.5,top=(V*.72-(N-1)*.925)/2-.6,all=[];
  for(let r=0;r<N;r++)for(let c=0;c<C;c++){const m=red[r],on=m&&c>=m[0]&&c<=m[1];all.push({X:px(r,c),Y:py(r)+top,k:on?0:th&&th[0]===r&&th[1]===c?SPIKE:1+(c+r*2)%3,b:all.length*.7,w:0,q:0,on})}
  const s=all.filter(p=>p.on),n=s.length,cx=s.reduce((a,p)=>a+p.X,0)/n,cy=s.reduce((a,p)=>a+p.Y,0)/n,sp=step(n),d=p=>Math.min(...s.map(q=>Math.hypot(q.X-p.X,q.Y-p.Y)))+Math.hypot(p.X-cx,p.Y-cy)*.12-(p.k===SPIKE?.7:0);
  const ex=all.filter(p=>!p.on).sort((a,b)=>d(a)-d(b)).slice(0,n*sp[1]),out=s.concat(ex);out.forEach((p,i)=>{p.out=true;p.i=i});
  const h=hull(s.map(p=>({x:p.X,y:p.Y}))).map(q=>{const X=q.x-cx,Y=q.y-cy,l=Math.hypot(X,Y)||1;return{x:q.x+X/l*.68,y:q.y+Y/l*.68}}),Q=resample(h.concat(h[0]),.25).slice(0,-1),m=Q.length;
  const P=Q.map((_,i)=>{let X=0,Y=0;for(let j=-2;j<=2;j++){const q=Q[(i+j+m)%m];X+=q.x/5;Y+=q.y/5}return{x:X,y:Y}});
  return{th,V,cx,cy,all:all.filter(p=>!p.on).concat(s),out,P,n,sp};
});
let lv=0,homeAt=0,rung=true;
const TIPS=['같은 색을 빙 둘러 묶고 손을 떼면 팡! 5개부터는 주변도 터져요.','8개부터는 더 크게 터지고, 쓴 고무줄을 모두 돌려받아요.','12개부터는 싹쓸이! 고무줄이 가득 차요.','가시를 두르면 고무줄이 끊어져요. 옆에서 5개를 터뜨려 날리세요!'];
function example(i){$('tip').textContent=TIPS[i];lv=i;homeAt=performance.now();rung=false;const L=HOME[i];document.querySelectorAll('.ex').forEach((b,j)=>b.setAttribute('aria-pressed',j===i));hc.setAttribute('aria-label',`${L.sp[2]} 예시: 같은 색 ${L.n}개를 묶으면 주변까지 ${L.out.length}개가 터집니다`);beep(note(i*2),.1)}
function drawHome(t){
  const w=hc.clientWidth;if(!w)return;const D=Math.min(2.5,devicePixelRatio||1),W2=Math.round(w*D),H2=Math.round(w*5.4/7.5*D);if(hc.width!==W2){hc.width=W2;hc.height=H2}
  const L=HOME[lv],{V,cx,cy}=L,k=L.sp[1],s2=L.th?'가시도 날아가요!':`${L.n}개 묶어 ${L.out.length}개!`;
  x=hx2;x.setTransform(W2/V,0,0,W2/V,0,0);x.clearRect(0,0,V+1,V);const u=calm?1.1:Math.max(0,t-homeAt)/1000%4.4,g=u<1.35?0:Math.min(1,((u-1.35)/.22)**2),gone=u>1.57&&u<2.7;
  if(!rung&&u>1.57&&!calm){rung=true;for(let i=0;i<4+k*2;i++)beep(note(i+k*3),.16,note(i+k*3),'triangle',i*.03);beep(120-k*18,.2+k*.18,38,'sine',0,.13+k*.05)}
  const label=(s,Y,z,c)=>{x.save();x.setTransform(W2/7.5,0,0,W2/7.5,0,0);text(s,cx*7.5/V,Y,z,c,7.5);x.restore()};
  L.all.forEach(p=>{const red=p.on;let X=p.X,Y=p.Y;p.q=0;if(p.out){if(gone)return;if(u>=2.7){const w=2.7+p.i*.6/L.out.length,v=Math.min(1,(u-w)/.4);if(v<=0)return;Y=-1+(Y+1)*v*v;p.q=v===1?Math.max(0,.6-(u-w-.4)*3):0}else if(red){X+=(cx-X)*g*.85;Y+=(cy-Y)*g*.85}}else p.q=u>1.57&&u<1.9?(1.9-u)*2:0;jelly(p,X,Y,red&&u<1.57?1.05-g*.3:1,u>.9&&u<1.57&&p.out?red?1:3:0)});
  if(u<1.57){const n=Math.min(1,u/1),c=1-g*.8,P=L.P.slice(0,Math.ceil(L.P.length*n)).map(q=>({x:cx+(q.x-cx)*c,y:cy+(q.y-cy)*c}));
    if(P.length>2){trace(P,n>=1);x.lineCap=x.lineJoin='round';x.lineWidth=.3;x.strokeStyle='#25104a';x.stroke();x.lineWidth=.2;x.strokeStyle='#ff4f9a';x.stroke();x.lineWidth=.05;x.strokeStyle='#ffffffa0';x.stroke()}if(calm)label(s2,4.9,.6,'#ffd23c')}
  else if(u<2.7){const v=Math.min(1,(u-1.57)/.73);x.globalAlpha=1-v;x.lineWidth=.3*(1-v)+.02;x.strokeStyle='#fff';x.beginPath();x.arc(cx,cy,.5+eo(v)*(1.4+k*.8),0,TAU);x.stroke();for(const p of L.out)for(let i=0;i<3;i++){const a=p.i*2.4+i/3*TAU,X=p.on?cx:p.X,Y=p.on?cy:p.Y,o=eo(v)*(p.on?2.4:1);x.fillStyle=i?COL[p.k]:'#fff';x.beginPath();x.arc(X+Math.cos(a)*o,Y+Math.sin(a)*o*.8+v*v,.15*(1-v*.5),0,TAU);x.fill()}x.globalAlpha=1;const z=[0,1.1,1.4,1.7][k]*Math.min(1,.5+v*3);label(L.sp[2],2.3,z,'#ffd23c');label(s2,2.8+z*.5,.6,'#fff')}
  x=gx;
}
// ---- 타이틀: 고무줄이 "고무줄"을 감아 조이다가 튕기면 "팡!"이 터진다
const lc=$('logo'),lx=lc.getContext('2d'),LOOP=4.6,BANG=1.6;
let L0=0,lit=false,bits=[],lp=null;
// [가운데에서 가로, 세로, 색, 크기]
const PALS=[[-2.85,-3.75,0,2.1],[2.75,-3.95,1,1.8],[.1,-4.35,2,1.4],[-3.2,.5,3,1.9],[3.2,.3,2,2],[-2.6,3.35,1,2.2],[2.7,3.4,0,2.3],[.1,3.95,3,1.6]].map(([X,Y,k,z],i)=>({X,Y,k,z,b:i*.7,w:0,q:0,v:0,y:0,pop:0}));
function word(t,X,Y,z,a,c,sx=1,sy=1){x.save();x.translate(X,Y);x.rotate(a);x.scale(sx,sy);x.font=`${z}px Jua,sans-serif`;x.textAlign='center';x.textBaseline='middle';x.lineJoin='round';x.strokeStyle='#25104a';x.lineWidth=z*.2;x.strokeText(t,0,z*.07);x.strokeText(t,0,0);x.fillStyle=c;x.fillText(t,0,0);x.restore()}
function spray(X,Y,n,v,c){for(let i=0;i<n;i++){const a=Math.random()*TAU,w=v*(.4+Math.random());bits.push({x:X,y:Y,vx:Math.cos(a)*w,vy:Math.sin(a)*w-3,c:c||pick(COL.slice(0,4)),z:.09+Math.random()*.15,t:0})}}
let lt=0,geo={u:50,cx:0,cy:0,s:1};
function drawLogo(t){
  const w=lc.clientWidth,h=lc.clientHeight;if(!w)return;const dt=Math.min(.05,(t-lt)/1000||0);lt=t;const D=Math.min(2.5,devicePixelRatio||1),W2=Math.round(w*D),H2=Math.round(h*D);if(lc.width!==W2||lc.height!==H2){lc.width=W2;lc.height=H2}
  const a=$('stage').getBoundingClientRect(),u=Math.min(w/7.6,a.height/9.6),cx=w/2/u,cy=(a.top+a.height/2)/u,s=Math.min(1.7,Math.max(1,w/u/8.6));geo={u,cx,cy,s};
  x=lx;x.setTransform(u*D,0,0,u*D,0,0);x.clearRect(0,0,w/u+1,h/u+1);const T=calm?3:Math.max(0,t-L0)/1000%LOOP,e=T-BANG;
  // 배경 햇살
  x.fillStyle='#b39bff';const ry=cy+1.1,R=Math.hypot(w,h)/u;for(let i=0;i<12;i++){const q=i/12*TAU+(calm?0:t*.00006);x.beginPath();x.moveTo(cx,ry);x.lineTo(cx+Math.cos(q)*R,ry+Math.sin(q)*R);x.lineTo(cx+Math.cos(q+TAU/24)*R,ry+Math.sin(q+TAU/24)*R);x.fill()}
  if(e<0)lit=false;else if(!lit&&!calm){lit=true;if(e<.3){spray(cx,cy+1.2,46,9);PALS.forEach((p,i)=>{p.v=-5-i%3*1.6})}}
  ptr=lp;
  for(const p of PALS){p.v+=dt*26;p.y+=p.v*dt;if(p.y>0){if(p.v>2)p.q=Math.min(.7,p.v*.09);p.y=0;p.v=p.v>4?-p.v*.35:0}p.q=Math.max(0,p.q-dt*3);p.w=Math.max(0,p.w-dt*2);
    if(p.pop>0){p.pop-=dt;if(p.pop>0)continue;p.q=.7}
    const o=calm?0:Math.sin(t*.0018+p.b*2)*.07;jelly(p,cx+p.X*s,cy+p.Y+p.y+o,p.z,e<0&&e>-.55&&!calm?3:e>=0&&e<1.3?1:0)}
  // "고무줄" 세 글자: 조일 때 눌리고, 튕기면 통통 튄다
  const g=e<0?Math.max(0,1+e/.3)**2:0,by=cy-1.75;
  ['고','무','줄'].forEach((c,i)=>{const d=i-1,k=e>0?Math.exp(-e*4.5)*Math.cos(e*17-i*.9):0,j=e<0&&T>.95?Math.sin(t*.07+i*2)*.035*Math.min(1,(T-.95)*2):0;word(c,cx+d*1.86*(1-g*.16)+j,by+Math.abs(d)*.1-k*.42,2.05,d*.07,'#fff',1-g*.1+k*.1,1+g*.1-k*.12)});
  // 고무줄
  if(e<0||calm){const n=calm?1:Math.min(1,T/.85),P=[],m=72,z=1-g*.13;for(let i=0;i<=m*n;i++){const q=-Math.PI*.62+i/m*TAU,c=Math.cos(q),v=Math.sin(q),wob=calm?0:Math.sin(i*.9+t*.03)*.05*(T>.85?1.6:.6);P.push({x:cx+Math.sign(c)*Math.abs(c)**.62*(3.05*z+wob),y:by+.05+Math.sign(v)*Math.abs(v)**.7*(1.4*z+wob)})}
    if(P.length>2){trace(P,n>=1);x.lineCap=x.lineJoin='round';const b=.34-g*.1;for(const[W,c]of[[b+.16,'#25104a'],[b,'#ff4f9a'],[b*.28,'#ffffffa0']]){x.lineWidth=W;x.strokeStyle=c;x.stroke()}if(n<1){const q=P[P.length-1];x.fillStyle='#fff';x.beginPath();x.arc(q.x,q.y,.3,0,TAU);x.fill()}}}
  else if(e<.7){const v=e/.7;x.globalAlpha=1-v;x.strokeStyle='#ff4f9a';x.lineWidth=.3*(1-v)+.03;x.beginPath();x.ellipse(cx,by,3.1+eo(v)*2.4,1.45+eo(v)*2.6,0,0,TAU);x.stroke();x.globalAlpha=1}
  // "팡!"
  const k=e>0?Math.exp(-e*5)*Math.cos(e*20):0,z=calm?1:e<0?1-g*.16:1+k*.38,by2=cy+1.35;
  x.save();x.translate(cx,by2);x.rotate(-.05+(calm?0:Math.sin(t*.0009)*.03));x.scale(z,z);for(const[o,c]of[[.18,'#25104a'],[0,'#ff4f9a']]){x.beginPath();for(let i=0;i<28;i++){const q=i/28*TAU,l=(i%2?.8:1)+o*.55;x.lineTo(Math.cos(q)*3.05*l,Math.sin(q)*1.95*l)}x.closePath();x.lineJoin='round';x.lineWidth=.16;x.strokeStyle=x.fillStyle=c;x.stroke();x.fill()}x.restore();
  word('팡!',cx+.12,by2,2.9,-.07,'#ffd23c',z,z);
  for(const b of bits.slice()){b.t+=dt;b.vy+=dt*14;b.x+=b.vx*dt;b.y+=b.vy*dt;if(b.t>1){bits.splice(bits.indexOf(b),1);continue}x.globalAlpha=1-b.t**2;x.fillStyle=b.c;x.beginPath();x.arc(b.x,b.y,b.z,0,TAU);x.fill()}x.globalAlpha=1;x=gx;
}
// 타이틀의 젤리는 누르면 터지고, 글자를 누르면 다시 팡!
const at=v=>{const q=lc.getBoundingClientRect();return{x:(v.clientX-q.left)/geo.u,y:(v.clientY-q.top)/geo.u}};
lc.onpointermove=v=>{lp=at(v)};lc.onpointerleave=()=>{lp=null};
lc.onpointerdown=v=>{const q=lp=at(v),p=PALS.find(p=>p.pop<=0&&Math.hypot(geo.cx+p.X*geo.s-q.x,geo.cy+p.Y+p.y-q.y)<p.z*.5);if(p){beep(note(PALS.indexOf(p)+3),.16);if(calm)return;p.pop=.9;spray(geo.cx+p.X*geo.s,geo.cy+p.Y,14,5,COL[p.k])}else if(Math.hypot(q.x-geo.cx,(q.y-geo.cy)*1.1)<3.6){L0=performance.now()-(BANG-.22)*1000;twang(210,.08);beep(120,.25,40,'sine',.2,.12)}};
const atHome=()=>!$('home').hidden;
function home(){start();path=ptr=null;L0=performance.now();$('home').hidden=false;$('hbest').textContent=best?'최고 기록 '+rec(best):'60초 안에 젤리 300개를 다 터뜨려요'}
function frame(t){
  if(atHome()){last=t;if($('how').hidden)drawLogo(t);else{ptr=null;drawHome(t)}requestAnimationFrame(frame);return}
  const dt=Math.min(.05,(t-last)/1000||0);last=t;
  if(run&&!over&&!paused&&!document.hidden){left-=dt;if(!path)tank=Math.min(TANK,tank+dt*FILL);if(left<=0)finish(false)}
  const rest=Math.max(0,tank-(path?len:0));$('tank').style.transform=`scaleX(${rest/TANK})`;document.querySelector('.band').classList.toggle('lack',rest<TANK*.25);$('sec').textContent=Math.max(0,left).toFixed(1);
  $('time').style.transform=`scaleX(${Math.max(0,left/TIME)})`;document.body.classList.toggle('low',run&&left<8);
  const goal=TOTAL-gone;if(shown!==goal){shown+=Math.sign(goal-shown)*Math.ceil(Math.abs(goal-shown)/6);$('score').textContent=shown}
  x.setTransform(S*DPR,0,0,S*DPR,0,0);x.clearRect(0,0,GW+1,GH+1);
  if(shake>0){shake-=dt;if(!calm)x.translate(Math.sin(t*.09)*shake*.35,Math.cos(t*.11)*shake*.25)}
  const G=new Set(path?cur.s:[]),B=new Set(path?cur.bad:[]),E=new Set(path?cur.ex:[]),bad=B.size>0;if(path&&path.length>1)strum(dt);else if(!path)vis=[];
  if(path&&vis.length>2){trace(vis,true);x.fillStyle=bad?'#ff2d2d40':cur.k===STAR?'#ffffff26':COL[cur.k]+'4d';x.fill()}
  for(const p of it){
    const X=px(p.r,p.c),Y=py(p.r);if(calm){p.x=X;p.y=Y}else{p.x+=(X-p.x)*Math.min(1,dt*14);if(p.y<Y||p.vy){p.vy+=dt*38;p.y+=p.vy*dt;if(p.y>=Y){p.y=Y;if(p.vy>3){p.q=Math.min(.8,p.vy*.06);p.vy*=-.22}else p.vy=0}}else p.y=Y}
    p.w=Math.max(0,p.w-dt*1.6);p.q=Math.max(0,p.q-dt*4);const[ax,ay]=path&&!calm?press(p):[0,0],e=Math.min(1,dt*22);p.ox=(p.ox||0)+(ax-(p.ox||0))*e;p.oy=(p.oy||0)+(ay-(p.oy||0))*e;jelly(p,p.x+p.ox,p.y+p.oy,G.has(p)&&!B.has(p)?1.1+(calm?0:Math.sin(t*.02)*.03):1,B.has(p)||p.w>0?2:G.has(p)?1:E.has(p)?3:0);
  }
  if(path&&path.length>1){
    const T=Math.min(1,len/MAX),a=path[0],b=path[path.length-1],c=bad?'#ff3b3b':T>.88?'#fff0f6':T>TIGHT?'#ff86bb':'#ff4f9a',w=.33*(1-T)**1.1+.075;x.lineCap=x.lineJoin='round';
    const J=()=>{trace(vis.length>1?vis:path);const X=b.x-a.x,Y=b.y-a.y,l=Math.hypot(X,Y)||1,o=calm?0:Math.sin(t*.07)*.09*T;x.quadraticCurveTo((a.x+b.x)/2-Y/l*o*2,(a.y+b.y)/2+X/l*o*2,a.x,a.y)};
    J();x.lineWidth=w+.1;x.strokeStyle='#25104a';x.stroke();x.lineWidth=w;x.strokeStyle=c;x.stroke();x.lineWidth=w*.28;x.strokeStyle='#ffffff90';x.stroke();
    x.fillStyle=c;x.beginPath();x.arc(b.x,b.y,.2+T*.06,0,TAU);x.fill();x.beginPath();x.arc(a.x,a.y,.15,0,TAU);x.fill();
    const hx=Math.max(.8,Math.min(GW-.8,b.x)),dn=b.y<1.6;if(cur.s.length)text(bad?prick()?'앗, 가시!':'섞임!':cur.s.length+'개'+(step(cur.s.length)[1]?' '+step(cur.s.length)[2]:''),hx,dn?b.y+1.1:b.y-1,.72+step(cur.s.length)[1]*.12,bad?'#ff8080':step(cur.s.length)[1]?'#ffd23c':'#fff');
    if(lack)text('고무줄이 모자라요',hx,dn?b.y+1.75:b.y-1.65,.44,'#ffb45e');else if(T>.88)text('끊어질라!',hx+(calm?0:Math.sin(t*.08)*.05),dn?b.y+1.75:b.y-1.65,.5,'#ffd23c');
  }
  for(const f of fx.slice()){
    f.t+=dt;if(f.t<0)continue;const u=Math.min(1,f.t/f.d);
    if(f.type==='band'){
      // 1) 출렁이며 조여든다  2) 버티다가  3) 한 점으로 튕겨 들어간다
      if(!f.M){const n=f.H.length;f.M=f.P.map(q=>{let m=q,d=1e9;for(let i=0;i<n;i++){const a=f.H[i],b=f.H[(i+1)%n],L=(b.x-a.x)**2+(b.y-a.y)**2||1,s=Math.max(0,Math.min(1,((q.x-a.x)*(b.x-a.x)+(q.y-a.y)*(b.y-a.y))/L)),h={x:a.x+(b.x-a.x)*s,y:a.y+(b.y-a.y)*s},e=Math.hypot(q.x-h.x,q.y-h.y);if(e<d){d=e;m=h}}const X=m.x-f.x,Y=m.y-f.y,l=Math.hypot(X,Y)||1;return{x:m.x+X/l*.42,y:m.y+Y/l*.42}})}
      const w=1-Math.exp(-f.t*15)*Math.cos(f.t*42),g=f.t<.22?0:((f.t-.22)/.1)**2,sq=w*.2+g*.72;
      for(const p of f.ex)jelly(p,p.x,p.y,1+(calm?0:Math.min(1,f.t/BAND)*.18),3);
      for(const p of f.s)jelly(p,p.x+(f.x-p.x)*sq,p.y+(f.y-p.y)*sq,1.08-Math.min(1,g)*.4,1);
      const P=f.P.map((q,i)=>{const m=f.M[i],k=1-Math.min(1,sq);const X=f.x+(m.x-f.x)*k,Y=f.y+(m.y-f.y)*k;return{x:q.x+(X-q.x)*w,y:q.y+(Y-q.y)*w}});
      trace(P,true);x.lineJoin='round';const W2=.1+Math.min(1,w)*.12+Math.min(1,g)*.14;x.lineWidth=W2+.1;x.strokeStyle='#25104a';x.stroke();x.lineWidth=W2;x.strokeStyle='#ff4f9a';x.stroke();x.lineWidth=W2*.28;x.strokeStyle='#ffffff90';x.stroke();if(u>=1)burst(f)}
    else if(f.type==='rope'){const P=f.P,n=P.length;for(let i=0;i<n;i++){const p=P[i];for(const j of[i-1,i+1]){if(j<0||j>=n||(i<f.m)!==(j<f.m))continue;const q=P[j],X=q.x-p.x,Y=q.y-p.y,l=Math.hypot(X,Y)||1;p.vx+=X/l*(l-.12)*260*dt;p.vy+=Y/l*(l-.12)*260*dt}p.vy+=dt*16;const k=Math.exp(-dt*3);p.vx*=k;p.vy*=k}for(const p of P){p.x+=p.vx*dt;p.y+=p.vy*dt}
      x.globalAlpha=u>.6?(1-u)/.4:1;x.lineCap=x.lineJoin='round';x.lineWidth=.2;x.strokeStyle='#ff4f9a';for(const Q of[P.slice(0,f.m),P.slice(f.m)])if(Q.length>1){trace(Q);x.stroke()}x.globalAlpha=1}
    else if(f.type==='loop'){f.vy+=dt*22;f.x+=f.vx*dt;f.y+=f.vy*dt;f.a+=dt*9;const o=Math.cos(f.t*34)*.45*Math.exp(-f.t*2.5);x.save();x.translate(f.x,f.y);x.rotate(f.a);x.beginPath();x.ellipse(0,0,f.z*(1+o),f.z*(.62-o*.6),0,0,TAU);x.lineWidth=.17;x.strokeStyle='#ff4f9a';x.globalAlpha=u>.7?(1-u)/.3:1;x.stroke();x.restore()}
    else if(f.type==='bit'){f.vy+=dt*12;f.x+=f.vx*dt;f.y+=f.vy*dt;x.globalAlpha=1-u*u;x.fillStyle=f.c;x.beginPath();x.arc(f.x,f.y,f.z*(1-u*.5),0,TAU);x.fill();x.globalAlpha=1}
    else if(f.type==='flash'){x.globalAlpha=(1-u)*.45;x.fillStyle='#fff';x.fillRect(-1,-1,GW+2,GH+2);x.globalAlpha=1}
    else if(f.type==='ring'){x.globalAlpha=1-u;x.strokeStyle=f.c;x.lineWidth=.3*(1-u)+.02;x.beginPath();x.arc(f.x,f.y,f.z*eo(u)+.01,0,TAU);x.stroke();x.globalAlpha=1}
    else if(f.type==='txt'){const z=f.z*(calm?1:u<.15?.4+u*4.6:u<.25?1.09-(u-.15)*.9:1),Y=f.y-(calm?0:eo(u)*.5);x.globalAlpha=u>.7?(1-u)/.3:1;text(f.s,f.x,Y,z,f.c);if(f.s2)text(f.s2,f.x,Y+z*.5+.5,.58,'#ffd23c');x.globalAlpha=1}
    if(u>=1)fx.splice(fx.indexOf(f),1);
  }
  if(!run&&demo>=0&&hint){demo+=dt;const u=(demo%2.6)/1.7,n=Math.min(1,u);if(demo>.8&&n>0){const P=[];for(let i=0;i<=40*n;i++){const a=-Math.PI/2+i/40*TAU;P.push({x:hint.x+Math.cos(a)*hint.a,y:hint.y+Math.sin(a)*hint.b})}if(P.length>2){trace(P,n>=1);x.lineCap='round';x.lineWidth=.2;x.strokeStyle='#ff4f9a';x.stroke();const q=P[P.length-1];x.fillStyle='#fff';x.beginPath();x.arc(q.x,q.y,.26,0,TAU);x.fill()}}}
  requestAnimationFrame(frame);
}
// 첫 화면 시범: 같은 색만 들어가는 타원을 찾아 보여준다
let hint=null;
function findHint(){hint=null;let m=1;for(let r=1;r<H-1;r++)for(let c=1;c<W-1;c++)for(const[a,b]of[[.75,.75],[1.05,.7],[1.05,1.05],[1.5,.7],[1.5,1.1]])for(const o of[0,.5]){const X=px(r,c)+o,Y=py(r);if(X-a<.1||X+a>GW-.1)continue;const s=it.filter(p=>((px(p.r,p.c)-X)/a)**2+((py(p.r)-Y)/b)**2<1);if(s.length>m&&s.every(p=>p.k===s[0].k)){m=s.length;hint={x:X,y:Y,a,b}}}}
const rec=b=>b.n>=TOTAL?`${b.t.toFixed(1)}초`:`${b.n}개`,better=(a,b)=>!b||a.n>b.n||a.n===b.n&&a.t<b.t;let me=null;
// 랭킹 점수: 없앤 개수. 300개를 다 없애면 남은 시간을 더해, 빨리 끝낼수록 높다
const points=b=>b.n>=TOTAL?(TOTAL+TIME-b.t).toFixed(1):String(b.n);
const rankUp=sendRank;
function finish(clear){
  over=true;run=false;path=null;document.body.classList.remove('low');me={n:gone,t:clear?+(TIME-left).toFixed(1):TIME};if(!clear)left=0;
  const nu=gone>0&&better(me,best);if(nu){best=me;save('rec',JSON.stringify(best))}
  if(best)rankUp(points(best));
  (clear?[0,4,7,12,16,19]:[7,4,0]).forEach((n,i)=>beep(523*2**(n/12),.3,523*2**(n/12),'triangle',i*.09));
  if(clear){fx.push({t:0,d:1.5,type:'txt',x:GW/2,y:GH*.45,s:'싹 비웠다!',z:1.3,c:'#ffd23c'});if(!calm)for(let i=0;i<110;i++)fx.push({t:-Math.random()*.5,d:1.3,type:'bit',x:Math.random()*GW,y:-.3,vx:Math.random()*2-1,vy:Math.random()*4,c:pick(COL.slice(0,4)),z:.1+Math.random()*.15})}
  $('rank').textContent=clear?'300개 모두 터뜨리기 성공!':gone>=TOTAL*.8?'정말 아까워요!':gone>=TOTAL/2?'절반을 넘겼어요':'고무줄과 친해지는 중';
  $('final').textContent=clear?me.t.toFixed(1)+'초':gone+'개';$('stat').textContent=`${clear?`${points(me)}점 (300 + 남은 ${(TIME-me.t).toFixed(1)}초). `:`${TOTAL-gone}개 남았어요. `}한 방에 최대 ${most}개. ${nu?'최고 기록이에요!':best?'최고 기록 '+rec(best):''}`;$('copy').textContent='결과 복사해서 자랑하기';plays++;$('again').textContent=adTurn(plays)?'광고 보고 다시 하기':'다시 하기';
  setTimeout(()=>{if(over)$('end').hidden=false},clear?1500:700);say(clear?'한 개도 안 남았어요!':'시간 끝! 수고했어요');
}
function start(){beatN=0;it=[];fx=[];path=null;gone=most=pops=demo=0;tank=TANK;lack=met=false;pool=shown=TOTAL;left=TIME;run=over=false;$('score').textContent=TOTAL;$('end').hidden=true;settle();findHint();say('60초 안에 300개를 다 없애세요!')}
function size(){const w=cv.clientWidth;DPR=Math.min(2.5,devicePixelRatio||1);S=w/GW;cv.width=w*DPR;cv.height=w*GH/GW*DPR}
const ro=new ResizeObserver(size);ro.observe(cv);
$('new').onclick=start;
// 광고 차례에는 버튼에 미리 적어 두고, 광고가 닫힌 뒤 새 판을 시작한다
$('again').onclick=async()=>{if(paused)return;if(adTurn(plays)){hush(true);paused=true;await showAd();paused=false;hush(false)}start()};
$('back').onclick=$('quit').onclick=home;
document.querySelectorAll('.ex').forEach((b,i)=>b.onclick=()=>example(i));
$('ask').onclick=()=>{$('how').hidden=false;$('got').focus();example(0)};$('got').onclick=()=>{$('how').hidden=true;$('ask').focus()};
$('play').onclick=()=>{ptr=null;$('home').hidden=true;start();beep(520,.1);beep(780,.18,780,'triangle',.1)};
$('copy').onclick=async()=>{const s=me.n>=TOTAL?`고무줄 팡 젤리 300개를 ${me.t.toFixed(1)}초 만에 다 터뜨렸어! 너는?`:`고무줄 팡 60초에 젤리 ${me.n}개 터뜨렸어! 너는?`;try{await navigator.clipboard.writeText(s);$('copy').textContent='복사했어요. 붙여넣기 하세요'}catch(e){$('copy').textContent=s}};
function opts(){document.body.classList.toggle('calm',calm);document.querySelectorAll('.snd').forEach(b=>b.textContent=mute?'소리 켜기':'소리 끄기');$('bgm').textContent=bgm?'음악 끄기':'음악 켜기';$('mov').textContent=calm?'움직임 켜기':'움직임 끄기'}
document.querySelectorAll('.snd').forEach(b=>b.onclick=()=>{mute=!mute;save('mute',mute?1:0);opts();beep(660)});$('bgm').onclick=()=>{bgm=!bgm;save('bgm',bgm?'on':'off');opts();play()};$('mov').onclick=()=>{calm=!calm;save('move',calm?'off':'on');opts()};
// ---- 앱 상태: 화면을 벗어나면 소리를 끄고, 돌아오면 다시 켠다
let quiet=false;function hush(v){quiet=v;if(ac)(v?ac.suspend():ac.resume()).catch?.(()=>{})}
document.addEventListener('visibilitychange',()=>{path=null;want=false;hush(document.hidden)});
addEventListener('pagehide',()=>hush(true));
// ---- 종료 확인
function ask(v){paused=v;path=null;want=false;hush(v);$('exit').hidden=!v;if(v)$('stay').focus()}
$('stay').onclick=()=>ask(false);$('leave').onclick=()=>close();
onBack(()=>ask($('exit').hidden));
size();opts();home();requestAnimationFrame(frame);
Promise.all(['rec','mute','move','bgm'].map(load)).then(([a,b,c,d])=>{if(d!=null)bgm=d!=='off';try{if(a)best=JSON.parse(a)}catch(e){}if(b!=null)mute=b==='1';if(c!=null)calm=c==='off';opts();if(atHome())home()});
boot();preloadAd();
canRank().then(ok=>document.querySelectorAll('.rank').forEach(b=>{b.hidden=!ok;b.onclick=async()=>{if(!await openRank()){b.textContent='아직 못 열어요';setTimeout(()=>b.textContent='랭킹',2000)}}}));
