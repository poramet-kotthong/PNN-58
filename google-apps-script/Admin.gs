function getEvents(){return {active:setting('active_event_id'),events:rows('Events')}}
function createEvent(d){
  const t=/^([01]\d|2[0-3]):[0-5]\d$/;
  if(!d.name||!/^\d{4}-\d\d-\d\d$/.test(d.date)||![d.start,d.late,d.end].every(x=>t.test(x))||!(d.start<=d.late&&d.late<=d.end))fail('ข้อมูลกิจกรรมไม่ถูกต้อง');
  const id='E'+Date.now();
  add('Events',[id,safe(d.name),d.date,d.start,d.late,d.end,'open',now()]);
  setSetting('active_event_id',id);audit('createEvent',id,'',d.name);
  return {id};
}
function toggleEvent(d){
  const e=rows('Events').find(x=>x.event_id===d.eventId)||fail('ไม่พบกิจกรรม');
  const v=e.event_status==='open'?'closed':'open';
  set('Events',e._row,'event_status',v);
  if(v==='open')setSetting('active_event_id',e.event_id);
  audit('toggleEvent',e.event_id,e.event_status,v);
}
// รวมสมาชิกทุกคน แม้ยังไม่มีรายการ Attendance
function getReport(d){
  const e=rows('Events').find(x=>x.event_id===d.eventId)||fail('ไม่พบกิจกรรม');
  const t=now('yyyy-MM-dd HH:mm');
  const ended=t>e.event_date+' '+e.end_time||(e.event_status==='closed'&&t>=e.event_date+' '+e.start_time);
  const map={};rows('Attendance').filter(a=>a.event_id===e.event_id).forEach(a=>map[a.student_id]=a);
  return rows('Students').filter(s=>s.status==='active'||map[s.student_id]).map(s=>{
    const a=map[s.student_id]||{};delete s._row;
    return Object.assign(s,{time:a.check_in_time||'',state:a.status||(ended?'ขาด':'ยังไม่เช็คชื่อ')});
  });
}
function updateAttendanceStatus(d){
  if(!['มา','มาสาย','ขาด','ลา'].includes(d.status))fail('สถานะไม่ถูกต้อง');
  const lock=LockService.getScriptLock();lock.waitLock(20000);
  try{
    const e=rows('Events').find(x=>x.event_id===d.eventId)||fail('ไม่พบกิจกรรม');
    const id=normId(d.studentId);
    if(!rows('Students').some(s=>s.student_id===id))fail('ไม่พบนักศึกษา');
    const a=rows('Attendance').find(x=>x.event_id===e.event_id&&x.student_id===id);
    if(a){set('Attendance',a._row,'status',d.status);set('Attendance',a._row,'updated_at',now())}
    else add('Attendance',[Utilities.getUuid(),e.event_id,id,e.event_date,'',d.status,now(),now()]);
    audit('updateStatus',e.event_id+'/'+id,a?a.status:'',d.status);
  }finally{lock.releaseLock()}
}
// เพิ่ม/แก้ไข/ปิดสถานะสมาชิก
function saveStudent(d){
  const row=H.Students.split(',').map(k=>k==='student_id'?normId(d[k]):safe(d[k]));
  row[6]=d.status==='inactive'?'inactive':'active';
  const old=rows('Students').find(s=>s.student_id===row[0]);
  if(old)ss().getSheetByName('Students').getRange(old._row,1,1,7).setValues([row]);
  else add('Students',row);
  audit('saveStudent',row[0],old?JSON.stringify(old):'',row.join('|'));
}
