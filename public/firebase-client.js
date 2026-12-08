// Spark 플랜: 학생 인증 + Firestore 보안 규칙. Cloud Functions 호출 없음.
const version='13.4.0';
let service=null;
export async function connectFirebase(){
  if(service)return service;
  let config;
  try{config=(await import('./firebase-config.js')).default;}catch{return null;}
  if(!config?.apiKey||config.apiKey==='REPLACE_ME')return null;
  const [{initializeApp},{getAuth,signInAnonymously,onAuthStateChanged},fs]=await Promise.all([
    import(`https://www.gstatic.com/firebasejs/${version}/firebase-app.js`),
    import(`https://www.gstatic.com/firebasejs/${version}/firebase-auth.js`),
    import(`https://www.gstatic.com/firebasejs/${version}/firebase-firestore.js`)
  ]);
  const app=initializeApp(config),auth=getAuth(app),db=fs.getFirestore(app);
  await new Promise((resolve,reject)=>{const off=onAuthStateChanged(auth,u=>{off();resolve(u)},reject)});
  if(!auth.currentUser)await signInAnonymously(auth);
  const uid=auth.currentUser.uid;
  const classRef=id=>fs.doc(db,'classes',id);
  const studentRef=id=>fs.doc(db,'classes',id,'students',uid);
  const groupRef=(id,gid)=>fs.doc(db,'classes',id,'groups',gid);
  const responseRef=(id,phase)=>fs.doc(db,'classes',id,'students',uid,'responses',phase);
  const present=async ref=>{const snap=await fs.getDoc(ref);return snap.exists()?snap.data():null};
  const handlers={
    async joinClass({classId,groupId,studentCode}){
      if(!classId||!groupId||!studentCode?.trim()||studentCode.length>30)throw Error('학급·모둠 코드와 익명 학생 코드를 확인하세요.');
      const g=groupRef(classId,groupId),m=studentRef(classId);
      await fs.runTransaction(db,async tx=>{
        const group=await tx.get(g),member=await tx.get(m);
        if(!group.exists())throw Error('모둠 코드를 찾을 수 없습니다.');
        if(member.exists()){if(member.data().groupId!==groupId)throw Error('이미 다른 모둠에 가입했습니다.');return;}
        if(group.data().memberCount>=group.data().maxMembers)throw Error('모둠 정원이 찼습니다.');
        tx.set(m,{uid,groupId,studentCode:studentCode.trim(),joinedAt:fs.serverTimestamp()});
        tx.update(g,{memberCount:group.data().memberCount+1});
      });
      return {classId,groupId,studentCode:studentCode.trim()};
    },
    async getStudentState({classId}){
      const m=await present(studentRef(classId));if(!m)throw Error('학급 가입 기록을 확인할 수 없습니다.');
      const pre=await present(responseRef(classId,'pre')),post=await present(responseRef(classId,'post'));
      const c=await present(classRef(classId));
      let batch=null,ack=null;
      if(pre){batch=await present(fs.doc(db,'classes',classId,'groups',m.groupId,'batches','current'));ack=await present(fs.doc(db,'classes',classId,'students',uid,'ack','current'));}
      return {member:{studentCode:m.studentCode,groupId:m.groupId},requiredRuns:c?.requiredRuns||1,teacherSettings:c?.teacherSettings||{start:48,stop:38,sampleMs:1000},preSubmitted:!!pre,postSubmitted:!!post,batch,ackRevision:ack?.revision??null};
    },
    async saveResponse({classId,phase,answers,exposed=false}){
      if(!['pre','post'].includes(phase))throw Error('검사 단계를 확인하세요.');
      const m=await present(studentRef(classId));if(!m)throw Error('먼저 학급에 가입하세요.');
      const ref=responseRef(classId,phase);
      await fs.runTransaction(db,async tx=>{
        const old=await tx.get(ref);if(old.exists())throw Error('최초 응답이 이미 제출되었습니다.');
        if(phase==='post'){
          const pre=await tx.get(responseRef(classId,'pre'));
          const conclusion=await tx.get(fs.doc(db,'classes',classId,'students',uid,'work','conclusion'));
          if(!pre.exists()||!conclusion.exists())throw Error('탐구와 자기 결론을 먼저 완료하세요.');
        }
        tx.set(ref,{instrumentId:'lauric-concept',instrumentVersion:'v1.0',phase,classId,groupId:m.groupId,studentUid:uid,studentCode:m.studentCode,answers,submittedAt:fs.serverTimestamp(),exposedBeforeSubmission:Boolean(exposed),revision:0});
      });
      return {saved:true,phase};
    },
    async claimExperimenter({classId,experimentId}){
      const m=await present(studentRef(classId));if(!m)throw Error('학급 가입 기록이 없습니다.');
      if(!(await present(responseRef(classId,'pre'))))throw Error('사전 검사를 먼저 완료하세요.');
      const ref=groupRef(classId,m.groupId);
      await fs.runTransaction(db,async tx=>{
        const g=await tx.get(ref);if(!g.exists())throw Error('모둠이 없습니다.');
        if(g.data().experimenterUid&&g.data().experimenterUid!==uid)throw Error('이미 다른 실험자가 지정되었습니다.');
        if(!g.data().experimenterUid)tx.update(ref,{experimenterUid:uid,experimentId});
      });
      return {experimenter:true};
    },
    async publishBatch({classId,experimentId,batchId,requestId,runs}){
      const m=await present(studentRef(classId));if(!m)throw Error('학급 가입 기록이 없습니다.');
      const c=await present(classRef(classId)),g=await present(groupRef(classId,m.groupId));
      const active=runs?.filter(r=>!r.deleted)||[];
      if(g?.experimenterUid!==uid||g.experimentId!==experimentId)throw Error('이 실험의 실험자만 발행할 수 있습니다.');
      if(active.length<(c?.requiredRuns||1)||active.some(r=>r.demo||r.partial||!Array.isArray(r.samples)||r.samples.length<2)||active.reduce((n,r)=>n+r.samples.length,0)>3000)throw Error('완료된 실측 회차와 전체 측정점 3,000개 제한을 확인하세요.');
      const ref=fs.doc(db,'classes',classId,'groups',m.groupId,'batches','current');
      return fs.runTransaction(db,async tx=>{
        const old=await tx.get(ref);
        if(old.exists()&&old.data().requestId===requestId)return {revision:old.data().revision,batchId:old.data().batchId};
        const revision=old.exists()?old.data().revision+1:1;
        if(old.exists())tx.set(fs.doc(db,'classes',classId,'groups',m.groupId,'batches','history_'+old.data().revision),old.data());
        tx.set(ref,{classId,groupId:m.groupId,experimentId,batchId,revision,requestId,runs,complete:true,publishedAt:fs.serverTimestamp(),source:'sensor'});
        return {revision,batchId};
      });
    },
    async ackBatch({classId,revision}){
      const m=await present(studentRef(classId));if(!m)throw Error('학급 가입 기록이 없습니다.');
      const batch=await present(fs.doc(db,'classes',classId,'groups',m.groupId,'batches','current'));
      if(!batch?.complete||batch.revision!==revision)throw Error('최신 공유 묶음을 다시 확인하세요.');
      await fs.setDoc(fs.doc(db,'classes',classId,'students',uid,'ack','current'),{revision,batchId:batch.batchId,confirmedAt:fs.serverTimestamp()});
      return {saved:true};
    },
    async saveReflection({classId,reflection}){
      if(JSON.stringify(reflection).length>10000)throw Error('개인 답이 너무 큽니다.');
      await fs.setDoc(fs.doc(db,'classes',classId,'students',uid,'work','conclusion'),{reflection,updatedAt:fs.serverTimestamp()});
      return {saved:true};
    }
  };
  service={uid,call:async(name,data)=>{if(!handlers[name])throw Error('지원하지 않는 작업입니다.');return handlers[name](data)}};
  return service;
}
