'use strict';
// Anonymous visitors retain the existing public privacy setting.
// Authenticated VIEWER/ADMIN/SUPER_ADMIN users get the complete current event roster.
let listPage=1,loadSeq=0,listBusy=false,rosterData=null,rosterFingerprint='',staffMode=!!sessionToken;
const groupOpen=new Map();
const staffStates=['มา','มาสาย','ยังไม่เช็กชื่อ','ขาด','ลา','ไม่ทราบสถานะ'];
const waitingState='ยังไม่เช็กชื่อ';
function setStaffUI(staff){
 staffMode=staff;loadSeq++;listBusy=false;rosterData=null;rosterFingerprint='';groupOpen.clear();
 $('q').value='';$('department').innerHTML=options([], '', 'ทุกฝ่าย');
 $('status').innerHTML=options(staff?staffStates:['มา','มาสาย'],'','ทุกสถานะ');
 $('list-eyebrow').textContent=staff?'ทีมทะเบียน · กิจกรรมปัจจุบัน':'กิจกรรมปัจจุบัน';
 $('list-heading').textContent=staff?'รายชื่อผู้มีสิทธิ์ทุกคน แยกตามฝ่าย':'รายชื่อผู้เข้าร่วม';
 $('registry-title').textContent=staff?'โหมดทีมทะเบียน':'สำหรับทีมทะเบียน';
 $('registry-help').textContent=staff?'บัญชีที่ได้รับอนุญาตสามารถดูรายชื่อทั้งหมด':'เข้าสู่ระบบเพื่อดูรายชื่อและสถานะของผู้มีสิทธิ์ทุกคนแยกตามฝ่าย';
 $('staff-toggle').hidden=staff;$('staff-logout').hidden=!staff;$('staff-login').hidden=true;
 $('list-filters').hidden=true;$('list-pages').hidden=true;$('roster-actions').hidden=true;$('live-update').hidden=true;
 $('list-stats').innerHTML='';$('results').innerHTML=skeleton();$('updated').textContent='';listPage=1;
}
function renderTotal(s){
 const c=s.counts||{};return statsCard('มาแล้ว / ผู้มีสิทธิ์',fmtNum(s.attended)+'/'+fmtNum(s.total),'green')+
 statsCard('เหลือทั้งหมด',fmtNum(s.remaining??s.total-s.attended),'orange')+
 statsCard('ตรงเวลา',fmtNum(c['มา']),'green')+statsCard('มาสาย',fmtNum(c['มาสาย']),'orange')+
 statsCard('ยังไม่เช็กชื่อ',fmtNum(c[waitingState]),'accent')+statsCard('ขาด',fmtNum(c['ขาด']),'red')+statsCard('ลา',fmtNum(c['ลา']))+
 (s.unknown?statsCard('ไม่ทราบสถานะ',fmtNum(s.unknown)):'');
}
function updateOptions(groups){
 const old=$('department').value;const values=groups.map(g=>({value:'d:'+g.key,label:g.name}));
 const next=options(values,values.some(v=>v.value===old)?old:'','ทุกฝ่าย');
 if($('department').innerHTML!==next)$('department').innerHTML=next;
}
function rosterStatusLabel(state){return state==='มา'?'มาแล้ว':state;}
function groupSummary(g){
 const s=g.summary,c=s.counts||{},total=Number(s.total)||0,attended=Number(s.attended)||0,remaining=Math.max(0,total-attended);
 const width=total?Math.min(100,attended/total*100):0;
 return '<div class="roster-group-head"><div><strong class="roster-group-name">'+esc(g.name)+'</strong><p class="muted">ตรงเวลา '+fmtNum(c['มา'])+' · มาสาย '+fmtNum(c['มาสาย'])+' · ยังไม่เช็กชื่อ '+fmtNum(c[waitingState])+' · ขาด '+fmtNum(c['ขาด'])+' · ลา '+fmtNum(c['ลา'])+(s.unknown?' · ไม่ทราบ '+fmtNum(s.unknown):'')+'</p></div><div class="roster-counts"><div><b>'+fmtNum(attended)+'/'+fmtNum(total)+'</b><small>มาแล้ว / ทั้งหมด</small></div><div><b class="remaining-number">'+fmtNum(remaining)+'</b><small>เหลือ (คน)</small></div></div></div><div class="bar-track roster-track" role="progressbar" aria-label="'+esc(g.name)+' มาแล้ว" aria-valuenow="'+attended+'" aria-valuemin="0" aria-valuemax="'+Math.max(1,total)+'"><div class="bar-fill" style="width:'+width+'%"></div></div>';
}
function drawRoster(){
 if(!rosterData||!staffMode)return;
 const selected=$('department').value,status=$('status').value,q=$('q').value.trim().toLocaleLowerCase('th');
 const groups=rosterData.groups||[];
 $('results').querySelectorAll('details.roster-group').forEach(el=>groupOpen.set(el.dataset.group,el.open));
 let visible=0,groupCount=0;
 const html=groups.map(g=>{
  const key='d:'+g.key;
  if(selected&&selected!==key)return '';
  const people=g.members.filter(r=>(!status||r.state===status)&&(!q||[r.full_name,r.student_id,String(r.student_id).replace(/-/g,''),g.name].some(v=>String(v).toLocaleLowerCase('th').includes(q))));
  if(!people.length&&(q||status))return '';
  visible+=people.length;groupCount++;
  const open=groupOpen.get(key)!==false;
  return '<details class="roster-group" data-group="'+esc(key)+'" '+(open?'open':'')+'><summary>'+groupSummary(g)+'</summary><div class="roster-group-body">'+table(['ลำดับ','รหัสนักศึกษา','ชื่อ–นามสกุล','เวลาเช็กชื่อ','สถานะ'],people,(r,i)=>td(i+1)+td(r.student_id)+'<td class="roster-member-name">'+esc(r.full_name)+'</td>'+td(r.time)+'<td><span class="badge '+esc(r.state)+'">'+esc(rosterStatusLabel(r.state))+'</span></td>')+'</div></details>';
 }).join('');
 $('results').innerHTML=html||'<p class="empty">'+esc(rosterData.event?'ไม่พบรายชื่อที่ตรงกับตัวกรอง':'ยังไม่มีกิจกรรมหลัก')+'</p>';
 $('roster-filter-count').textContent='แสดง '+fmtNum(visible)+' จาก '+fmtNum(rosterData.summary?.total)+' คน · '+fmtNum(groupCount)+' ฝ่าย';
}
function showRoster(d){
 const oldEvent=rosterData?.event?.event_id;
 if(oldEvent&&oldEvent!==d.event?.event_id){groupOpen.clear();$('results').innerHTML='';$('q').value='';$('status').value='';$('department').value='';}
 rosterData=d;
 $('list-event').textContent=d.event?d.event.event_name+' · '+fmtDate(d.event.event_date):'ยังไม่มีกิจกรรมหลัก';
 $('list-state').innerHTML=badge(d.state);
 $('registry-help').textContent=(d.viewer?.display_name||d.viewer?.username||'ทีมทะเบียน')+' · '+(d.viewer?.role||'')+' · ข้อมูลสำหรับผู้ได้รับอนุญาต';
 $('list-stats').innerHTML=renderTotal(d.summary);
 $('list-mode').textContent='แสดงผู้มีสิทธิ์ทั้งหมดในกิจกรรมหลัก • จำนวนมาแล้วรวมตรงเวลาและมาสาย • เหลือรวมยังไม่เช็กชื่อ ขาด และลา';
 $('list-filters').hidden=false;$('list-pages').hidden=true;$('roster-actions').hidden=false;
 $('live-update').hidden=false;$('live-update').className='notice success';$('live-update').textContent='● อัปเดตอัตโนมัติทุก 8 วินาที · '+(d.legacy?'รายชื่อกิจกรรมเดิมสร้างย้อนหลังจากข้อมูลที่มี':'กำลังติดตามสถานะจากเซิร์ฟเวอร์');
 updateOptions(d.groups||[]);
 // Keep expanded groups/scroll stable when no membership or status changed.
 const fingerprint=JSON.stringify([d.event?.event_id,d.state,d.groups]);
 if(rosterFingerprint!==fingerprint){rosterFingerprint=fingerprint;drawRoster();}
 $('updated').textContent='ข้อมูลล่าสุดจากเซิร์ฟเวอร์: '+d.asOf;
}
function showPublic(d){
 $('list-event').textContent=d.event||'ยังไม่มีกิจกรรม';$('list-state').innerHTML=badge(d.state);
 $('list-stats').innerHTML=d.mode==='off'?'':statsCard('เข้าร่วมแล้ว',fmtNum(d.total),'green')+statsCard('มาสาย',fmtNum(d.late),'orange')+statsCard('ตรงเวลา',fmtNum(d.total-d.late),'accent');
 $('list-mode').textContent=d.mode==='off'?'ผู้ดูแลปิดหน้ารายชื่อสาธารณะ':d.mode==='count'?'แสดงจำนวนเท่านั้นเพื่อความเป็นส่วนตัว':'แสดงชื่อแบบย่อ โดยไม่เปิดเผยรหัสนักศึกษา';
 $('list-filters').hidden=d.mode!=='names';$('list-pages').hidden=d.mode!=='names';$('roster-actions').hidden=true;$('live-update').hidden=true;
 if(d.mode==='names'){
  const old=$('department').value;$('department').innerHTML=options(d.departments||[],old,'ทุกฝ่าย');
  $('results').innerHTML=table(['ชื่อ','ฝ่าย','สถานะ'],d.items,r=>td(r.name)+td(r.department)+'<td>'+badge(r.status)+'</td>');
  pager($('list-pages'),{total:d.filteredTotal,page:d.page,limit:d.limit||20},loadList);
 }else $('results').innerHTML='<p class="empty">'+esc(d.mode==='off'?'การแสดงข้อมูลถูกปิด':'ไม่มีการเปิดเผยรายชื่อสาธารณะ')+'</p>';
 $('updated').textContent='อัปเดตล่าสุด '+new Date().toLocaleTimeString('th-TH',{timeZone:'Asia/Bangkok'});
}
async function loadList(page=listPage){
 const seq=++loadSeq,privateView=staffMode;listBusy=true;listPage=page;
 try{
  if(privateView){const d=await api('getLiveRoster',{}, {admin:true,retry:false});if(seq!==loadSeq||!staffMode||!sessionToken)return;showRoster(d);}
  else{const d=await api('getAttendees',{page,limit:20,q:$('q').value,department:$('department').value,status:$('status').value},{retry:false});if(seq!==loadSeq||staffMode)return;showPublic(d);}
 }catch(e){
  if(seq!==loadSeq)return;
  if(privateView&&['AUTH','FORBIDDEN'].includes(e.code)){setToken('');setStaffUI(false);$('staff-error').textContent='เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่';$('staff-error').hidden=false;$('staff-login').hidden=false;loadList(1);return;}
  $('list-state').innerHTML=badge('OFFLINE');$('updated').textContent='ข้อมูลอาจไม่เป็นปัจจุบัน — '+e.message;
  if(privateView&&rosterData){$('live-update').hidden=false;$('live-update').className='notice warning';$('live-update').textContent='การเชื่อมต่อขัดข้อง ข้อมูลด้านล่างเป็นข้อมูลครั้งล่าสุด';}
  else $('results').innerHTML='<div class="notice error">'+esc(e.message)+'</div>';
 }finally{if(seq===loadSeq)listBusy=false;}
}
$('staff-toggle').onclick=()=>{$('staff-login').hidden=!$('staff-login').hidden;if(!$('staff-login').hidden)$('staff-user').focus();};
$('staff-login').onsubmit=e=>{
 e.preventDefault();$('staff-error').hidden=true;
 busy($('staff-submit'),async()=>{
  try{const d=await api('login',{username:$('staff-user').value.trim(),password:$('staff-password').value});$('staff-password').value='';setToken(d.token);setStaffUI(true);await loadList(1);}
  catch(err){$('staff-error').textContent=err.message;$('staff-error').hidden=false;}
 });
};
$('staff-logout').onclick=()=>{
 const request=api('logout',{}, {admin:true,retry:false});
 setToken('');setStaffUI(false);loadList(1);
 request.catch(()=>toast('ปิดการแสดงข้อมูลในเครื่องนี้แล้ว แต่ไม่สามารถยืนยันการยกเลิกเซสชันบนเซิร์ฟเวอร์ได้','error'));
};
window.addEventListener('pnn-auth-expired',()=>{
 if(!staffMode)return;setStaffUI(false);$('staff-error').textContent='เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่';$('staff-error').hidden=false;$('staff-login').hidden=false;loadList(1);
});
$('q').oninput=debounce(()=>staffMode?drawRoster():loadList(1),200);
$('department').onchange=$('status').onchange=()=>staffMode?drawRoster():loadList(1);
$('refresh-list').onclick=()=>{if(!listBusy)loadList();};
$('expand-all').onclick=()=>{$('results').querySelectorAll('details.roster-group').forEach(el=>{el.open=true;groupOpen.set(el.dataset.group,true);});};
$('collapse-all').onclick=()=>{$('results').querySelectorAll('details.roster-group').forEach(el=>{el.open=false;groupOpen.set(el.dataset.group,false);});};
setStaffUI(staffMode);
api('getActiveEvent',{}, {retry:false}).then(d=>applySettings(d.settings)).catch(()=>{});
loadList(1);
function poll(){if(!listBusy)loadList();setTimeout(poll,staffMode?8000:12000);}
setTimeout(poll,staffMode?8000:12000);
window.addEventListener('online',()=>{if(!listBusy)loadList();});
