import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {items,diagram,complete,score} from '../firebase-functions/instrument.mjs';

test('v1.0 has the Word instrument structure and fixed answer positions',()=>{
  assert.equal(items.length,10);
  assert.deepEqual(items.map(i=>i.id),Array.from({length:10},(_,j)=>`L${String(j+1).padStart(2,'0')}`));
  assert.deepEqual(items.map(i=>i.options.findIndex(o=>o.id===i.answer)+1),[1,3,2,2,3,1,2,3,2,3]);
  assert.deepEqual(items.filter(i=>i.reasonOptions).map(i=>[i.id,i.reasonOptions.findIndex(o=>o.id===i.reasonAnswer)+1]),[['L04',3],['L08',1],['L10',2]]);
  assert.deepEqual(diagram.points,[[0,55],[1,43],[3,43],[4,35]]);
  assert.ok(items.every(i=>i.options[3].id==='unknown'&&(!i.reasonOptions||i.reasonOptions[3].id==='unknown')));
});
test('unknown is complete but missing is not scored',()=>{
  const unknown=Object.fromEntries(items.map(i=>[i.id,{choice:'unknown',...(i.reasonOptions?{reason:'unknown'}:{})}]));
  assert.equal(complete(unknown),true);
  assert.deepEqual(score(unknown),{total:0,reasonTotal:0});
  delete unknown.L01;
  assert.equal(complete(unknown),false);
  assert.deepEqual(score(unknown),{total:null,reasonTotal:null});
});
test('public question file contains no key or explanations',()=>{
  const publicSpec=JSON.parse(fs.readFileSync(new URL('../public/instrument-public.json',import.meta.url)));
  assert.deepEqual(publicSpec.items.map(i=>i.prompt),items.map(i=>i.prompt));
  assert.ok(publicSpec.items.every(i=>!Object.hasOwn(i,'answer')&&!Object.hasOwn(i,'reasonAnswer')&&!Object.hasOwn(i,'explanation')));
});
