const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const steps=[['intro','시작'],['entry','입장'],['pre','사전 검사'],['predict','예상'],['safety','준비·안전'],['measure','측정'],['share','공유'],['analysis','분석'],['conclusion','결론'],['post','사후 검사'],['notes','탐구 노트'],['stats','6개 반 통계']];
const guide={
  intro:'심사위원용 체험은 별도 계정과 센서 없이 시작됩니다. 실제 학생 앱의 핵심 화면 순서를 짧게 압축했습니다.',
  entry:'실제 수업에서는 교사가 학급·모둠 코드를 발급하고 학생은 익명 코드를 입력합니다. 여기서는 가상의 모둠으로 바로 체험합니다.',
  pre:'실제 사전 검사는 선택 사항이며 10문항입니다. 시연에서는 대표 문항 하나를 체험하거나 건너뛸 수 있습니다. 답은 사후 검사 전까지 학생에게 채점해 보여주지 않습니다.',
  predict:'실측값을 보기 전에 그래프를 예상합니다. 이후 자기 예상과 관찰 자료를 비교할 수 있도록 순서를 고정했습니다.',
  safety:'뜨거운 물과 유리 기구를 사용하는 활동이므로 안전 확인을 별도 단계에 둡니다.',
  measure:'실제 수업에서는 모둠 대표가 Vernier 센서로 온도를 기록합니다. 이 시연의 그래프는 센서 실측이 아닌 미리 준비한 예시 곡선입니다.',
  share:'실제 수업에서는 측정한 모둠의 자료를 다른 모둠원이 함께 읽고 각자 해석합니다. 표시된 코드는 작동하지 않는 예시입니다.',
  analysis:'그래프의 평평한 구간을 직접 선택하고 관찰한 상태를 고릅니다. 그래프만으로 상태를 단정하지 않도록 실제 관찰 항목을 함께 묻습니다.',
  conclusion:'학생은 자신의 예상, 그래프 구간, 관찰 내용을 연결해 결론을 작성합니다. 단순 정답 확인보다 근거를 고르게 합니다.',
  post:'탐구 뒤 같은 개념을 다시 확인할 수 있습니다. 실제 앱의 사후 검사도 선택 사항이며, 참여할 경우 10문항을 제출합니다.',
  notes:'마지막에는 선택한 그래프 구간과 결론을 탐구 노트로 정리하고 인쇄할 수 있습니다.',
  stats:'이 집계는 Firebase에 적재한 6개 반 자료에서 계산한 값입니다. 이 시연에서 누른 답은 통계에 반영되지 않습니다.'
};
let index=0,spec=null,stats=null,timer=null;
const state={pre:'',preReason:'',prediction:'',safety:false,measured:false,measuring:false,segment:'',observation:'',conclusion:'',post:'',postReason:''};
function graph(animated=false,highlight=false){return `<svg class="graph ${animated?'animate':''}" viewBox="0 0 560 255" role="img" aria-label="시간이 흐르며 온도가 내려가고, 중간 구간에서 거의 일정하다가 다시 내려가는 예시 냉각 곡선"><line class="axis" x1="48" y1="20" x2="48" y2="220"/><line class="axis" x1="48" y1="220" x2="535" y2="220"/>${highlight?'<rect class="zone" x="200" y="28" width="190" height="190"/>':''}<polyline class="line" points="55,38 95,62 140,105 190,142 225,151 270,153 320,152 375,154 420,177 475,204 525,213"/><text x="9" y="25">온도 ℃</text><text x="470" y="245">시간 →</text><text x="115" y="207">A</text><text x="290" y="207">B</text><text x="445" y="207">C</text></svg>`}
const option=(name,value,label,selected)=>`<label class="choice"><input type="radio" name="${name}" value="${esc(value)}" ${selected===value?'checked':''}>${esc(label)}</label>`;
const q=id=>spec?.items.find(item=>item.id===id);
function content(key){
  if(key==='intro')return `<p class="eyebrow">체험 시작</p><h2>한 번의 탐구가 어떻게 진행될까요?</h2><p>학생은 사전 검사를 선택하거나 바로 실험을 시작할 수 있습니다. 모둠의 냉각 데이터를 보고 직접 구간을 골라 해석한 뒤, 결론을 쓰고 사후 검사 참여도 선택합니다.</p><div class="miniCards"><div><strong>12단계</strong><span>짧은 안내형 체험</span></div><div><strong>0개</strong><span>필요한 로그인·센서</span></div><div><strong>6개 반</strong><span>마지막에 집계 보기</span></div></div><p class="callout">아래 <b>다음 단계</b>를 누르거나 위 단계 이름을 눌러 이동하세요.</p>`;
  if(key==='entry')return `<p class="eyebrow">01 · 수업 입장</p><h2>학급과 모둠에 입장해요</h2><p>실제 학생 화면에는 학급 코드, 모둠 코드, 익명 학생 코드 입력란이 있습니다.</p><label class="field">학급 코드<input value="시연 학급" disabled></label><label class="field">모둠 코드<input value="시연 모둠" disabled></label><label class="field">학생 코드<input value="심사위원 체험" disabled></label><p class="callout">이 체험은 로그인이나 코드 입력 없이 계속됩니다.</p>`;
  if(key==='pre'){const item=q('L04');return `<p class="eyebrow">02 · 사전 검사 대표 문항</p><h2>탐구 전 생각을 확인해요</h2>${graph(false,true)}<h3>${esc(item.prompt)}</h3><div class="options">${item.options.map(o=>option('pre',o.id,o.text,state.pre)).join('')}</div><h3>그렇게 생각한 까닭은?</h3><div class="options">${item.reasonOptions.map(o=>option('preReason',o.id,o.text,state.preReason)).join('')}</div><p class="muted">실제 검사: 10문항 · 이 화면: 대표 문항 1개</p><button class="ghost" id="skipDemoPre">사전 검사 건너뛰기</button>`}
  if(key==='predict')return `<p class="eyebrow">03 · 예상하기</p><h2>곡선을 보기 전에 예상해요</h2><p>액체 로르산을 식히면 온도 그래프는 어떤 모양일까요?</p><div class="options">${[['fall','계속 낮아질 것 같다'],['plateau','낮아지다 거의 일정한 구간을 지나 다시 낮아질 것 같다'],['unsure','아직 잘 모르겠다']].map(([v,t])=>option('prediction',v,t,state.prediction)).join('')}</div><p class="callout">선택한 예상은 뒤의 그래프 해석 단계에서 다시 살펴봅니다.</p>`;
  if(key==='safety')return `<p class="eyebrow">04 · 준비와 안전</p><h2>측정 전에 안전을 확인해요</h2><p>로르산을 녹이는 뜨거운 물, 시험관, 온도 센서를 안전하게 다룹니다.</p><label class="choice"><input type="checkbox" id="safety" ${state.safety?'checked':''}>보안경을 착용하고 뜨거운 물과 유리 기구를 조심하겠습니다.</label><p class="muted">실제 실험에서는 교사의 안내와 실험실 안전 수칙을 따릅니다.</p>`;
  if(key==='measure')return `<p class="eyebrow">05 · 온도 측정</p><h2>온도가 어떻게 바뀌는지 봐요</h2><p>버니어 센서의 흐름을 예시 곡선으로 시연합니다. 아래 버튼을 눌러 그래프가 그려지는 모습을 보세요.</p><div id="measureGraph">${state.measured?graph():graph(state.measuring)}</div><button id="measureStart" ${state.measuring?'disabled':''}>${state.measured?'다시 시연하기':state.measuring?'측정 시연 중…':'시연 측정 시작'}</button><p class="muted">시연 자료 · 실제 센서값이나 Firebase 기록이 아닙니다.</p>`;
  if(key==='share')return `<p class="eyebrow">06 · 모둠 자료 공유</p><h2>한 번 측정한 곡선을 함께 분석해요</h2><p>실제 수업에서는 한 학생이 측정하고, 모둠원들이 같은 자료를 받아 각자 그래프를 해석합니다.</p><div class="miniCards"><div><strong>모둠 대표</strong><span>센서로 측정</span></div><div><strong>공유 자료</strong><span>냉각 곡선 전달</span></div><div><strong>모둠원</strong><span>각자 해석·결론</span></div></div><p class="callout"><b>시연 코드: DEMO42</b><br>설명용 코드이며 실제 앱에서 입력해도 연결되지 않습니다.</p>`;
  if(key==='analysis')return `<p class="eyebrow">07 · 그래프 분석</p><h2>그래프 구간을 직접 골라요</h2>${graph(false,state.segment==='B')}<p>거의 일정한 온도가 나타나는 구간은 어디인가요?</p><div class="segments">${['A','B','C'].map(x=>`<button class="${state.segment===x?'active':''}" data-segment="${x}" aria-pressed="${state.segment===x}">${x} 구간</button>`).join('')}</div><p>굳는 중 실제 관찰로 확인할 상태를 고르세요.</p><div class="options">${[['liquid-solid','액체와 고체가 함께 보인다'],['liquid','액체만 보인다'],['unknown','관찰만으로 판단하기 어렵다']].map(([v,t])=>option('observation',v,t,state.observation)).join('')}</div><p class="muted">그래프의 모양과 실제 상태 관찰을 함께 근거로 사용합니다.</p>`;
  if(key==='conclusion')return `<p class="eyebrow">08 · 내 결론</p><h2>예상과 관찰을 연결해요</h2><p class="callout">나의 예상: <b>${esc(state.prediction==='plateau'?'거의 일정한 구간이 있다':state.prediction==='fall'?'계속 낮아진다':'잘 모르겠다')}</b><br>선택 구간: <b>${esc(state.segment||'—')}</b><br>관찰: <b>${esc(state.observation==='liquid-solid'?'액체·고체 공존':state.observation==='liquid'?'액체만':'판단 어려움')}</b></p><label class="field">나의 결론을 한 문장으로 적어 보세요<textarea id="conclusion" maxlength="300" placeholder="예: B 구간에서 온도가 거의 일정하고, 액체와 고체가 함께 보였다.">${esc(state.conclusion)}</textarea></label>`;
  if(key==='post'){const item=q('L04');return `<p class="eyebrow">09 · 사후 검사 대표 문항</p><h2>탐구 뒤 다시 생각해요</h2>${graph(false,true)}<h3>${esc(item.prompt)}</h3><div class="options">${item.options.map(o=>option('post',o.id,o.text,state.post)).join('')}</div><h3>그렇게 생각한 까닭은?</h3><div class="options">${item.reasonOptions.map(o=>option('postReason',o.id,o.text,state.postReason)).join('')}</div><p class="muted">사전과 같은 문항을 다시 골라 보세요. 실제 검사는 참여할 때 10문항입니다.</p><button class="ghost" id="skipDemoPost">사후 검사 건너뛰기</button>`}
  if(key==='notes')return `<p class="eyebrow">10 · 탐구 노트</p><h2>내 탐구를 정리했어요</h2>${graph(false,true)}<div class="miniCards"><div><strong>${esc(state.segment||'B')} 구간</strong><span>선택한 그래프 구간</span></div><div><strong>${esc(state.prediction==='plateau'?'일정 구간 예상':state.prediction==='fall'?'계속 하강 예상':'예상 보류')}</strong><span>탐구 전 예상</span></div></div><p class="callout">${esc(state.conclusion||'B 구간에서 온도가 거의 일정한 동안 상태 변화를 함께 관찰했습니다.')}</p><p>실제 앱의 탐구 노트는 학생이 선택한 구간, 판단, 근거를 모아 인쇄할 수 있습니다.</p>`;
  const o=stats.overall;return `<p class="eyebrow">마지막 · 6개 반 자료</p><h2>저장된 응답 자료의 집계</h2><p>아래 숫자는 Firebase에 적재한 6개 반 자료를 집계해 표시합니다. 이 페이지의 체험 응답은 포함되지 않습니다.</p><div class="statCards"><div><strong>${o.students}</strong><span>자료 내 학생</span></div><div><strong>${o.pre}</strong><span>사전 완료</span></div><div><strong>${o.post}</strong><span>사후 완료</span></div><div><strong>${o.paired}</strong><span>짝 비교 가능</span></div><div><strong>${o.pairedGain.toFixed(2)}</strong><span>짝 평균 점수 변화 /10</span></div></div><h3>반별 사전·사후 점수</h3><div class="tableWrap"><table><thead><tr><th>학급</th><th>학생</th><th>사전 완료</th><th>사후 완료</th><th>짝 비교</th><th>사전 평균 /10</th><th>사후 평균 /10</th><th>짝 평균 변화</th></tr></thead><tbody>${stats.classes.map(c=>`<tr><th>${c.code}반</th><td>${c.students}</td><td>${c.pre}</td><td>${c.post}</td><td>${c.paired}</td><td>${c.preMean.toFixed(2)}</td><td>${c.postMean.toFixed(2)}</td><td><span class="resultPill">+${c.pairedGain.toFixed(2)}</span></td></tr>`).join('')}</tbody></table></div><p class="muted">각 평균은 해당 검사를 완료한 응답을 기준으로 계산했습니다. 짝 평균 변화는 사전·사후를 모두 완료한 응답만 사용했습니다.</p><div class="finishLinks"><a href="/">실제 학생 앱 열기 ↗</a><a href="/teacher.html">교사 화면 열기 ↗</a></div>`;
}
function render(){
  const [key,label]=steps[index];
  $('#progressText').textContent=label;$('#progressCount').textContent=`${index+1} / ${steps.length}`;$('#progressFill').style.width=`${(index+1)/steps.length*100}%`;
  $('#stepNav').innerHTML=steps.map(([id,name],i)=>`<button data-step="${i}" ${i===index?'aria-current="step"':''}>${name}</button>`).join('');
  $('#guideText').textContent=guide[key];$('#screen').innerHTML=content(key);
  $('#back').disabled=index===0;$('#next').textContent=index===steps.length-1?'처음부터 다시 보기':'다음 단계 →';
  $('#stepNav').querySelectorAll('button').forEach(b=>b.onclick=()=>go(Number(b.dataset.step)));
  $('#screen').querySelectorAll('input[type=radio]').forEach(el=>el.onchange=()=>{state[el.name]=el.value;if(key==='analysis')render()});
  if(key==='safety')$('#safety').onchange=e=>state.safety=e.target.checked;
  if(key==='analysis')$('#screen').querySelectorAll('[data-segment]').forEach(b=>b.onclick=()=>{state.segment=b.dataset.segment;render()});
  if(key==='conclusion')$('#conclusion').oninput=e=>state.conclusion=e.target.value;
  if(key==='measure')$('#measureStart').onclick=()=>{state.measured=false;state.measuring=true;render();clearTimeout(timer);timer=setTimeout(()=>{state.measuring=false;state.measured=true;if(steps[index][0]==='measure')render()},3100)};
  if(key==='pre')$('#skipDemoPre').onclick=()=>go(index+1);
  if(key==='post')$('#skipDemoPost').onclick=()=>go(index+1);
}
function go(target){if(target<0||target>=steps.length)return;clearTimeout(timer);state.measuring=false;index=target;render();document.querySelector('.workspace').scrollIntoView({behavior:'smooth',block:'start'})}
$('#back').onclick=()=>go(index-1);
$('#next').onclick=()=>{
  if(index===steps.length-1){go(0);return}
  const key=steps[index][0],need={pre:state.pre&&state.preReason,predict:state.prediction,safety:state.safety,measure:state.measured,analysis:state.segment&&state.observation,post:state.post&&state.postReason};
  if(key in need&&!need[key]){let notice=$('#screen .notice');if(!notice){notice=document.createElement('p');notice.className='notice';$('#screen').append(notice)}notice.textContent=key==='measure'?'먼저 시연 측정을 완료해 주세요.':'선택 항목을 완료한 뒤 다음 단계로 이동해 주세요.';return}
  go(index+1);
};
try{[spec,stats]=await Promise.all([fetch('./instrument-public.json').then(r=>r.json()),fetch('./review-stats.json').then(r=>r.json())]);render()}catch{$('#screen').innerHTML='<h2>체험 자료를 불러오지 못했습니다.</h2><p>잠시 뒤 새로고침해 주세요.</p>'}
