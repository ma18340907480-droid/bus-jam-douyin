import test from 'node:test';import assert from 'node:assert/strict';
import {LEVELS} from '../src/levels.js';import {createState,selectBus,undo,getHint,isSolvable} from '../src/engine.js';
test('包含50关且每关结构有解',()=>{assert.equal(LEVELS.length,50);for(const l of LEVELS)assert.ok(isSolvable(l),`level ${l.id}`);});
test('正确颜色车辆可接走队首乘客并通关',()=>{const l={id:1,passengerRuns:[{color:0,count:2}],buses:[{id:'a',color:0,capacity:3}]};const s=createState(l);const r=selectBus(s,'a');assert.equal(r.ok,true);assert.equal(r.taken,2);assert.equal(s.status,'won');});
test('错误颜色不改变状态',()=>{const l={id:1,passengerRuns:[{color:0,count:1}],buses:[{id:'a',color:1,capacity:3}]};const s=createState(l);assert.equal(selectBus(s,'a').ok,false);assert.equal(s.moves,0);assert.equal(s.buses.length,1);});
test('撤销恢复车辆和乘客队列',()=>{const l=LEVELS[0],s=createState(l),before=s.runs.reduce((a,r)=>a+r.count,0),hint=getHint(s);selectBus(s,hint.id);assert.ok(undo(s));assert.equal(s.runs.reduce((a,r)=>a+r.count,0),before);assert.equal(s.buses.length,l.buses.length);});
test('提示返回当前队首颜色的车辆',()=>{const s=createState(LEVELS[0]);assert.equal(getHint(s).color,s.runs[0].color);});
