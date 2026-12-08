import {readFile} from 'node:fs/promises';
import {homedir} from 'node:os';
import {join} from 'node:path';

const seed=JSON.parse(await readFile(new URL('../import-data/sanitized-seed.json',import.meta.url)));
const manifest=JSON.parse(await readFile(new URL('../import-data/manifest.json',import.meta.url)));
const text=JSON.stringify(seed);
if(manifest.total!==2881||Object.keys(seed).length!==8||/synth|synthesis|synthetic|level|수준|합성|가상|우수|미진|source_note/i.test(text))throw Error('정리된 자료 검증 실패');

const config=JSON.parse(await readFile(join(homedir(),'.config','configstore','firebase-tools.json')));
if(config.user?.email!=='sirlma111216@gmail.com')throw Error('예상한 Firebase 계정이 아닙니다.');
if(!config.tokens?.access_token||Date.now()>config.tokens.expires_at-60000)throw Error('Firebase CLI 토큰이 만료되었습니다.');
const token=config.tokens.access_token;
const root='https://firestore.googleapis.com/v1/projects/rauric/databases/(default)/documents';
const dataset='lauric_2026-06';
const encode=encodeURIComponent;
const value=(v,key='')=>{
  if(v===null)return {nullValue:null};
  if(typeof v==='boolean')return {booleanValue:v};
  if(typeof v==='number')return Number.isInteger(v)?{integerValue:String(v)}:{doubleValue:v};
  if(typeof v==='string')return key.endsWith('_at')&&/^\d{4}-\d\d-\d\dT/.test(v)?{timestampValue:new Date(v).toISOString()}:{stringValue:v};
  if(Array.isArray(v))return {arrayValue:{values:v.map(x=>value(x))}};
  if(typeof v==='object')return {mapValue:{fields:Object.fromEntries(Object.entries(v).map(([k,x])=>[k,value(x,k)]))}};
  throw Error(`지원하지 않는 값: ${key}`);
};
const request=async(url,options={})=>{
  const response=await fetch(url,{...options,headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json',...options.headers}});
  if(!response.ok)throw Error(`Firestore HTTP ${response.status}: ${(await response.text()).slice(0,500)}`);
  return response.json();
};
const entries=Object.entries(seed).flatMap(([collection,docs])=>Object.entries(docs).map(([id,data])=>({collection,id,data})));
if(entries.length!==manifest.total)throw Error('문서 수 불일치');
const writes=entries.map(({collection,id,data})=>({update:{name:`projects/rauric/databases/(default)/documents/studyImports/${dataset}/${collection}/${id}`,fields:Object.fromEntries(Object.entries(data).map(([k,v])=>[k,value(v,k)]))}}));
for(let offset=0;offset<writes.length;offset+=200){
  await request(`${root}:commit`,{method:'POST',body:JSON.stringify({writes:writes.slice(offset,offset+200)})});
  console.log(`저장 ${Math.min(offset+200,writes.length)}/${writes.length}`);
}
for(const [collection,expected] of Object.entries(manifest.counts)){
  const query={structuredAggregationQuery:{aggregations:[{alias:'total',count:{}}],structuredQuery:{from:[{collectionId:collection}],select:{fields:[]}}}};
  const result=await request(`${root}/studyImports/${dataset}:runAggregationQuery`,{method:'POST',body:JSON.stringify(query)});
  const count=Number(result[0]?.result?.aggregateFields?.total?.integerValue);
  if(count!==expected)throw Error(`${collection}: 예상 ${expected}, 실제 ${count}`);
  console.log(`검증 ${collection}: ${count}`);
}
console.log('완료: 8개 컬렉션, 2881개 문서');
