# ระบบเช็คชื่อออนไลน์

เว็บ (public/) → Netlify Function → Apps Script → Google Sheets

## 1. Google Sheets และ Apps Script
1. สร้าง Spreadsheet ใหม่ (ไม่ต้องแชร์สาธารณะ) แล้วเปิด ส่วนขยาย > Apps Script
2. สร้างไฟล์ Code, Attendance, Admin แล้ววางโค้ดจาก google-apps-script/
3. Project Settings > Script Properties เพิ่ม `API_KEY` (ข้อความสุ่มยาว) และ `ADMIN_PASSWORD`
4. รันฟังก์ชัน `setup` หนึ่งครั้งและอนุญาตสิทธิ์ ระบบจะสร้าง 6 ชีตพร้อมข้อมูลสมมติ
5. Deploy > New deployment > Web app: Execute as **Me**, Who has access **Anyone** แล้วคัดลอก URL /exec
   (แก้โค้ดภายหลังให้ใช้ Manage deployments > New version)

## 2. Netlify
1. อัปโหลดโฟลเดอร์ขึ้น GitHub แล้ว Import ใน Netlify (หรือ `npx netlify-cli deploy --prod`)
   การลากวางไฟล์จะไม่สร้าง Function
2. Environment variables: `GAS_URL` = URL /exec, `API_KEY` = ค่าเดียวกับข้อ 1.3
3. Redeploy

## การแก้ไข
- ชื่อองค์กร: ชีต Settings > organization_name
- ชื่อกิจกรรม: ชีต Events > event_name
- สี: คลาส indigo/violet ใน index.html และ admin.html
- โลโก้: เพิ่ม `<img src="logo.png">` ใน header ของ index.html
- นำเข้า CSV: ใช้ ไฟล์ > นำเข้า ของ Google Sheets แล้ววางในชีต Students โดยตั้งคอลัมน์เป็นข้อความ รหัสต้องมีขีด

## Test cases
| ทดสอบ | ผลที่ต้องได้ |
|---|---|
| รหัส 6930800000 ขณะกิจกรรมเปิด | พบข้อมูล บันทึกเรียบร้อย มีแถวใน Attendance |
| บันทึกรหัสเดิมซ้ำ | แจ้งว่าเช็คแล้ว พร้อมเวลาเดิม |
| รหัสที่ไม่มี | ไม่พบข้อมูลนักศึกษา |
| หลังเวลามาสาย | สถานะ มาสาย |
| หลังเวลาปิด | บันทึกไม่ได้ ผู้ไม่มาเป็น ขาด |
| รหัสผ่านผู้ดูแลผิด | เข้าไม่ได้ |
