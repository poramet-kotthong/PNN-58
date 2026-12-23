function normId(v){
  const d=String(v||'').replace(/[-\s]/g,'');
  if(!/^\d{10}$/.test(d))fail('รูปแบบรหัสนักศึกษาไม่ถูกต้อง');
  return d.slice(0,9)+'-'+d.slice(9);
}
function activeEvent(){
  const e=rows('Events').find(x=>x.event_id===setting('active_event_id'));
  if(!e)return null;
  const t=now('yyyy-MM-dd HH:mm');
  e.open=e.event_status==='open'&&t>=e.event_date+' '+e.start_time&&t<=e.event_date+' '+e.end_time;
  return e;
}
function getActiveEvent(){return {organization:setting('organization_name'),event:activeEvent(),serverTime:Date.now()}}
function member(id){return rows('Students').find(s=>s.student_id===id&&s.status==='active')}
function getStudentById(d,ip){
  limit('s_'+ip,20);
  const s=member(normId(d.studentId));
  if(!s){limit('s_'+ip,20,true);fail('ไม่พบข้อมูลนักศึกษา กรุณาตรวจสอบรหัสหรือติดต่อผู้ดูแลระบบ')}
  delete s._row;delete s.status;
  return s;
}
function saveAttendance(d,ip){
  const lock=LockService.getScriptLock();
  lock.waitLock(20000); // กันบันทึกพร้อมกัน
  try{
    const e=activeEvent();
    if(!e||!e.open||e.event_id!==d.eventId)fail('กิจกรรมนี้ไม่ได้เปิดให้เช็คชื่อ');
    const s=getStudentById(d,ip);
    const old=rows('Attendance').find(a=>a.event_id===e.event_id&&a.student_id===s.student_id);
    if(old)return {duplicate:true,name:s.full_name,time:old.check_in_time,status:old.status};
    const time=now('HH:mm:ss'),status=time.slice(0,5)>=e.late_time?'มาสาย':'มา';
    add('Attendance',[Utilities.getUuid(),e.event_id,s.student_id,now('yyyy-MM-dd'),time,status,now(),now()]);
    SpreadsheetApp.flush();
    return {duplicate:false,name:s.full_name,time,status};
  }finally{lock.releaseLock()}
}
