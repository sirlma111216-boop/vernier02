// 관리자 PC에서만 실행. Firebase 서비스 계정 파일은 저장소/public에 두지 않는다.
// GOOGLE_APPLICATION_CREDENTIALS 또는 gcloud ADC가 필요하다.
const {initializeApp,applicationDefault}=require('firebase-admin/app');
const {getAuth}=require('firebase-admin/auth');
const uid=process.argv[2];
if(!uid){console.error('사용법: node set-teacher-claim.cjs <교사_UID>');process.exit(1);}
initializeApp({credential:applicationDefault()});
getAuth().getUser(uid).then(user=>{
  if(user.providerData.length===0)throw Error('익명 계정에는 교사 권한을 부여할 수 없습니다.');
  return getAuth().setCustomUserClaims(uid,{...user.customClaims,teacher:true});
}).then(()=>console.log('teacher claim set; 교사는 다시 로그인해야 합니다.')).catch(e=>{console.error(e);process.exitCode=1});

