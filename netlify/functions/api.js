'use strict';
const ACTIONS=new Set(('getActiveEvent getAttendees getStudentById saveAttendance getImage login sessionInfo logout changePassword getDashboard getEvents getStudents getDepartments getReport getLiveRoster getAuditLogs getSettings getAnnouncements getPrivateImage saveEvent copyEvent selectEvent openEvent closeEvent archiveEvent saveStudent importStudents bulkStudents saveDepartment updateAttendanceStatus saveAnnouncement uploadImage saveSettings getAdmins saveAdmin').split(' '));
const STATUS={AUTH:401,FORBIDDEN:403,NOT_FOUND:404,RATE_LIMIT:429,CONFLICT:409,VALIDATION:400,INTERNAL:500,BUSY:503};
const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
function reply(status,data){return {statusCode:status,headers,body:JSON.stringify(data)};}
function err(status,errorCode,message){return reply(status,{success:false,message,data:null,errorCode,timestamp:new Date().toISOString()});}
exports.handler=async function(event){
 if(event.httpMethod!=='POST')return err(405,'METHOD','รองรับ POST เท่านั้น');
 if(!event.body||event.isBase64Encoded||Buffer.byteLength(event.body,'utf8')>1000000)return err(413,'VALIDATION','คำขอมีขนาดใหญ่เกินกำหนด');
 if(!process.env.GAS_URL||!process.env.API_KEY)return err(503,'NOT_CONFIGURED','ยังไม่ได้ตั้งค่าการเชื่อมต่อเซิร์ฟเวอร์');
 let body;try{body=JSON.parse(event.body);}catch{return err(400,'VALIDATION','JSON ไม่ถูกต้อง');}
 if(!body||!ACTIONS.has(body.action)||body.data&&(typeof body.data!=='object'||Array.isArray(body.data)))return err(400,'VALIDATION','คำสั่งไม่ถูกต้อง');
 const token=typeof body.token==='string'&&body.token.length<=150?body.token:'';
 let url;try{url=new URL(process.env.GAS_URL);if(url.protocol!=='https:'||url.hostname!=='script.google.com'||!url.pathname.endsWith('/exec'))throw Error();}catch{return err(503,'NOT_CONFIGURED','GAS_URL ต้องเป็น URL /exec ของ Apps Script');}
 const ip=event.headers?.['x-nf-client-connection-ip']||'unknown';
 try{
  const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:body.action,data:body.data||{},token,key:process.env.API_KEY,ip}),signal:AbortSignal.timeout(24000),redirect:'follow'});
  if(!r.ok)return err(502,'UPSTREAM','เซิร์ฟเวอร์ฐานข้อมูลไม่ตอบสนอง');
  let j;try{j=await r.json();}catch{return err(502,'UPSTREAM','Apps Script ส่งข้อมูลไม่ถูกต้อง ตรวจสอบการ Deploy');}
  if(typeof j.success!=='boolean'||typeof j.message!=='string'||typeof j.timestamp!=='string')return err(502,'UPSTREAM','รูปแบบ API จาก Apps Script ไม่ตรงกัน');
  return reply(j.success?200:(STATUS[j.errorCode]||400),{success:j.success,message:j.message,data:j.success?j.data:null,errorCode:j.errorCode||null,timestamp:j.timestamp});
 }catch(e){return err(502,'OFFLINE','ไม่สามารถเชื่อมต่อ Apps Script ได้ กรุณาลองอีกครั้ง');}
};
