# 로르산 냉각 곡선 탐구

중학교 3학년 로르산 냉각·응고 실험 앱. 연구자 개발 초안 `lauric-concept` `v1.0` 사전 검사 → 예상 → 센서 측정·모둠 공유 → 그래프 분석·자기 결론 → 사후 검사 → 탐구 노트 순서로 진행한다. 생성형 AI 평가는 사용하지 않는다.

## Firebase Spark 무료 요금제 구조

- `public/`: Cloudflare Pages 또는 다른 정적 호스팅에 배포할 학생·교사 웹 앱. Firebase Authentication과 Firestore 클라이언트 SDK만 사용한다.
- `public/review.html`: 심사위원용 12단계 안내 체험. 로그인·센서·Firebase 쓰기 없이 앱 흐름을 시연하고, 마지막에 `review-stats.json`의 6개 반 집계만 표시한다. 배포 주소는 `https://vernier02.labbitory.com/review.html`이다.
- `firestore.rules`: 교사, 학생, 모둠, 실험자, 최초 응답의 접근 권한을 제한한다. Cloud Functions가 필요 없다.
- `teacher-answer-key.json`: 교사 전용 문항 정답 키. **`public/`에 복사하지 않는다.** 교사 화면에서 Firestore `answerKeys/lauric-v1`에 한 번 설치한다.
- `firebase-functions/`: Blaze 요금제용 이전 구현을 참고 자료로 보존한다. 현재 `firebase.json` 배포 대상이 아니다.
- `cloud-run/`, `supabase/`: 과거 구현 이력. 새 앱은 호출하지 않는다. `/api/evaluate`는 503, `/api/share-config`는 410이다.

Spark 플랜에도 Firestore 읽기·쓰기·저장 용량의 무료 할당량이 있다. 측정값을 과도하게 수집하지 않도록 한 묶음 최대 3,000점·10회로 제한한다. 학급마다 사용량을 Firebase Console에서 확인한다. 실시간 리스너를 쓰지 않고 필요한 화면에서만 읽는다. 실제 실험 전 학생·교사 브라우저에서 접근 흐름을 검증한다.

## `rauric` 연결 순서

1. Firebase Console에서 `rauric` 프로젝트를 연다. 2026-12-08 기준 Authentication의 **익명**, **이메일/비밀번호** 제공업체와 기본 Firestore 데이터베이스(서울)가 생성되어 있다.
2. 웹 공개 구성은 `public/firebase-config.js`에 있다. Firebase 웹 구성값은 브라우저에서 사용하므로 Git 기반 정적 배포에도 포함한다. 서비스 계정 키와 교사 비밀번호는 넣지 않는다.
3. `rauric` 프로젝트에는 2026-12-08에 `firestore.rules`를 콘솔에서 게시했다. 이후 규칙을 바꾸면 저장소 루트에서 `npx firebase-tools login`, `npx firebase-tools use rauric`, `npx firebase-tools deploy --only firestore:rules`를 실행한다. `firebase.json`은 Firestore 규칙만 배포한다.
4. 교사 이메일/비밀번호 계정 `sirlma111216@gmail.com`과 해당 UID의 `teachers/{교사_UID}` 문서(Boolean `active = true`)를 2026-12-08에 만들었다. 앱의 보안 규칙은 클라이언트의 교사 문서 생성을 거부한다. 추가 교사는 Firebase Console 관리자가 같은 절차로 등록한다.
5. 교사 전용 `answerKeys/lauric-v1` 문서도 2026-12-08에 설치했다. `https://rauric.web.app/teacher.html`에서 교사 계정으로 로그인하면 기록 조회·점수 내보내기가 가능하다. 같은 화면의 **6개 반 응답 대시보드**에서 별도 저장된 자료의 반별 요약, 문항별 정답률, 학생별 응답과 CSV를 볼 수 있다. 문항 버전이 변경되면 `teacher-answer-key.json`을 선택하여 정답 키를 다시 설치한다. 학생 앱에는 정답·점수를 표시하지 않는다.
6. 교사 화면에서 학급 이름·모둠 수·정원·측정 설정을 정해 학급을 생성한다. 발급된 `classId`가 **학급 초대 코드**, 각 `groupId`가 **모둠 초대 코드**다. 두 값은 무작위 UUID이므로 해당 학생에게만 전달하고 공개 게시하지 않는다. 학생은 두 코드와 별도의 익명 학생 코드를 입력한다.
7. Authentication → Settings → Authorized domains에 배포 도메인을 추가한다. 정적 사이트는 `public/`을 배포한다. 웹 Bluetooth 센서는 지원 브라우저의 HTTPS 또는 localhost에서 사용한다.
8. 두 학생 브라우저와 교사 브라우저로 가입, 사전 제출, 실험자 지정, 측정 공유, 개인 결론, 사후 제출, 교사 내보내기를 리허설한다. Firebase 사용량과 규칙 거부 로그를 확인한 뒤 실제 수업에 적용한다.

Windows PowerShell 예:

```powershell
cd 'C:\Users\pc\OneDrive\OneDrive - 경희여자중학교\rauric\vernier02'
npx firebase-tools login
npx firebase-tools use rauric
npx firebase-tools deploy --only firestore:rules
```

## 기록과 분석

사전·사후 최초 제출은 Firestore에서 수정·삭제할 수 없다. 교사 내보내기는 총점 10점과 별도의 답+까닭 3점 지표를 계산한다. 총점의 짝 비교는 사전·사후 10문항 완결, 동일 버전, 정답 미노출 개인만 포함한다. 앱의 로컬 저장은 진행 복구용이며 고부담 시험 보안 수단이 아니다. 정답 키가 공개 Git 저장소의 루트에 있다면 연구 대상자가 열람할 수 있으므로 운영 전 저장소 접근 권한을 제한하거나 별도 비공개 위치에 보관한다.

과거 Supabase 자료는 새 Firebase 시행으로 자동 이관하지 않는다. 기존 자료가 필요하면 별도로 백업하고 출처·측정 시점·스키마를 보존해 검토한다. Cloudflare의 앱 전용 `SUPABASE_URL`, `SUPABASE_ANON_KEY` 환경변수는 다른 앱의 사용 여부를 확인한 뒤 제거할 수 있다.

## 로컬 개발

`npx http-server public -p 8123 -c-1`로 실행한다. `file://` 더블클릭에서는 모듈·Firebase가 작동하지 않는다. 기본 검사는 `node --test tests/*.test.mjs`다.
