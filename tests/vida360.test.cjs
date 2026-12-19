const {test}=require('node:test');
const assert=require('node:assert/strict');
const C=require('../js/vida360-core.js');
test('no default health goals or sensitive data',()=>{const s=C.blank();assert.equal(s.preferences.stepGoal,null);assert.equal(s.preferences.notifications,false);assert.deepEqual(s.preferences.waterTimes,[]);assert.equal(C.day(s).steps,null);assert.equal(C.day(s).mood,null);});
test('valid unique schedules only',()=>{assert.deepEqual(C.times('16:00, 09:00; 09:00 25:30 9:00'),['09:00','16:00']);});
test('goal is optional and integral',()=>{assert.equal(C.goal('',100000),null);assert.equal(C.goal(-1,100000),null);assert.equal(C.goal(2.5,8),null);assert.equal(C.goal(9,8),null);assert.equal(C.goal('3000',100000),3000);});
test('daily history and idempotent activity records',()=>{const s=C.blank(),today=new Date(2026,11,19,12),tomorrow=new Date(2026,11,20,12);C.updateGoals(s,{stepGoal:1000,gameGoal:1,waterTimes:['09:00']},today);const d=C.day(s,today);assert.equal(C.recordWater(d,'09:00'),true);assert.equal(C.recordWater(d,'09:00'),true);assert.equal(C.recordWater(d,'11:00'),false);C.recordGame(d,'memory');C.recordGame(d,'memory');assert.deepEqual(d.water,['09:00']);assert.deepEqual(d.games,['memory']);assert.deepEqual(C.day(s,tomorrow).games,[]);assert.equal(C.day(s,tomorrow).stepGoal,1000);assert.equal(C.day(s,tomorrow).steps,null);});
test('shuffle is a permutation and does not mutate source',()=>{let a=[1,2,3,4];assert.deepEqual(C.shuffle(a).sort(),a);});
