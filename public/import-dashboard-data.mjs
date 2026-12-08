export const itemIds=Array.from({length:10},(_,i)=>`L${String(i+1).padStart(2,'0')}`);
const mean=values=>values.length?values.reduce((a,b)=>a+b,0)/values.length:null;
export function summarize(rows){
  const pre=rows.filter(r=>r.pre_complete&&Number.isFinite(r.pre_total));
  const post=rows.filter(r=>r.post_complete&&Number.isFinite(r.post_total));
  const paired=rows.filter(r=>r.paired&&Number.isFinite(r.pre_total)&&Number.isFinite(r.post_total));
  return {students:rows.length,pre:pre.length,post:post.length,paired:paired.length,
    preMean:mean(pre.map(r=>r.pre_total)),postMean:mean(post.map(r=>r.post_total)),
    gainMean:mean(paired.map(r=>r.post_total-r.pre_total))};
}
export function itemStats(rows){
  return itemIds.map(id=>{
    const pre=rows.filter(r=>r.pre_complete&&r[`pre_${id}_correct`]!==null&&r[`pre_${id}_correct`]!==undefined);
    const post=rows.filter(r=>r.post_complete&&r[`post_${id}_correct`]!==null&&r[`post_${id}_correct`]!==undefined);
    return {id,preN:pre.length,postN:post.length,
      preCorrect:pre.filter(r=>r[`pre_${id}_correct`]===1).length,
      postCorrect:post.filter(r=>r[`post_${id}_correct`]===1).length};
  });
}
export const formatScore=n=>Number.isFinite(n)?n.toFixed(1):'—';
