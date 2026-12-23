const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
async function api(action,data,token){
  let j;
  try{j=await(await fetch('/.netlify/functions/api',{method:'POST',body:JSON.stringify({action,data,token})})).json()}
  catch{throw new Error('อินเทอร์เน็ตขัดข้อง กรุณาลองใหม่')}
  if(!j.success)throw new Error(j.message);
  return j.data;
}
// ปิดปุ่มระหว่างรอ และแจ้งข้อผิดพลาด
async function run(btn,fn){
  const t=btn.textContent;btn.disabled=true;btn.textContent='กำลังดำเนินการ…';
  try{await fn()}catch(e){toast(e.message)}
  btn.disabled=false;btn.textContent=t;
}
function toast(m){const t=$('toast');t.textContent=m;t.hidden=false;setTimeout(()=>t.hidden=true,4000)}
