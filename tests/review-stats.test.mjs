import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const stats=JSON.parse(readFileSync(new URL('../public/review-stats.json',import.meta.url)));
test('public reviewer statistics match imported results without individual records',()=>{
  assert.equal(stats.overall.students,122);
  assert.equal(stats.overall.paired,100);
  assert.equal(stats.classes.reduce((sum,c)=>sum+c.students,0),stats.overall.students);
  assert.equal(stats.classes.reduce((sum,c)=>sum+c.paired,0),stats.overall.paired);
  assert.deepEqual(Object.keys(stats),['dataset','overall','classes']);
  assert.ok(!/student_key|participant_code|group_code|response_id/i.test(JSON.stringify(stats)));
});
