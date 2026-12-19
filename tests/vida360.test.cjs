const {test}=require('node:test');
const assert=require('node:assert/strict');
const C=require('../js/vida360-core.js');
test('no default health goals or sensitive data',()=>{const s=C.blank();assert.equal(s.preferences.stepGoal,null);assert.equal(s.preferences.notifications,false);assert.deepEqual(s.preferences.waterTimes,[]);assert.equal(C.day(s).steps,null);assert.equal(C.day(s).mood,null);});
test('valid unique schedules only',()=>{assert.deepEqual(C.times('16:00, 09:00; 09:00 25:30 9:00'),['09:00','16:00']);});
test('goal is optional and integral',()=>{assert.equal(C.goal('',100000),null);assert.equal(C.goal(-1,100000),null);assert.equal(C.goal(2.5,8),null);assert.equal(C.goal(9,8),null);assert.equal(C.goal('3000',100000),3000);});
test('daily history and idempotent activity records',()=>{const s=C.blank(),today=new Date(2026,11,19,12),tomorrow=new Date(2026,11,20,12);C.updateGoals(s,{stepGoal:1000,gameGoal:1,waterTimes:['09:00']},today);const d=C.day(s,today);assert.equal(C.recordWater(d,'09:00'),true);assert.equal(C.recordWater(d,'09:00'),true);assert.equal(C.recordWater(d,'11:00'),false);C.recordGame(d,'memory');C.recordGame(d,'memory');assert.deepEqual(d.water,['09:00']);assert.deepEqual(d.games,['memory']);assert.deepEqual(C.day(s,tomorrow).games,[]);assert.equal(C.day(s,tomorrow).stepGoal,1000);assert.equal(C.day(s,tomorrow).steps,null);});
test('shuffle is a permutation and does not mutate source',()=>{let a=[1,2,3,4];assert.deepEqual(C.shuffle(a).sort(),a);});
const V=require('../js/vida360-cloud.js');
test('cloud summary avoids pretending missing values are zero',()=>{assert.equal(V.aggregate({mood:null,water:[],games:[],steps:null,waterTimes:[]},'2026-12-19','now'),null);});
test('cloud summary sends only aggregates and does not send water times or game identities',()=>{
 const data=V.aggregate({mood:'bien',steps:{count:0},stepGoal:100,water:['10:00','10:00'],waterTimes:['10:00','18:00'],games:['memory','memory'],gameGoal:2},'2026-12-19','now');
 assert.equal(data.p_steps,0);assert.equal(data.p_water_done,1);assert.equal(data.p_water_goal,2);assert.equal(data.p_games_done,1);assert.equal(data.p_mood,'bien');assert.ok(!JSON.stringify(data).includes('10:00'));assert.ok(!JSON.stringify(data).includes('memory'));
});
test('missing and partial step data are not treated as noncompliance',()=>{assert.equal(V.goalStatus(null,100),'Sin datos');assert.match(V.goalStatus(50,100,true),/parcial/);assert.equal(V.goalStatus(100,100,true),'Objetivo alcanzado');});
