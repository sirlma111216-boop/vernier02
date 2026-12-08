const {onCall, HttpsError} = require('firebase-functions/v2/https');
const {initializeApp} = require('firebase-admin/app');
const {getFirestore,FieldValue} = require('firebase-admin/firestore');
const crypto = require('crypto');
initializeApp();
const db = getFirestore();
const region = 'asia-northeast3';
const call = fn => onCall({region, enforceAppCheck:false}, async request => {
  if (!request.auth) throw new HttpsError('unauthenticated','로그인이 필요합니다.');
  return fn(request.data || {}, request.auth);
});
const requireText = (v,n,max=80) => { if (typeof v !== 'string' || !v.trim() || v.length > max) throw new HttpsError('invalid-argument',`${n}이 올바르지 않습니다.`); return v.trim(); };
const teacher = auth => { if (auth.token.teacher !== true || auth.token.firebase?.sign_in_provider === 'anonymous') throw new HttpsError('permission-denied','교사 권한이 필요합니다.'); };
const member = async (classId,uid) => { const snap=await db.doc(`classes/${classId}/students/${uid}`).get(); if(!snap.exists) throw new HttpsError('permission-denied','학급 소속이 아닙니다.'); return snap.data(); };
const instrument = import('./instrument.mjs');
const validAnswers = async a => {
  if(!a || typeof a!=='object' || Object.keys(a).length!==10)return false;
  const {items}=await instrument;
  return items.every(i=>a[i.id]&&i.options.some(o=>o.id===a[i.id].choice)&&(!i.reasonOptions||i.reasonOptions.some(o=>o.id===a[i.id].reason)));
};

exports.createClass = call(async (data,auth) => {
  teacher(auth);
  const title=requireText(data.title,'학급 이름');
  const classId=crypto.randomUUID();
  const classCode=crypto.randomBytes(12).toString('base64url');
  const groupCodes=Array.from({length:Math.max(1,Math.min(30,Number(data.groupCount)||1))},()=>crypto.randomBytes(12).toString('base64url'));
  const ref=db.doc(`classes/${classId}`);
  const batch=db.batch();
  const start=Number(data.startTemp)||48,stop=Number(data.stopTemp)||38,sampleMs=Number(data.sampleMs)||1000;
  if(start<40||start>70||stop<20||stop>42||stop>=start||sampleMs<500||sampleMs>5000)throw new HttpsError('invalid-argument','측정 설정 범위를 확인하세요.');
  batch.set(ref,{title,teacherUid:auth.uid,classCodeHash:hash(classCode),groupCount:groupCodes.length,requiredRuns:Math.max(1,Math.min(5,Number(data.requiredRuns)||1)),teacherSettings:{start,stop,sampleMs},createdAt:FieldValue.serverTimestamp()});
  groupCodes.forEach((code,i)=>batch.set(ref.collection('groups').doc(String(i+1)),{label:`${i+1}모둠`,codeHash:hash(code),maxMembers:Math.max(1,Math.min(10,Number(data.groupSize)||2)),memberCount:0}));
  await batch.commit();
  return {classId,classCode,groups:groupCodes.map((code,i)=>({groupId:String(i+1),code}))};
});
const hash = s => crypto.createHash('sha256').update(s).digest('hex');

exports.joinClass = call(async (data,auth) => {
  const classId=requireText(data.classId,'학급 ID');
  const code=requireText(data.classCode,'학급 코드');
  const groupId=requireText(data.groupId,'모둠 ID');
  const groupCode=requireText(data.groupCode,'모둠 코드');
  const studentCode=requireText(data.studentCode,'익명 학생 코드',30);
  const classRef=db.doc(`classes/${classId}`), groupRef=classRef.collection('groups').doc(groupId), memberRef=classRef.collection('students').doc(auth.uid);
  await db.runTransaction(async tx=>{
    const [c,g,m]=await Promise.all([tx.get(classRef),tx.get(groupRef),tx.get(memberRef)]);
    if(!c.exists || c.data().classCodeHash!==hash(code) || !g.exists || g.data().codeHash!==hash(groupCode)) throw new HttpsError('permission-denied','학급·모둠 코드를 확인하세요.');
    if(m.exists) { if(m.data().groupId!==groupId) throw new HttpsError('failed-precondition','이미 다른 모둠에 참가했습니다.'); return; }
    if(g.data().memberCount>=g.data().maxMembers) throw new HttpsError('resource-exhausted','모둠 정원이 찼습니다.');
    tx.create(memberRef,{uid:auth.uid,studentCode,groupId,joinedAt:FieldValue.serverTimestamp()});
    tx.update(groupRef,{memberCount:FieldValue.increment(1)});
  });
  return {classId,groupId,studentCode};
});

