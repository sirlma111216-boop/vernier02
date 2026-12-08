import {collection,getDocs,doc,getDoc} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import {summarize,itemStats,formatScore} from './import-dashboard-data.mjs';

const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const root=['studyImports','lauric_2026-06'];
let classes=[],rows=[],items=[];
const status=message=>$('#importStatus').textContent=message;
const filtered=()=>rows.filter(r=>$('#importClass').value==='all'||r.class_code===$('#importClass').value);
const optionLabel=(item,id,reason=false)=>!id?'—':(reason?item?.reasons:item?.options)?.find(o=>o.option_id===id)?.label||id;
const csv=values=>{
  const fields=['class_code','participant_code','group_code','pre_complete','pre_total','post_complete','post_total','paired','gain_total'];
  const quote=v=>'"'+String(v??'').replaceAll('"','""')+'"';
  return '\ufeff'+[fields.join(','),...values.map(r=>fields.map(f=>quote(r[f])).join(','))].join('\r\n');
};
const download=(name,content)=>{const url=URL.createObjectURL(new Blob([content],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
function details(r){
  return `<details><summary>${esc(r.participant_code)} 문항별 보기</summary><div class="tableWrap"><table><thead><tr><th>문항</th><th>사전 답</th><th>사전</th><th>사후 답</th><th>사후</th></tr></thead><tbody>${items.map(item=>{const id=item.item_id,pre=r[`pre_${id}`],post=r[`post_${id}`];return `<tr><th title="${esc(item.prompt)}">${esc(id)}</th><td>${esc(optionLabel(item,pre))}${item.two_tier?`<small>까닭: ${esc(optionLabel(item,r[`pre_${id}_reason`],true))}</small>`:''}</td><td>${pre==null?'—':r[`pre_${id}_correct`]===1?'정답':'오답'}</td><td>${esc(optionLabel(item,post))}${item.two_tier?`<small>까닭: ${esc(optionLabel(item,r[`post_${id}_reason`],true))}</small>`:''}</td><td>${post==null?'—':r[`post_${id}_correct`]===1?'정답':'오답'}</td></tr>`}).join('')}</tbody></table></div></details>`;
}
function render(){
  const selected=filtered(),s=summarize(selected),stats=itemStats(selected);
  $('#importCards').innerHTML=[['학생',s.students,'명'],['사전 완료',s.pre,'명'],['사후 완료',s.post,'명'],['짝 비교',s.paired,'명'],['사전 평균',formatScore(s.preMean),'/10'],['사후 평균',formatScore(s.postMean),'/10'],['짝 평균 변화',formatScore(s.gainMean),'점']].map(([label,n,unit])=>`<div class="metric"><span>${label}</span><strong>${n}</strong><small>${unit}</small></div>`).join('');
  $('#importClassRows').innerHTML=classes.filter(c=>$('#importClass').value==='all'||c.class_code===$('#importClass').value).map(c=>{const x=summarize(rows.filter(r=>r.class_code===c.class_code));return `<tr><th>${esc(c.display_name||c.class_code)}</th><td>${x.students}</td><td>${x.pre}</td><td>${x.post}</td><td>${x.paired}</td><td>${formatScore(x.preMean)}</td><td>${formatScore(x.postMean)}</td><td>${formatScore(x.gainMean)}</td></tr>`}).join('');
  $('#importItems').innerHTML=stats.map(x=>{const item=items.find(i=>i.item_id===x.id),a=x.preN?Math.round(100*x.preCorrect/x.preN):0,b=x.postN?Math.round(100*x.postCorrect/x.postN):0;return `<tr><th title="${esc(item?.prompt||'')}">${x.id}<small>${esc(item?.concept||'')}</small></th><td>${x.preCorrect}/${x.preN} (${a}%)<div class="bar"><i style="width:${a}%"></i></div></td><td>${x.postCorrect}/${x.postN} (${b}%)<div class="bar"><i style="width:${b}%"></i></div></td></tr>`}).join('');
  const search=$('#importSearch').value.trim().toLowerCase();
  const visible=selected.filter(r=>!search||`${r.participant_code} ${r.group_code} ${r.student_key}`.toLowerCase().includes(search));
  $('#importStudents').innerHTML=visible.map(r=>`<tr><td>${esc(r.class_code)}</td><td>${esc(r.participant_code)}</td><td>${esc(r.group_code)}</td><td>${r.pre_complete?r.pre_total:'—'}</td><td>${r.post_complete?r.post_total:'—'}</td><td>${r.paired?formatScore(r.post_total-r.pre_total):'—'}</td><td>${details(r)}</td></tr>`).join('');
  $('#importStudentCount').textContent=`${visible.length}명 표시`;
}
export function mountImportDashboard({db,teacher}){
  $('#importLoad').onclick=async()=>{
    const button=$('#importLoad');button.disabled=true;
    try{
      await teacher();status('자료를 불러오는 중입니다.');
      const [classDocs,resultDocs,instrument]=await Promise.all([
        getDocs(collection(db,...root,'classes')),
        getDocs(collection(db,...root,'student_results')),
        getDoc(doc(db,...root,'instruments','lauric-state-v1'))
      ]);
      classes=classDocs.docs.map(d=>d.data()).sort((a,b)=>a.class_code.localeCompare(b.class_code));
      rows=resultDocs.docs.map(d=>d.data()).sort((a,b)=>a.student_key.localeCompare(b.student_key));
      items=instrument.exists()?instrument.data().items:[];
      if(!classes.length||!rows.length||!items.length)throw Error('가져온 자료가 일부 비어 있습니다.');
      $('#importClass').innerHTML='<option value="all">전체 6개 반</option>'+classes.map(c=>`<option value="${esc(c.class_code)}">${esc(c.display_name||c.class_code)}</option>`).join('');
      $('#importDashboard').hidden=false;render();status(`${classes.length}개 반, ${rows.length}명 자료를 불러왔습니다.`);
    }catch(e){status(`불러오기 실패: ${e.message}`)}finally{button.disabled=false}
  };
  $('#importClass').onchange=render;
  $('#importSearch').oninput=render;
  $('#importCsv').onclick=()=>{if(!rows.length){status('먼저 자료를 불러오세요.');return}download(`lauric_6classes_${$('#importClass').value}_results.csv`,csv(filtered()))};
  return ()=>{classes=[];rows=[];items=[];$('#importDashboard').hidden=true;status('교사 로그인 후 자료를 불러오세요.')};
}
