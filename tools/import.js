import config from '../public/firebase-config.js';
import {initializeApp} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import {getAuth,signInWithEmailAndPassword,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {getFirestore,doc,getDoc,collection,writeBatch,getCountFromServer,Timestamp} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
const $=s=>document.querySelector(s),app=initializeApp(config),auth=getAuth(app),db=getFirestore(app),dataset='lauric_2026-06';
const status=s=>$('#status').textContent=s;
onAuthStateChanged(auth,async u=>{if(!u){$('#who').textContent='로그인 필요';$('#import').disabled=true;return}try{const t=await getDoc(doc(db,'teachers',u.uid));if(!t.exists()||t.data().active!==true)throw Error('교사 권한 문서가 없습니다.');$('#who').textContent=`${u.email} · 교사 권한 확인`;$('#password').value='';$('#import').disabled=false}catch(e){status(e.message);$('#import').disabled=true}});
$('#login').onclick=async()=>{try{status('로그인 중');await signInWithEmailAndPassword(auth,$('#email').value,$('#password').value)}catch(e){status(e.message)}};
const convert=(v,key)=>{
  if(Array.isArray(v))return v.map(x=>convert(x,''));
  if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,convert(x,k)]));
  if(typeof v==='string'&&key.endsWith('_at')&&/^\d{4}-\d\d-\d\dT/.test(v))return Timestamp.fromDate(new Date(v));
  return v;
};
$('#import').onclick=async()=>{
  const button=$('#import');button.disabled=true;
  try{
    const file=$('#file').files[0];if(!file)throw Error('sanitized-seed.json을 선택하세요.');
    const seed=JSON.parse(await file.text()),entries=Object.entries(seed).flatMap(([name,docs])=>Object.entries(docs).map(([id,value])=>({name,id,value})));
    if(entries.length!==2881||Object.keys(seed).length!==8)throw Error('예상한 8개 컬렉션·2,881개 문서와 다릅니다.');
    if(/synth|synthesis|synthetic|level|수준|합성|가상|우수|미진/i.test(JSON.stringify(seed)))throw Error('제거 대상 용어가 남았습니다.');
    for(let offset=0;offset<entries.length;offset+=350){
      const batch=writeBatch(db);
      for(const {name,id,value} of entries.slice(offset,offset+350))batch.set(doc(db,'studyImports',dataset,name,id),convert(value,''));
      await batch.commit();status(`${Math.min(offset+350,entries.length)} / ${entries.length}개 저장`);
    }
    const actual={};for(const name of Object.keys(seed))actual[name]=(await getCountFromServer(collection(db,'studyImports',dataset,name))).data().count;
    const expected=Object.fromEntries(Object.entries(seed).map(([name,docs])=>[name,Object.keys(docs).length]));
    if(JSON.stringify(actual)!==JSON.stringify(expected))throw Error(`검증 불일치: ${JSON.stringify(actual)}`);
    status(`완료: ${JSON.stringify(actual)} · 합계 ${Object.values(actual).reduce((a,b)=>a+b,0)}개`);
  }catch(e){status(`중단: ${e.message}`)}finally{button.disabled=false}
};
