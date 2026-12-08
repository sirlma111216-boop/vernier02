// 연구자 개발 초안 v1.0. 학생 화면에서 answer/reasonAnswer/explanation을 사용하지 않는다.
export const instrumentId = 'lauric-concept';
export const instrumentVersion = 'v1.0';
export const diagram = { points: [[0,55],[1,43],[3,43],[4,35]], segments: { A:[0,1], B:[1,3], C:[3,4] }, xLabel:'시간(분)', yLabel:'온도(℃)', description:'처음에는 모두 액체인 순수한 로르산을 천천히 냉각했어요. B의 중간에는 굳는 중이며, C가 시작될 때는 모두 굳었어요. 과냉각은 나타나지 않았어요.' };
const unknown = ['잘 모르겠어요','unknown'];
const item = (id,prompt,options,answer,reasonOptions=null,reasonAnswer=null,explanation='') => ({id,version:instrumentVersion,prompt,options:[...options,unknown].map(([text,id])=>({id,text})),answer,reasonOptions:reasonOptions?.concat([unknown]).map(([text,id])=>({id,text}))||null,reasonAnswer,explanation});
export const items = [
  item('L01','이 실험에서 온도 센서로 직접 읽는 값은 무엇인가요?', [['로르산의 온도','temperature'],['로르산이 내보낸 열의 양','heat'],['고체로 변한 로르산의 질량','mass']],'temperature',null,null,'센서에서 읽는 값은 온도이다. 열의 이동과 상태는 관찰·자료를 근거로 해석한다.'),
  item('L02','그림의 A 구간에서 로르산의 온도는 어떻게 되나요?', [['거의 일정하다','constant'],['점점 높아진다','rising'],['점점 낮아진다','falling']],'falling',null,null,'A는 응고가 시작되기 전 액체가 식는 구간이다.'),
  item('L03','응고가 진행 중인 B 구간의 중간 시점에는 어떤 상태가 함께 있나요?', [['고체만 있다','solid'],['액체와 고체가 함께 있다','mixed'],['액체만 있다','liquid']],'mixed',null,null,'응고 진행 중에는 아직 굳지 않은 액체와 이미 굳은 고체가 공존한다.'),
  item('L04','B 구간에서 열에너지는 어느 방향으로 이동하나요?', [['주변에서 로르산으로','in'],['로르산에서 주변으로','out'],['어느 쪽으로도 이동하지 않는다','none']],'out', [['온도가 일정하면 열이 이동하지 않아서','no_heat'],['고체가 되려면 주변의 열을 받아야 해서','absorb'],['액체가 고체로 변할 때 열을 내보내서','release']],'release','응고하는 물질은 주변으로 열에너지를 방출한다.'),
  item('L05','B 구간의 온도가 일정한 까닭으로 가장 알맞은 것은?', [['온도 센서가 더 이상 작동하지 않아서','sensor'],['주변과 열을 주고받지 않아서','no_exchange'],['응고하면서 열을 내보내는 동안 상태 변화가 진행되어서','phase_change']],'phase_change',null,null,'순물질의 응고 중에는 열이 방출되어도 상태 변화가 진행되는 동안 온도가 거의 일정할 수 있다.'),
  item('L06','응고가 끝난 뒤 C 구간에서 계속 식고 있는 로르산의 상태는?', [['고체','solid'],['액체','liquid'],['기체','gas']],'solid',null,null,'C는 응고 완료 뒤 고체의 온도가 내려가는 구간이다.'),
  item('L07','고체 로르산을 이루는 입자에 대한 설명으로 알맞은 것은?', [['입자가 완전히 멈춰 있다','still'],['입자가 제자리 부근에서 진동한다','vibrate'],['입자가 자유롭게 멀리 이동한다','free']],'vibrate',null,null,'고체에서도 입자는 운동하며, 제자리 부근에서 진동한다.'),
  item('L08','같은 순수한 로르산 10 g과 20 g을 같은 압력에서 천천히 냉각해요. 두 시료의 응고 온도는?', [['20 g이 더 높다','twenty'],['10 g이 더 높다','ten'],['두 시료가 같다','same']],'same', [['같은 물질의 응고 온도는 양만으로 달라지지 않아서','same_material'],['양이 많으면 반드시 더 높은 온도에서 굳어서','more_higher'],['작은 시료의 입자는 운동하지 않아서','small_still']],'same_material','같은 순물질의 응고 온도는 같은 압력에서 시료의 양만으로 달라지지 않는다. 냉각·응고에 걸리는 시간과 구분한다.'),
  item('L09','다른 순물질 X의 냉각 기록입니다. 굳는 동안 온도가 유지된 구간을 근거로 추정한 응고점은?', [['52 ℃','52'],['46 ℃','46'],['38 ℃','38']],'46',null,null,'46 ℃가 이어지는 구간에서 굳는 모습이 관찰되었다. 암기한 로르산 참고값이 아니라 주어진 자료로 판단한다.'),
  item('L10','고체인 순물질을 가열했더니 녹는 동안 온도가 거의 일정했어요. 녹는 동안 열에너지는?', [['주변으로 나간다','out'],['이동하지 않는다','none'],['주변에서 물질로 들어온다','in']],'in', [['온도가 일정하므로 열 이동이 없어서','no_heat'],['고체가 액체로 변할 때 열을 받아서','absorb'],['상태가 변하면 항상 열을 내보내서','always_release']],'absorb','융해는 열을 흡수하는 상태 변화다. 온도가 일정하다는 사실만으로 열 이동이 없다고 할 수 없다.')
];
export function complete(answers){return items.every(i => answers?.[i.id]?.choice && (!i.reasonOptions || answers?.[i.id]?.reason));}
export function score(answers){if(!complete(answers)) return {total:null,reasonTotal:null};return {total:items.reduce((n,i)=>n+(answers[i.id].choice===i.answer),0),reasonTotal:items.filter(i=>i.reasonOptions).reduce((n,i)=>n+(answers[i.id].choice===i.answer&&answers[i.id].reason===i.reasonAnswer),0)};}
