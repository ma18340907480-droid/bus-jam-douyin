export const COLORS = [
  {id:'blue', name:'蓝色', hex:'#2698f5', dark:'#1262b4'},
  {id:'pink', name:'粉色', hex:'#f45aa8', dark:'#b82d75'},
  {id:'green',name:'绿色', hex:'#70d94d', dark:'#3c9c2a'},
  {id:'yellow',name:'黄色',hex:'#ffc83d',dark:'#d58b12'},
  {id:'purple',name:'紫色',hex:'#9b68f2',dark:'#6336b6'}
];

// 每关由连续乘客颜色段组成；每段1-3人，对应一辆同色公交车，保证存在解。
function makeLevel(n){
  const colorCount = Math.min(3 + Math.floor((n-1)/5), 5);
  const runCount = Math.min(4 + Math.floor((n-1)/2), 14);
  const runs=[];
  for(let i=0;i<runCount;i++){
    const color=(i*2 + Math.floor(i/3) + n) % colorCount;
    const count=1 + ((i+n) % (n<8?2:3));
    runs.push({color,count});
  }
  // 避免相邻同色段，保持关卡展示清晰。
  for(let i=1;i<runs.length;i++) if(runs[i].color===runs[i-1].color) runs[i].color=(runs[i].color+1)%colorCount;
  const buses=runs.map((r,i)=>({id:`L${n}-B${i}`,color:r.color,capacity:3}));
  // 确定性洗牌：不影响可解性，玩家需按乘客队列挑选车辆。
  for(let i=buses.length-1;i>0;i--){const j=(i*7+n*3)%(i+1);[buses[i],buses[j]]=[buses[j],buses[i]];}
  return {id:n, title:`第 ${n} 关`, passengerRuns:runs, buses, maxParking:3};
}
export const LEVELS = Array.from({length:50},(_,i)=>makeLevel(i+1));
