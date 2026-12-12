import assert from 'node:assert/strict';
import test from 'node:test';
import { selectThreePeriodGroups } from '../assets/three-period-v1.js';

const row = (type, start, opens=['开:？00','开:？00','开:？00']) => ({
  lottery_type:type,section_key:'threeperiod',period:start+2,
  content_json:JSON.stringify({issues:[start,start+1,start+2],pick:'三期必中（蛇牛鼠鸡）',opens})
});
test('daily excludes the 997-999 test group but retains the next complete three-period group', () => {
  const records=[row(8,997),row(8,346),row(8,343)],latest={period:345,nextLotteryNumber:346};
  assert.deepEqual(selectThreePeriodGroups(records,8,latest),records.slice(1));
  assert.deepEqual(selectThreePeriodGroups(records,8),records.slice(1));
});
test('Hong Kong uses its own draw bound and preserves all published pick and open fields', () => {
  const current=row(1,130,['开:猪44','开:？00','开:？00']);
  const older=row(1,127),future=row(1,133),foreign=row(8,130);
  assert.deepEqual(selectThreePeriodGroups([future,foreign,current,older],1,{period:130,nextLotteryNumber:131}),[current,older]);
});
test('normal columns and Macau rows are unchanged, including object identity', () => {
  const ordinary={section_key:'study',period:999},macau=[row(5,346),ordinary];
  assert.equal(selectThreePeriodGroups(macau,5,{period:345}),macau);
  assert.equal(selectThreePeriodGroups([ordinary],8,{period:345})[0],ordinary);
});
test('invalid and duplicate groups cannot create misleading pagination', () => {
  const valid=row(1,130),bad={...row(1,127),content_json:'{"issues":[127,129,130]}'};
  const invalid={...bad,content_json:'{"issues":{}}'};
  assert.deepEqual(selectThreePeriodGroups([valid,{...valid},bad,invalid],1,{period:130}),[valid]);
});
