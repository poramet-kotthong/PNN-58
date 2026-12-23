const TZ='Asia/Bangkok';
const H={Students:'student_id,full_name,nickname,year,faculty,department,status',
Attendance:'attendance_id,event_id,student_id,date,check_in_time,status,created_at,updated_at',
Events:'event_id,event_name,event_date,start_time,late_time,end_time,event_status,created_at',
Departments:'department_id,department_name,status',Settings:'setting_key,setting_value',
AuditLogs:'log_id,admin_id,action,target_id,old_value,new_value,timestamp'};
const ss=()=>SpreadsheetApp.getActive();
const now=f=>Utilities.formatDate(new Date(),TZ,f||'yyyy-MM-dd HH:mm:ss');
const prop=k=>PropertiesService.getScriptProperties().getProperty(k);
// กัน Formula Injection
const safe=v=>{v=String(v==null?'':v).trim().slice(0,200);return /^[=+\-@]/.test(v)?"'"+v:v};

/** รันครั้งเดียวเพื่อสร้างชีต */
function setup(){
  for(const n in H){
    if(ss().getSheetByName(n))continue;
    const s=ss().insertSheet(n);
    s.getRange('A:H').setNumberFormat('@');
    add(n,H[n].split(','));
  }
  if(!rows('Students').length){ // ข้อมูลสมมติ
    add('Students',['693080000-0','สมชาย ตัวอย่าง','ชาย','1','วิทยาศาสตร์','ประชาสัมพันธ์','active']);
    add('Students',['693080001-8','สมหญิง ทดสอบ','หญิง','2','วิศวกรรมศาสตร์','วิชาการ','active']);
    add('Departments',['D1','ประชาสัมพันธ์','active']);
    add('Departments',['D2','วิชาการ','active']);
    add('Settings',['organization_name','องค์กรนักศึกษา']);
    add('Settings',['active_event_id','']);
  }
}
function add(n,row){
  const s=ss().getSheetByName(n);
  s.getRange(s.getLastRow()+1,1,1,row.length).setNumberFormat('@').setValues([row]);
}
function rows(n){
  const v=ss().getSheetByName(n).getDataRange().getDisplayValues(),h=v.shift();
  return v.map((r,i)=>{const o={_row:i+2};h.forEach((k,j)=>o[k]=r[j]);return o});
}
function set(n,row,key,val){
  ss().getSheetByName(n).getRange(row,H[n].split(',').indexOf(key)+1).setNumberFormat('@').setValue(val);
}
const setting=k=>(rows('Settings').find(r=>r.setting_key===k)||{}).setting_value||'';
function setSetting(k,v){const r=rows('Settings').find(x=>x.setting_key===k);r?set('Settings',r._row,'setting_value',v):add('Settings',[k,v])}
const fail=m=>{throw new Error(m)};
const audit=(a,t,o,n)=>add('AuditLogs',[Utilities.getUuid(),'admin',a,t,safe(o),safe(n),now()]);

function doPost(e){
  let out;
  try{
    const q=JSON.parse(e.postData.contents);
    if(!prop('API_KEY')||q.key!==prop('API_KEY'))fail('ไม่ได้รับอนุญาต');
    const pub={getActiveEvent,getStudentById,saveAttendance,verifyAdmin};
    const adm={getEvents,createEvent,toggleEvent,getReport,updateAttendanceStatus,saveStudent};
    let f=pub[q.action];
    if(!f&&adm[q.action]){
      if(!q.token||!CacheService.getScriptCache().get('t_'+q.token))fail('กรุณาเข้าสู่ระบบใหม่');
      f=adm[q.action];
    }
    if(!f)fail('ไม่พบคำสั่ง');
    out={success:true,message:'สำเร็จ',data:f(q.data||{},q.ip)};
  }catch(err){out={success:false,message:err.message,data:null}}
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}
// จำกัดจำนวนครั้งที่ผิดพลาด ต่อ IP ใน 10 นาที
function limit(k,max,hit){
  const c=CacheService.getScriptCache(),n=Number(c.get(k)||0);
  if(n>=max)fail('ลองหลายครั้งเกินไป กรุณารอ 10 นาที');
  if(hit)c.put(k,String(n+1),600);
}
function verifyAdmin(d,ip){
  limit('a_'+ip,5);
  if(!prop('ADMIN_PASSWORD')||d.password!==prop('ADMIN_PASSWORD')){limit('a_'+ip,5,true);fail('รหัสผ่านไม่ถูกต้อง')}
  const t=Utilities.getUuid();
  CacheService.getScriptCache().put('t_'+t,'1',21600);
  return {token:t};
}