exports.saveResponse = call(async (data,auth) => {
  const classId=requireText(data.classId,'학급 ID');
  const phase=data.phase;
  if(!['pre','post','delayed_post','current'].includes(phase) || !(await validAnswers(data.answers))) throw new HttpsError('invalid-argument','검사 응답이 완결되지 않았습니다.');
  const m=await member(classId,auth.uid);
  const ref=db.doc(`classes/${classId}/students/${auth.uid}/responses/${phase}`);
  const now=FieldValue.serverTimestamp();
  const entry={instrumentId:'lauric-concept',instrumentVersion:'v1.0',phase,classId,groupId:m.groupId,studentUid:auth.uid,studentCode:m.studentCode,answers:data.answers,submittedAt:now,exposedBeforeSubmission:Boolean(data.exposed),revision:0};
  await db.runTransaction(async tx=>{
    const old=await tx.get(ref);
    if(old.exists) throw new HttpsError('already-exists','최초 제출은 보존됩니다. 재제출은 교사에게 문의하세요.');
    if(phase==='post') {
      const pre=await tx.get(db.doc(`classes/${classId}/students/${auth.uid}/responses/pre`));
      if(!pre.exists) throw new HttpsError('failed-precondition','사전 검사를 먼저 완료하세요.');
      const work=await tx.get(db.doc(`classes/${classId}/students/${auth.uid}/work/conclusion`));
      if(!work.exists) throw new HttpsError('failed-precondition','탐구와 자기 결론을 먼저 완료하세요.');
    }
    tx.create(ref,entry);
  });
  return {saved:true,phase};
});

exports.reviseResponse = call(async (data,auth) => {
  teacher(auth);
  const classId=requireText(data.classId,'학급 ID'), uid=requireText(data.uid,'학생 UID'), phase=requireText(data.phase,'검사 단계');
  const reason=requireText(data.reason,'수정 사유',300);
  if(!(await validAnswers(data.answers))) throw new HttpsError('invalid-argument','완결 응답이 필요합니다.');
  const c=await db.doc(`classes/${classId}`).get();
  if(!c.exists || c.data().teacherUid!==auth.uid) throw new HttpsError('permission-denied','담당 교사가 아닙니다.');
  const ref=db.doc(`classes/${classId}/students/${uid}/responses/${phase}`);
  await db.runTransaction(async tx=>{
    const old=await tx.get(ref); if(!old.exists) throw new HttpsError('not-found','최초 응답이 없습니다.');
    const revision=(old.data().revision||0)+1;
    tx.create(ref.collection('revisions').doc(String(revision)),{answers:data.answers,reason,revision,editedBy:auth.uid,editedAt:FieldValue.serverTimestamp()});
    tx.update(ref,{revision});
  });
  return {saved:true};
});

exports.markExposure = call(async (data,auth) => {
  teacher(auth);
  const classId=requireText(data.classId,'학급 ID'),uid=requireText(data.uid,'학생 UID'),phase=requireText(data.phase,'검사 단계');
  const reason=requireText(data.reason,'노출 사유',300);
  if(!['pre','post'].includes(phase))throw new HttpsError('invalid-argument','검사 단계를 확인하세요.');
  const c=await db.doc(`classes/${classId}`).get();if(!c.exists||c.data().teacherUid!==auth.uid)throw new HttpsError('permission-denied','담당 교사가 아닙니다.');
  const ref=db.doc(`classes/${classId}/students/${uid}/responses/${phase}`),old=await ref.get();if(!old.exists)throw new HttpsError('not-found','검사 기록이 없습니다.');
  await ref.collection('exposure').add({reason,markedBy:auth.uid,markedAt:FieldValue.serverTimestamp()});
  await ref.update({exposedBeforeSubmission:true,exposureReason:reason});return {saved:true};
});

exports.getStudentState = call(async (data,auth) => {
  const classId=requireText(data.classId,'학급 ID');
  const m=await member(classId,auth.uid);
  const base=db.doc(`classes/${classId}/students/${auth.uid}`);
  const [pre,post,batch,ack]=await Promise.all([base.collection('responses').doc('pre').get(),base.collection('responses').doc('post').get(),db.doc(`classes/${classId}/groups/${m.groupId}/batches/current`).get(),base.collection('ack').doc('current').get()]);
  const classSnap=await db.doc(`classes/${classId}`).get();
  return {member:{studentCode:m.studentCode,groupId:m.groupId},requiredRuns:classSnap.data().requiredRuns||1,teacherSettings:classSnap.data().teacherSettings||{start:48,stop:38,sampleMs:1000},preSubmitted:pre.exists,postSubmitted:post.exists,batch:pre.exists&&batch.exists?batch.data():null,ackRevision:ack.exists?ack.data().revision:null};
});

