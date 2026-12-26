export function createState(level){
  return {levelId:level.id, runs:level.passengerRuns.map(r=>({...r})), buses:level.buses.map(b=>({...b})), boarded:0, moves:0, history:[], status:'playing'};
}
export function snapshot(s){return {runs:s.runs.map(x=>({...x})),buses:s.buses.map(x=>({...x})),boarded:s.boarded,moves:s.moves,status:s.status};}
export function selectBus(state,busId){
  if(state.status!=='playing') return {ok:false,reason:'当前关卡已结束'};
  const index=state.buses.findIndex(b=>b.id===busId); if(index<0) return {ok:false,reason:'这辆车已经发车'};
  const bus=state.buses[index], next=state.runs[0];
  if(!next) return {ok:false,reason:'乘客已经全部上车'};
  if(bus.color!==next.color) return {ok:false,reason:'颜色不匹配，先接走队首乘客'};
  state.history.push(snapshot(state));
  const take=Math.min(bus.capacity,next.count); next.count-=take; state.boarded+=take; state.moves++;
  if(next.count===0) state.runs.shift();
  state.buses.splice(index,1);
  if(state.runs.length===0){state.status='won';}
  else if(!state.buses.some(b=>b.color===state.runs[0].color)){state.status='stuck';}
  return {ok:true,taken:take,status:state.status};
}
export function undo(state){const prev=state.history.pop();if(!prev)return false;Object.assign(state,prev);return true;}
export function getHint(state){const run=state.runs[0];if(!run)return null;return state.buses.find(b=>b.color===run.color)??null;}
export function isSolvable(level){const counts=new Map();for(const r of level.passengerRuns)counts.set(r.color,(counts.get(r.color)||0)+1);return level.buses.length===level.passengerRuns.length && [...counts.keys()].every(c=>level.buses.filter(b=>b.color===c).length===counts.get(c));}
