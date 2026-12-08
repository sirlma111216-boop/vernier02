import {readFile,writeFile,mkdir} from 'node:fs/promises';
const source=JSON.parse(await readFile(new URL('../import-data/source-seed.json',import.meta.url)));
const strip=value=>{
  if(Array.isArray(value))return value.map(strip);
  if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).filter(([key])=>!/synth|synthesis|synthetic|level|수준|합성|가상/i.test(key)).map(([key,v])=>[key,strip(v)]));
  return value;
};
const clean=strip(source);
const text=JSON.stringify(clean);
if(/synth|synthesis|synthetic|level|수준|합성|가상|우수|미진/i.test(text))throw Error('제거 대상 용어가 남았습니다.');
const counts=Object.fromEntries(Object.entries(clean).map(([name,docs])=>[name,Object.keys(docs).length]));
if(Object.values(counts).reduce((a,b)=>a+b,0)!==2881)throw Error('문서 수가 원본과 다릅니다.');
await mkdir(new URL('../import-data/',import.meta.url),{recursive:true});
await writeFile(new URL('../import-data/sanitized-seed.json',import.meta.url),JSON.stringify(clean,null,2));
await writeFile(new URL('../import-data/manifest.json',import.meta.url),JSON.stringify({dataset:'lauric_2026-06',counts,total:2881,removed:['classes/*/level','classes/*/level_ko'],source:'로르산_응답_6개반_Firebase.zip'},null,2));
console.log(JSON.stringify({counts,total:2881}));