exports.claimExperimenter = call(async (data,auth) => {
  const classId=requireText(data.classId,'학급 ID'), experimentId=requireText(data.experimentId,'실험 ID');
  const m=await member(classId,auth.uid);
  const pre=await db.doc(`classes/${classId}/students/${auth.uid}/responses/pre`).get();if(!pre.exists)throw new HttpsError('failed-precondition','사전 검사가 필요합니다.');
  const ref=db.doc(`classes/${classId}/groups/${m.groupId}/experiments/${experimentId}`);
  await db.runTransaction(async tx=>{const old=await tx.get(ref); if(old.exists&&old.data().experimenterUid!==auth.uid) throw new HttpsError('failed-precondition','이미 실험자가 정해졌습니다.'); if(!old.exists) tx.create(ref,{experimenterUid:auth.uid,createdAt:FieldValue.serverTimestamp()});});
  return {experimenter:true};
});

exports.publishBatch = call(async (data,auth) => {
  const classId=requireText(data.classId,'학급 ID'), experimentId=requireText(data.experimentId,'실험 ID'), batchId=requireText(data.batchId,'묶음 ID'), requestId=requireText(data.requestId,'요청 ID');
  const m=await member(classId,auth.uid);
  const runs=data.runs;
  if(!Array.isArray(runs)||runs.length<1||runs.length>10||runs.some(r=>!Array.isArray(r.samples)||r.samples.length<2||r.samples.length>3000||r.samples.some(s=>!Number.isFinite(s.t)||!Number.isFinite(s.v)||s.v< -40||s.v>150)||(!r.deleted&&(r.demo||r.partial)))) throw new HttpsError('invalid-argument','완결된 실측 묶음이 올바르지 않습니다.');
  const base=`classes/${classId}/groups/${m.groupId}`;
  const pre=await db.doc(`classes/${classId}/students/${auth.uid}/responses/pre`).get();if(!pre.exists)throw new HttpsError('failed-precondition','사전 검사가 필요합니다.');
  const cls=await db.doc(`classes/${classId}`).get();if(runs.filter(r=>!r.deleted).length<(cls.data().requiredRuns||1))throw new HttpsError('failed-precondition','필요 회차가 부족합니다.');
  const exp=await db.doc(`${base}/experiments/${experimentId}`).get();
  if(!exp.exists||exp.data().experimenterUid!==auth.uid) throw new HttpsError('permission-denied','이 실험의 실험자만 공유할 수 있습니다.');
  const ref=db.doc(`${base}/batches/current`);
  return db.runTransaction(async tx=>{
    const old=await tx.get(ref);
    if(old.exists&&old.data().requestId===requestId) return {revision:old.data().revision,batchId};
    const revision=old.exists?old.data().revision+1:1;
    if(old.exists) tx.create(db.doc(`${base}/batches/history_${old.data().revision}`),old.data());
    const value={classId,groupId:m.groupId,experimentId,batchId,revision,requestId,runs,complete:true,publishedAt:FieldValue.serverTimestamp(),source:runs.some(r=>r.demo)?'demo':'sensor'};
    tx.set(ref,value);
    return {revision,batchId};
  });
});

exports.ackBatch = call(async (data,auth) => {
  const classId=requireText(data.classId,'학급 ID');const m=await member(classId,auth.uid);
  const pre=await db.doc(`classes/${classId}/students/${auth.uid}/responses/pre`).get();if(!pre.exists)throw new HttpsError('failed-precondition','사전 검사가 필요합니다.');
  const batch=await db.doc(`classes/${classId}/groups/${m.groupId}/batches/current`).get();
  if(!batch.exists||!batch.data().complete||Number(data.revision)!==batch.data().revision) throw new HttpsError('failed-precondition','새 묶음을 다시 확인하세요.');
  await db.doc(`classes/${classId}/students/${auth.uid}/ack/current`).set({revision:batch.data().revision,batchId:batch.data().batchId,confirmedAt:FieldValue.serverTimestamp()});
  return {saved:true};
});

exports.saveReflection = call(async (data,auth) => {
  const classId=requireText(data.classId,'학급 ID'); await member(classId,auth.uid);
  const pre=await db.doc(`classes/${classId}/students/${auth.uid}/responses/pre`).get();if(!pre.exists)throw new HttpsError('failed-precondition','사전 검사가 필요합니다.');
  const reflection=JSON.stringify(data.reflection||{});if(reflection.length>10000)throw new HttpsError('invalid-argument','응답이 너무 큽니다.');
  await db.doc(`classes/${classId}/students/${auth.uid}/work/conclusion`).set({reflection:data.reflection,updatedAt:FieldValue.serverTimestamp()});return {saved:true};
});

