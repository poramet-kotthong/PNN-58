/** Runs the real browser pages against the in-memory test backend.
 * Run separately: npm run test:browser (requires Playwright and Chromium).
 */
const {test}=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{createEmulator}=require('./emulator.cjs');
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.ttf':'font/ttf','.txt':'text/plain; charset=utf-8'};
test('real public and admin pages: check-in confirmation, duplicate, filters, 10 menus, QR, mobile',async()=>{
 const e=createEmulator();e.run('setup()');e.run('bootstrapAdmin()');const token=e.call('login',{username:'admin',password:'test-only-password-123'}).data.token;
 const ok=(a,d)=>{const r=e.call(a,d,token);assert.equal(r.success,true,JSON.stringify(r));return r.data;};
 ok('saveDepartment',{department_name:'วิชาการ'});ok('saveStudent',{student_id:'0123456789',full_name:'นักศึกษา ทดสอบ',department:'วิชาการ',year:'1',faculty:'วิทยาศาสตร์',status:'active'});
 const event=ok('saveEvent',{event_name:'กิจกรรมทดสอบระบบ',event_date:'2027-01-01',start_time:'08:00',late_time:'09:00',end_time:'10:00',pinAction:'set',pin:'1234',description:'ระบบทดสอบอัตโนมัติเท่านั้น'}).id;ok('openEvent',{eventId:event});ok('saveSettings',{public_list:'names'});
 const root=path.resolve(__dirname,'../public');const server=http.createServer(async(req,res)=>{if(req.url==='/.netlify/functions/api'){let chunks=[];for await(const c of req)chunks.push(c);try{const body=JSON.parse(Buffer.concat(chunks));res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(e.call(body.action,body.data,body.token,'test-secret','test-browser')));}catch(err){res.writeHead(500);res.end(String(err));}return;}const file=path.resolve(root,'.'+(req.url==='/'?'/index.html':req.url.split('?')[0]));if(!file.startsWith(root+'/')||!fs.existsSync(file)){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':MIME[path.extname(file)]||'application/octet-stream'});res.end(fs.readFileSync(file));});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
  const page=await browser.newPage({viewport:{width:1366,height:900}}),errors=[];page.on('pageerror',err=>errors.push(err.message));page.setDefaultTimeout(8000);
  await page.goto(base+'/index.html');await page.locator('#find:enabled').waitFor();await page.locator('#student-id').fill('0123456789');await page.locator('#find').click();await page.locator('#confirm:visible').waitFor();assert.match(await page.locator('#student-details').innerText(),/นักศึกษา ทดสอบ/);await page.locator('#pin').fill('1234');await page.locator('#save-check').click();await page.locator('#receipt:visible').waitFor();assert.match(await page.locator('#receipt').innerText(),/บันทึกการเช็กชื่อสำเร็จ/);
  await page.locator('#home-check').click();await page.locator('#student-id').fill('0123456789');await page.locator('#find').click();await page.locator('#pin').fill('1234');await page.locator('#save-check').click();await page.locator('#receipt:visible').waitFor();assert.match(await page.locator('#receipt').innerText(),/คุณเช็กชื่อไว้แล้ว/);assert.equal(e.getRows('Attendance').length,1);
  await page.goto(base+'/list.html');await page.locator('#results table').waitFor();assert.match(await page.locator('#results').innerText(),/นักศึกษา ท\./);assert.doesNotMatch(await page.locator('#results').innerText(),/012345678/);
  await page.goto(base+'/admin.html');await page.locator('#username').fill('admin');await page.locator('#password').fill('test-only-password-123');await page.locator('#login-btn').click();await page.locator('#dash-data .donut').waitFor();assert.equal(await page.locator('[data-section]').count(),10);
  // Logged-in staff can see the full current roster; anonymous view above remains masked.
  await page.getByRole('link',{name:'รายชื่อสดทีมทะเบียน'}).click();
  await page.locator('.roster-group').waitFor();
  assert.match(await page.locator('#results').innerText(),/นักศึกษา ทดสอบ/);
  assert.match(await page.locator('#results').innerText(),/012345678-9/);
  assert.match(await page.locator('#results').innerText(),/1\/1/);
  await page.locator('#collapse-all').click();
  assert.equal(await page.locator('details.roster-group[open]').count(),0);
  await page.locator('#expand-all').click();
  assert.equal(await page.locator('details.roster-group[open]').count(),1);
  await page.goto(base+'/admin.html');await page.locator('#dash-data .donut').waitFor();

  if(process.env.PNN_SCREENSHOT_DIR){fs.mkdirSync(process.env.PNN_SCREENSHOT_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.PNN_SCREENSHOT_DIR,'admin.png'),fullPage:true});}
  for(const [id,selector] of [['events','#ev-res table'],['students','#stu-res table'],['attendance','#report-res table'],['departments','#dept-res table'],['reports','#report-res table'],['announcements','#ann-res table'],['settings','#settings-form'],['admins','#admins-res table'],['audit','#audit-res table']]){await page.locator('[data-section="'+id+'"]').click();await page.locator(selector).waitFor();assert.equal(await page.locator('#workspace .notice.error').count(),0,id);}
  await page.locator('[data-section="events"]').click();await page.locator('[data-action=qr]').first().click();await page.locator('#qr-canvas').waitFor();assert.equal(await page.locator('#qr-canvas').evaluate(c=>c.width),360);await page.locator('#modal-close').click();
  await page.locator('[data-section="events"]').click();await page.locator('#new-event').click();await page.locator('[name=event_name]').fill('ทดสอบสร้างจากเว็บ');await page.locator('[name=event_date]').fill('2027-01-02');await page.locator('#save-edit').click();await page.locator('#modal').waitFor({state:'hidden'});await page.getByText('ทดสอบสร้างจากเว็บ',{exact:true}).waitFor();
  await page.goto(base+'/live.html');await page.waitForFunction(()=>document.getElementById('live-total').textContent==='1');
  await page.setViewportSize({width:390,height:844});await page.goto(base+'/index.html');await page.locator('#find:enabled').waitFor();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));if(process.env.PNN_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.PNN_SCREENSHOT_DIR,'mobile.png'),fullPage:true});
  ok('closeEvent',{eventId:event});await page.reload();await page.locator('.badge.CLOSED').waitFor();assert.equal(await page.locator('#find').isDisabled(),true);
  assert.deepEqual(errors,[]);
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
});
