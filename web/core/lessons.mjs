export const chapters=['杯中兑和','加冰搅拌','摇和与过滤','分层与渐变','组合技法'];
// Each checkpoint uses the exact local recipe ID, never the family name.
export const lessons=[
 ['black-russian','先冰后酒','在古典杯里先加冰，倒入两种酒后用“杯中轻搅”混合。','第一步是什么？',['先在杯里加冰','先用摇酒壶摇和','最后才加冰'],0],
 ['negroni','等量配比','三种原料等量倒入，观察单杯刻度与冰块排开的体积。','金酒 30 mL 时，甜红味美思要多少？',['15 mL','30 mL','60 mL'],1],
 ['dry-martini','沿杯壁搅拌','加入原料和冰，点击搅拌。沿杯壁拖动吧勺，出现混合提示后倒回。','这份原方用哪种手法混合？',['搅打','摇和','加冰搅拌'],2],
 ['manhattan','识别不同单位','注意苦精的单位。调至对应单位后定量加入，完成搅拌再倒回。','原配方的一份苦精如何计量？',['1 dash','1 茶匙','1 mL'],0],
 ['margarita','基础摇和','加冰、三种材料入杯，转入摇酒壶。来回拖动壶身，直至出现混合提示。','这份玛格丽特混合后怎么做？',['保留冰块直接饮用','滤入冰镇鸡尾酒杯','加苏打水补满'],1],
 ['white-lady','用量控制','尝试长按倒入，留意目标差额，最后用定量模式补齐。加冰摇和。','这杯需要哪种果汁？',['西柚汁','青柠汁','柠檬汁'],2],
 ['tequila-sunrise','保留渐层','先加冰，再放龙舌兰和橙汁。最后加入红石榴糖浆，保留渐层。','红石榴糖浆应该何时加入？',['最先加入','最后加入，不搅拌','与橙汁一起摇和'],1],
 ['ba-b-52','三段分层','按原方次序各倒 15 mL。分次加入、保持分层，不使用混合工具。','本版本先倒哪一种？',['咖啡利口酒','奶油利口酒','橙味利口酒'],0],
 ['daiquiri','先溶糖再摇和','先混合白朗姆、青柠汁和细砂糖，搅拌至糖溶解，再加冰摇和。','何时加入冰块？',['在细砂糖之前','只在出杯时','搅拌溶糖之后、摇和之前'],2],
 ['gin-fizz','摇和后补气泡','先混合除苏打水外的材料。加冰摇和后倒回，最后加少量苏打水。','应该怎样处理苏打水？',['与金酒一起摇和','摇和完成后加入','放在最底层'],1]
].map(([id,goal,guide,question,options,answer],index)=>({id,goal,guide,question,options,answer,index,chapter:Math.floor(index/2)}));

export function lessonRecord(learning,id){
  return learning[id]??{quiz:false,best:0,passed:false};
}
export function complete(learning,lesson){
  const entry=lessonRecord(learning,lesson.id);
  return entry.quiz&&entry.passed;
}
export function checkAnswer(learning,lesson,answer){
  const correct=answer===lesson.answer;
  if(correct)learning[lesson.id]={...lessonRecord(learning,lesson.id),quiz:true};
  return correct;
}
export function recordLesson(learning,result,multiplier){
  const id=result.recipe.id;
  if(multiplier!==1||!lessons.some(l=>l.id===id))return null;
  const old=lessonRecord(learning,id);
  const passed=result.score>=85&&result.typeScore===100&&result.technique?.score===100&&
    !result.servingGlass?.deduction;
  learning[id]={...old,best:Math.max(old.best,result.score??0),passed:old.passed||passed};
  return passed;
}
