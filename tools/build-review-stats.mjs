import {readFile,writeFile} from 'node:fs/promises';
const seed=JSON.parse(await readFile(new URL('../import-data/sanitized-seed.json',import.meta.url)));
const rows=Object.values(seed.student_results);
const mean=values=>values.length?Math.round(values.reduce((a,b)=>a+b,0)/values.length*100)/100:null;
const summarize=subset=>{
  const pre=subset.filter(x=>x.pre_complete&&Number.isFinite(x.pre_total));
  const post=subset.filter(x=>x.post_complete&&Number.isFinite(x.post_total));
  const paired=subset.filter(x=>x.paired&&Number.isFinite(x.pre_total)&&Number.isFinite(x.post_total));
  return {students:subset.length,pre:pre.length,post:post.length,paired:paired.length,preMean:mean(pre.map(x=>x.pre_total)),postMean:mean(post.map(x=>x.post_total)),pairedGain:mean(paired.map(x=>x.post_total-x.pre_total))};
};
const classes='ABCDEF'.split('').map(code=>({code,...summarize(rows.filter(x=>x.class_code===code))}));
const stats={dataset:'lauric_2026-06',overall:summarize(rows),classes};
if(stats.overall.students!==122||stats.overall.paired!==100||classes.length!==6)throw Error('집계 검증 실패');
await writeFile(new URL('../public/review-stats.json',import.meta.url),JSON.stringify(stats,null,2)+'\n');
console.log(JSON.stringify(stats));
