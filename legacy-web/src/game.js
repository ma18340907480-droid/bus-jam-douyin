import {LEVELS,COLORS} from './levels.js';
import {createState,selectBus,undo,getHint} from './engine.js';
const canvas=document.querySelector('#game'),ctx=canvas.getContext('2d'),toastEl=document.querySelector('#toast');
const modal=document.querySelector('#modal'),modalTitle=document.querySelector('#modal-title'),modalCopy=document.querySelector('#modal-copy'),modalAction=document.querySelector('#modal-action');
let W=0,H=0,dpr=1;const savedLevel=Number(localStorage.getItem('busjam-level'));let levelIndex=Number.isInteger(savedLevel)?Math.max(0,Math.min(49,savedLevel)):0;let state=createState(LEVELS[levelIndex]),hit=[],toastTimer,modalMode='next',hintId=null;
const rounded=(x,y,w,h,r,fill,stroke)=>{ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=3;ctx.stroke();}};
function resize(){dpr=Math.min(devicePixelRatio||1,2);W=canvas.clientWidth;H=canvas.clientHeight;canvas.width=W*dpr;canvas.height=H*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);draw();}
function say(t){toastEl.textContent=t;toastEl.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toastEl.classList.remove('show'),1300);}
function bus(x,y,w,h,color,label){const c=COLORS[color];ctx.save();ctx.shadowColor='#21496b55';ctx.shadowBlur=10;ctx.shadowOffsetY=6;rounded(x,y,w,h,Math.min(16,w*.18),c.hex,'#ffffff');ctx.shadowColor='transparent';rounded(x+5,y+8,w-10,h*.27,8,'#183b5b');rounded(x+8,y+h*.43,w-16,h*.22,5,'#d9f1ff');rounded(x+8,y+h*.72,w-16,h*.12,5,c.dark);ctx.fillStyle='#fff';ctx.font=`900 ${Math.max(11,w*.23)}px system-ui`;ctx.textAlign='center';ctx.fillText(label,x+w/2,y+h*.95);ctx.restore();}
function draw(){if(!W||!H)return;ctx.clearRect(0,0,W,H);hit=[];
 // 天空、远景与站台
 const sky=ctx.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#69bdff');sky.addColorStop(.43,'#d5f1ff');sky.addColorStop(.44,'#9bdc83');sky.addColorStop(1,'#72bf6b');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
 for(let i=0;i<7;i++){ctx.fillStyle=['#fff7','#fff9','#ffffff88'][i%3];ctx.beginPath();ctx.arc((i*W/5+30)%W,70+(i%2)*35,25+(i%3)*8,0,Math.PI*2);ctx.fill();}
 // 顶栏
 rounded(14,18,W-28,76,24,'#2468b4','#fff');ctx.fillStyle='white';ctx.textAlign='center';ctx.font='900 25px system-ui';ctx.fillText(`第 ${levelIndex+1} 关`,W/2,53);ctx.font='bold 13px system-ui';ctx.fillText('按乘客队列颜色安排公交车',W/2,76);
 // 乘客站台
 const pad=18,stationY=H*.17,stationH=H*.22;rounded(pad,stationY,W-2*pad,stationH,22,'#f8d6a5','#fff');rounded(pad+10,stationY+10,W-2*pad-20,39,12,'#2877c7');ctx.fillStyle='white';ctx.font='900 17px system-ui';ctx.fillText('BUS STATION',W/2,stationY+36);
 const total=state.runs.reduce((a,r)=>a+r.count,0),shown=state.runs.slice(0,Math.min(8,state.runs.length));let px=pad+23;const pw=(W-2*pad-46)/Math.max(1,shown.length);
 shown.forEach((r,i)=>{const x=px+i*pw;ctx.fillStyle=COLORS[r.color].hex;ctx.beginPath();ctx.arc(x+pw/2,stationY+86,Math.min(17,pw*.27),0,Math.PI*2);ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.stroke();ctx.fillStyle='#fff';ctx.font='900 12px system-ui';ctx.fillText(r.count,x+pw/2,stationY+91);});
 ctx.fillStyle='#28537a';ctx.font='bold 12px system-ui';ctx.fillText(`待上车乘客：${total} 人`,W/2,stationY+stationH-12);
 // 道路停车区
 const roadY=H*.43,roadH=H*.43;rounded(12,roadY,W-24,roadH,26,'#65758d','#fff');ctx.setLineDash([10,12]);ctx.strokeStyle='#ffffff88';ctx.lineWidth=3;for(let i=1;i<4;i++){ctx.beginPath();ctx.moveTo(W*i/4,roadY+20);ctx.lineTo(W*i/4,roadY+roadH-20);ctx.stroke();}ctx.setLineDash([]);
 const count=state.buses.length,cols=Math.min(3,count),rows=Math.max(1,Math.ceil(count/3)),bw=Math.min(78,(W-50)/cols-8),bh=Math.max(34,Math.min(104,(roadH*.64-(rows-1)*7)/rows)),gap=(W-cols*bw)/(cols+1);const startY=roadY+roadH*.20;
 state.buses.forEach((b,i)=>{const row=Math.floor(i/3),col=i%3,x=gap+col*(bw+gap),y=startY+row*(bh+18);bus(x,y,bw,bh,b.color,COLORS[b.color].name);hit.push({x,y,w:bw,h:bh,id:b.id});});
 if(hintId){const h=hit.find(x=>x.id===hintId);if(h){ctx.save();ctx.strokeStyle='#ffcf3f';ctx.lineWidth=5;ctx.strokeRect(h.x-4,h.y-4,h.w+8,h.h+8);ctx.restore();}}
 if(state.buses.length===0&&state.runs.length) {ctx.fillStyle='white';ctx.font='bold 16px system-ui';ctx.fillText('没有可用车辆',W/2,roadY+roadH/2);}
 // 底部操作
 const by=H-76,bw2=(W-52)/3;[['↶','撤销'],['💡','提示'],['⟳','重玩']].forEach((a,i)=>{const x=13+i*(bw2+13);rounded(x,by-48,bw2,60,17,['#238be8','#9c55e8','#25bd54'][i]);ctx.fillStyle='white';ctx.font='900 22px system-ui';ctx.fillText(a[0],x+bw2/2,by-20);ctx.font='bold 13px system-ui';ctx.fillText(a[1],x+bw2/2,by+1);hit.push({x,y:by-48,w:bw2,h:60,action:i});});
 ctx.textAlign='left';ctx.fillStyle='white';ctx.font='bold 12px system-ui';ctx.fillText(`已接走 ${state.boarded} 人  ·  剩余车辆 ${state.buses.length}`,20,H-90);
}
function showModal(title,copy,action,mode='next'){modalMode=mode;modalTitle.textContent=title;modalCopy.textContent=copy;modalAction.textContent=action;modal.classList.remove('hidden');}
function advance(){modal.classList.add('hidden');if(levelIndex<49){levelIndex++;localStorage.setItem('busjam-level',String(levelIndex));state=createState(LEVELS[levelIndex]);draw();}else{showModal('全部通关！','你完成了50关公交车排序挑战。','从头再玩');}}
modalAction.addEventListener('click',()=>{if(modalMode==='restart'){state=createState(LEVELS[levelIndex]);modal.classList.add('hidden');draw();return;}if(levelIndex===49&&state.status==='won'){levelIndex=0;localStorage.setItem('busjam-level','0');state=createState(LEVELS[0]);modal.classList.add('hidden');draw();}else advance();});
function act(p){if(p.action===0){if(undo(state))say('已撤销上一步');else say('暂无可撤销操作');}else if(p.action===1){const b=getHint(state);if(b){hintId=b.id;say(`提示：选择${COLORS[b.color].name}公交车`);}else{hintId=null;say('没有可用提示');}}else{state=createState(LEVELS[levelIndex]);say('本关已重置');}draw();}
function pointer(e){const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;const p=hit.find(h=>x>=h.x&&x<=h.x+h.w&&y>=h.y&&y<=h.y+h.h);if(!p)return;if(p.action!==undefined){act(p);return;}hintId=null;const result=selectBus(state,p.id);if(!result.ok){say(result.reason);return;}if(result.status==='won'){draw();showModal('太棒了！通关成功','所有乘客都安全上车了。','下一关');}else if(result.status==='stuck'){draw();showModal('车辆安排受阻','当前剩余车辆无法接走队首乘客，重玩本关再试一次。','重玩本关','restart');}else say(`成功接走 ${result.taken} 位乘客`);draw();}
canvas.addEventListener('pointerdown',pointer);window.addEventListener('resize',resize);resize();
