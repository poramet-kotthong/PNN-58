# ผลตรวจสอบและรายการทดสอบก่อนเปิดใช้จริง

## ทดสอบในเครื่อง (23 ธันวาคม 2569)

| การทดสอบ | ผลที่ตรวจจริง |
|---|---|
| JavaScript syntax: public/*.js, Netlify proxy | ผ่าน (node --check) |
| Apps Script JavaScript syntax | ผ่าน (ต่อไฟล์ Code, Attendance, Admin แล้วตรวจด้วย Node) |
| Setup / Migration กับโครงสร้างและข้อมูลจำลองแบบเดิม | ผ่าน: หัวคอลัมน์เพิ่มต่อท้าย, ไม่ลบข้อมูล, ทำซ้ำได้ |
| API workflow แบบ in-memory | ผ่าน: auth, role, PIN, WAITING/OPEN/LATE/CLOSED, บันทึกและ duplicate, event switch, snapshot, update status, audit, import, private/public images, report |
| Netlify proxy unit test | ผ่าน: method/body/action, env, response fields |
| ความสอดคล้อง allowlist, GAS routes, Frontend API calls | ผ่าน |
| QR version 5-L mask 0 | ผ่าน: เทียบ matrix ขนาด 37×37 กับ independent reference encoder (ReportLab), ต่างกัน 0 modules สำหรับ URL ทดสอบ |
| Automated browser test | ยังไม่ผ่านการรัน: เรียก launch Chromium แล้วพบ binary ของระบบไม่ติดตั้ง/เข้าถึงไม่ได้; script ทดสอบอยู่ใน tests/browser.test.cjs |
| Apps Script + Sheets + Netlify บนบัญชีจริง | ยังไม่ได้ Deploy หรือทดสอบจริง |

Backend test runner: 5 tests passed, 0 failed ในเครื่องทดสอบ ไม่อ้างว่าเป็น integration test กับ Google จริง. ชุด service emulator จำลองชีต, lock, property, cache, HMAC และ Drive; ข้อจำกัด quota และพฤติกรรม Apps Script/Drive จริงต้องตรวจแยก

## Checklist สำหรับ staging (ใช้ Spreadsheet สำเนา)

- [ ] สำรอง Sheet และ Apps Script เดิม; ติดตั้งเวอร์ชัน 2.0 บน Sheet สำเนา
- [ ] setup/migrate ซ้ำสองรอบ ตรวจแถวเดิมและ EventMembers ไม่ซ้ำ
- [ ] ตรวจรหัสขึ้นต้นด้วย 0 และรหัสรูปแบบมีขีด
- [ ] ทดสอบ deploy /exec, Netlify GAS_URL/API_KEY และ CSP
- [ ] เช็กชื่อเมื่อ WAITING/CLOSED/OFFLINE: ปุ่มปิดและ backend ปฏิเสธ
- [ ] เปิดหน้าเว็บค้างขณะผู้ดูแลสลับกิจกรรม; ตรวจการอัปเดตภายใน 10–15 วินาที
- [ ] เช็กชื่อตรงเวลา/มาสาย/ขอบเขตเวลาเปิดและปิดตามนาฬิกาไทย
- [ ] เปลี่ยนกิจกรรมระหว่างยืนยัน; ต้องไม่บันทึกไปยังกิจกรรมผิด
- [ ] PIN ถูก/ผิด/หมดอายุ ticket; ลองรหัสเดิมซ้ำแล้วไม่เพิ่มแถว
- [ ] เช็กชื่อพร้อมกันจากโทรศัพท์ 20–30 เครื่องหรือ load test ที่ได้รับอนุญาต, ตรวจ timeout/lock/quota และไม่มี duplicate
- [ ] ทดสอบ min/max รอบการนำเข้า CSV, ข้อมูลผิด, แถวซ้ำและแถวที่มี formula injection
- [ ] เปลี่ยนข้อมูลนักศึกษา/ฝ่ายหลัง snapshot; รายงานกิจกรรมเก่าไม่เปลี่ยน
- [ ] แก้ไขสถานะ/เหตุผล ตรวจ Audit Log และเวลาเดิม
- [ ] กำหนด OFF/COUNT/NAMES; ตรวจว่าไม่มี full ID, profile image หรือข้อมูลส่วนบุคคลเกินจำเป็นใน network response
- [ ] ใช้ VIEWER/ADMIN/SUPER_ADMIN; ทดลองเรียก API ที่เกินสิทธิ์; logout/ระงับ/เปลี่ยนรหัสแล้วยกเลิก session
- [ ] ตรวจ rate limiting ใน staging โดยไม่ทำลายบริการ; password brute-force protection, role change
- [ ] อัปโหลด JPEG/PNG/WebP จริง ตรวจขนาด, preview, private profile, ภาพสาธารณะ; ตรวจสิทธิ์ Drive
- [ ] ทดสอบประกาศตามเวลา, settings, theme, dark mode, keyboard navigation
- [ ] เปิด Live Dashboard, สแกน QR จากมือถือ, พิมพ์/Save PDF และตรวจอักษรไทยใน CSV/PDF
- [ ] ทดสอบบน iOS/Android/desktop, Chrome/Edge/Safari, network offline และการกลับมา online
- [ ] ตรวจการสำรอง กู้คืน และ rollback โดยไม่ทำ attendance ใหม่หาย

## ทดสอบซ้ำ

```bash
npm test
npm install
npx playwright install chromium
npm run test:browser
```

Browser test ใช้ local HTTP server และข้อมูลทดสอบใน memory เท่านั้น ไม่ใช้บัญชีหรือ Spreadsheet จริง