exports.teacherExport = call(async (data,auth)=>{
  teacher(auth); const classId=requireText(data.classId,'학급 ID');const c=await db.doc(`classes/${classId}`).get();if(!c.exists||c.data().teacherUid!==auth.uid)throw new HttpsError('permission-denied','담당 교사가 아닙니다.');
  const {items,score}=await instrument;
  const students=await c.ref.collection('students').get();const rows=[];
  for(const s of students.docs){const [pre,post]=await Promise.all([s.ref.collection('responses').doc('pre').get(),s.ref.collection('responses').doc('post').get()]);rows.push({uid:s.id,studentCode:s.data().studentCode,groupId:s.data().groupId,pre:pre.exists?pre.data():null,post:post.exists?post.data():null});}
  const paired=rows.map(r=>{
    const sameVersion=r.pre?.instrumentVersion==='v1.0'&&r.post?.instrumentVersion==='v1.0';
    const complete=sameVersion&&r.pre.answers&&r.post.answers&&items.every(i=>r.pre.answers[i.id]?.choice&&r.post.answers[i.id]?.choice&&(!i.reasonOptions||r.pre.answers[i.id]?.reason&&r.post.answers[i.id]?.reason));
    const exposed=Boolean(r.pre?.exposedBeforeSubmission||r.post?.exposedBeforeSubmission);
    const exclusion=!r.pre?'사전 누락':!r.post?'사후 누락':!sameVersion?'버전 차이':!complete?'문항 누락':exposed?'정답 노출':null;
    return {studentCode:r.studentCode,groupId:r.groupId,exclusion,preTotal:exclusion?null:score(r.pre.answers).total,postTotal:exclusion?null:score(r.post.answers).total,preReason:exclusion?null:score(r.pre.answers).reasonTotal,postReason:exclusion?null:score(r.post.answers).reasonTotal};
  });
  const itemSummary=items.map(i=>{
    const eligible=rows.filter(r=>r.pre?.instrumentVersion==='v1.0'&&r.post?.instrumentVersion==='v1.0'&&r.pre.answers?.[i.id]?.choice&&r.post.answers?.[i.id]?.choice&&!r.pre.exposedBeforeSubmission&&!r.post.exposedBeforeSubmission);
    const preCorrect=eligible.filter(r=>r.pre.answers[i.id].choice===i.answer).length,postCorrect=eligible.filter(r=>r.post.answers[i.id].choice===i.answer).length;
    return {id:i.id,n:eligible.length,preCorrect,postCorrect,preUnknown:eligible.filter(r=>r.pre.answers[i.id].choice==='unknown').length,postUnknown:eligible.filter(r=>r.post.answers[i.id].choice==='unknown').length,wrongToRight:eligible.filter(r=>r.pre.answers[i.id].choice!==i.answer&&r.post.answers[i.id].choice===i.answer).length,rightToWrong:eligible.filter(r=>r.pre.answers[i.id].choice===i.answer&&r.post.answers[i.id].choice!==i.answer).length,bothAnswerAndReasonPre:i.reasonOptions?eligible.filter(r=>r.pre.answers[i.id].choice===i.answer&&r.pre.answers[i.id].reason===i.reasonAnswer).length:null,bothAnswerAndReasonPost:i.reasonOptions?eligible.filter(r=>r.post.answers[i.id].choice===i.answer&&r.post.answers[i.id].reason===i.reasonAnswer).length:null};
  });
  const groups=await c.ref.collection('groups').get();const measurements=[];
  for(const g of groups.docs){const b=await g.ref.collection('batches').doc('current').get();if(b.exists)measurements.push({groupId:g.id,...b.data()});}
  return {manifest:{instrumentId:'lauric-concept',instrumentVersion:'v1.0',classId,exportedAt:new Date().toISOString(),definitions:'총점 n: 노출·버전차이·누락 제외 사전/사후 10문항 완결 개인 수. 문항별 n: 해당 문항 사전/사후 응답 개인 수. 모둠 측정 n은 measurements 수.'},students:rows.map(({uid,studentCode,groupId})=>({studentCode,groupId})),groups:groups.docs.map(g=>({groupId:g.id,label:g.data().label})),measurements,responses_long:rows.flatMap(r=>['pre','post'].flatMap(phase=>items.map(i=>r[phase]?({studentCode:r.studentCode,groupId:r.groupId,phase,itemId:i.id,version:r[phase].instrumentVersion,choice:r[phase].answers?.[i.id]?.choice||null,reason:r[phase].answers?.[i.id]?.reason||null,unknown:r[phase].answers?.[i.id]?.choice==='unknown',revision:r[phase].revision,exposed:r[phase].exposedBeforeSubmission}):null).filter(Boolean))),paired_scores:paired,item_summary:itemSummary};
});

