import {test} from 'node:test';
import assert from 'node:assert/strict';
import {onRequestPost} from '../functions/api/evaluate.js';
import {onRequestGet} from '../functions/api/share-config.js';

test('legacy AI route is closed without parsing or forwarding data',async()=>{
  const response=await onRequestPost({request:{json(){throw Error('must not parse')}},env:{}});
  assert.equal(response.status,503);
  assert.equal((await response.json()).code,'student_ai_paused');
});
test('legacy Supabase configuration is not exposed',async()=>{
  const response=await onRequestGet({env:{SUPABASE_URL:'sensitive',SUPABASE_ANON_KEY:'sensitive'}});
  assert.equal(response.status,410);
  assert.deepEqual(await response.json(),{error:'supabase_disconnected'});
});
