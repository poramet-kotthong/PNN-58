'use strict';
let listPage=1,loadSeq=0,listBusy=false;
async function loadList(page=listPage){

 const seq=++loadSeq;listBusy=true;listPage=page;
 try{const d=await api('getAttendees',{page,limit:20,q:$('q').value,department:$('department').value,status:$('status').value},{retry:false});if(seq!==loadSeq)return;
 $('list-event').textContent=d.event||'ยังไม่มีกิจกรรม';$('list-state').innerHTML=badge(d.state);$('list-stats').innerHTML=d.mode==='off'?'':statsCard('เข้าร่วมแล้ว',fmtNum(d.total),'green')+statsCard('มาสาย',fmtNum(d.late),'orange')+statsCard('ตรงเวลา',fmtNum(d.total-d.late),'accent');
 $('list-mode').textContent=d.mode==='off'?'ผู้ดูแลปิดหน้ารายชื่อสาธารณะ':d.mode==='count'?'แสดงจำนวนเท่านั้นเพื่อความเป็นส่วนตัว':'แสดงชื่อแบบย่อ โดยไม่เปิดเผยรหัสนักศึกษา';
 $('list-filters').hidden=d.mode!=='names';$('list-pages').hidden=d.mode!=='names';
 if(d.mode==='names'){const old=$('department').value;$('department').innerHTML=options(d.departments||[],old,'ทุกฝ่าย');$('results').innerHTML=table(['ชื่อ','ฝ่าย','สถานะ'],d.items,r=>td(r.name)+td(r.department)+'<td>'+badge(r.status)+'</td>');pager($('list-pages'),{total:d.filteredTotal,page:d.page,limit:d.limit||20},loadList);}else $('results').innerHTML='<p class="empty">'+esc(d.mode==='off'?'การแสดงข้อมูลถูกปิด':'ไม่มีการเปิดเผยรายชื่อสาธารณะ')+'</p>';
 $('updated').textContent='อัปเดตล่าสุด '+new Date().toLocaleTimeString('th-TH',{timeZone:'Asia/Bangkok'});
 }catch(e){if(seq===loadSeq){$('list-state').innerHTML=badge('OFFLINE');$('results').innerHTML='<div class="notice error">'+esc(e.message)+'</div>';$('updated').textContent='ข้อมูลอาจไม่เป็นปัจจุบัน';}}finally{if(seq===loadSeq)listBusy=false;}
}
$('q').oninput=debounce(()=>loadList(1));$('department').onchange=$('status').onchange=()=>loadList(1);$('refresh-list').onclick=()=>loadList();$('results').innerHTML=skeleton();api('getActiveEvent').then(d=>applySettings(d.settings)).catch(()=>{});loadList();setInterval(()=>{if(!listBusy)loadList();},12000);
