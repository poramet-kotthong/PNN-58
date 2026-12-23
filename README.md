# PNN Attendance System 2.0

ระบบเช็กชื่อกิจกรรมออนไลน์ภาษาไทยสำหรับองค์กรนักศึกษา พัฒนา Full System Rewrite จาก [PNN-58](https://github.com/poramet-kotthong/PNN-58/tree/main) ฉบับ commit `c209d4e881b2cf2a5216ee9d0ff09256b0e413c5` เมื่อ 23 ธันวาคม 2569

> **สถานะส่งมอบ:** ซอร์สโค้ดสำหรับติดตั้งและทดสอบ ระบบ API และ Migration ผ่านชุดทดสอบในเครื่องโดยใช้ Apps Script service emulator ไม่ได้ Deploy จริงบนบัญชี Google หรือ Netlify ของผู้ใช้ ยังต้องทดสอบกับ Spreadsheet สำเนาและบัญชีจริงก่อนใช้ในงานที่มีข้อมูลนักศึกษา

## 1. ภาพรวม

Browser (HTML / CSS / JavaScript) → Netlify Function → Google Apps Script Web App → Google Sheets + private Google Drive folder

- หน้าเช็กชื่อ: ดึงสถานะจาก Backend ทุก 12 วินาที ใช้เวลาเซิร์ฟเวอร์ ตรวจสอบสิทธิ์และ PIN ออกใบยืนยันพร้อมรหัสอ้างอิง
- รายชื่อสาธารณะ: จำนวน, มาสาย, ค้นหา, ฝ่าย, สถานะ, แบ่งหน้าเมื่ออนุญาตแสดงชื่อย่อ
- หน้า Admin: 10 เมนู, จัดการกิจกรรม/นักศึกษา/ฝ่าย/เช็กชื่อ/รายงาน/ประกาศ/รูปภาพ/ตั้งค่า/สิทธิ์/Audit Log
- Live Dashboard: สถานะ, เวลา, นับถอยหลัง, จำนวนผู้มาและมาสาย; แสดงเต็มหน้าจอ
- เก็บ Snapshot รายชื่อสมาชิกเพื่อรายงานย้อนหลังและใช้ LockService ภายใต้คำสั่งเขียนข้อมูล
- ใช้ Design Tokens, CSS responsive, Dark Mode, ฟอนต์ Noto Sans Thai แบบ local, ไม่มี Tailwind CDN
- โซนเวลา Asia/Bangkok; รหัสนักศึกษาเก็บเป็นข้อความรูปแบบ `012345678-9`

## 2. โครงสร้างไฟล์

```
PNN-58/
├── public/
│   ├── index.html          # เช็กชื่อ
│   ├── list.html           # รายชื่อ/สถิติสาธารณะ
│   ├── admin.html          # Dashboard และ login
│   ├── live.html           # จอโปรเจกเตอร์
│   ├── app.js              # API client, UI, CSV, รูปภาพ, เวลาและธีม
│   ├── checkin.js          # ขั้นตอนเช็กชื่อและ polling
│   ├── list.js             # ค้นหา กรอง แบ่งหน้าอัตโนมัติ
│   ├── admin.js            # UI และการเชื่อม Admin API
│   ├── live.js             # polling จอ Live Dashboard
│   ├── qr.js               # QR code สร้างใน Browser ไม่มี API ภายนอก
│   ├── style.css           # Design system, responsive, print styles
│   └── assets/             # Noto Sans Thai + ใบอนุญาตฟอนต์
├── google-apps-script/
│   ├── Code.gs             # Database, Router, Migration, Auth, Audit, Security
│   ├── Attendance.gs       # Event phase, Snapshot, Check-in, Report
│   ├── Admin.gs            # CRUD, Dashboard, Report, Images, Admins
│   └── appsscript.json     # V8, Asia/Bangkok, OAuth scopes
├── netlify/functions/api.js # API Proxy
├── netlify.toml            # Publish, Functions, Headers, CSP
├── .env.example            # ตัวแปรตัวอย่าง (ไม่ใช่ความลับจริง)
├── .gitignore
├── package.json            # คำสั่งทดสอบ local
├── tests/                  # Emulator และ automated test
├── ARCHITECTURE.md         # วิเคราะห์ระบบเดิมและสัญญา API
├── TEST_REPORT.md          # ผลทดสอบที่ทำจริง + checklist หลัง Deploy
└── README.md
```

## 3. การติดตั้ง Google Sheets และ Apps Script

### 3.1 เตรียม Spreadsheet

**ระบบใหม่:** สร้าง Google Sheet เปล่า ตั้งชื่อ PNN Attendance 2.0 และไม่ตั้งค่าแชร์เป็นสาธารณะ

**ระบบเดิม:** ทำสำเนา Spreadsheet ทั้งไฟล์ก่อน โดยไปที่ File → Make a copy และเก็บสำเนาที่จำกัดการเข้าถึงไว้ แนะนำติดตั้งระบบ 2.0 บนสำเนาเพื่อทดสอบก่อน ไม่รัน Migration กับระบบจริงจนกว่าตรวจสอบแล้วผ่าน

คัดลอก Spreadsheet ID จาก URL ช่วงระหว่าง `/d/` กับ `/edit`

### 3.2 สร้างโปรเจกต์ Apps Script

1. เปิด Spreadsheet → Extensions → Apps Script
2. สร้างหรือแทนที่ไฟล์ `Code.gs`, `Attendance.gs`, `Admin.gs` ด้วยเนื้อหาจากโฟลเดอร์ google-apps-script ทั้งหมด (ห้ามมีฟังก์ชันเดิมซ้ำ)
3. Project Settings → เปิดการแสดง manifest และแทนที่ `appsscript.json` หรือกำหนด timezone เป็น Asia/Bangkok, runtime V8
4. Project Settings → Script Properties เพิ่มค่าต่อไปนี้

| Property | วิธีตั้ง |
|---|---|
| `SPREADSHEET_ID` | ID ของ Sheet ที่จะใช้งาน |
| `API_KEY` | สุ่มข้อความลับยาวอย่างน้อย 32 ตัวอักษรจาก password manager |
| `BOOTSTRAP_USERNAME` | ชื่อบัญชีเริ่มต้น เช่น admin |
| `BOOTSTRAP_PASSWORD` | รหัสผ่านแบบสุ่มอย่างน้อย 16 ตัวอักษร |
| `AUTH_PEPPER` | ไม่ต้องสร้างเอง; setup() จะสร้างถ้ายังไม่มี |
| `IMAGE_FOLDER_ID` | ไม่จำเป็น ระบบสร้างโฟลเดอร์ Drive แบบไม่แชร์สาธารณะในครั้งแรกที่อัปโหลด |
| `SCHEMA_VERSION` | ไม่ต้องตั้งเอง |

ห้ามส่งค่าความลับผ่าน GitHub หรือ Frontend และอย่าลบ/เปลี่ยน AUTH_PEPPER หลังสร้างบัญชี เพราะจะทำให้ hash และ PIN เดิมตรวจสอบไม่ได้

5. เลือกฟังก์ชัน `setup` (หรือ `migrate` สำหรับระบบเดิม) แล้ว Run อนุญาตสิทธิ์ตามที่ Google แสดง ตรวจสอบ Execution ว่าจบสำเร็จ
6. ตรวจสอบชีตและหัวคอลัมน์ตาม Schema ในข้อ 7 โดยเฉพาะจำนวนสมาชิกเดิม
7. เลือก `bootstrapAdmin` แล้ว Run หนึ่งครั้งเพื่อสร้าง SUPER_ADMIN; ระบบจะลบ BOOTSTRAP_PASSWORD, BOOTSTRAP_USERNAME และ ADMIN_PASSWORD (จากระบบเดิม) ออกจาก Script Properties หลังสร้างสำเร็จ
8. หากยังมีค่า ADMIN_PASSWORD เดิมหรือค่าชั่วคราวค้างหลังขั้นตอนล้มเหลว ให้ตรวจสอบและจัดการทันที; อย่านำรหัสเก่าที่เก็บแบบ plain text มาใช้ซ้ำ

### 3.3 Deploy Apps Script

1. Deploy → New deployment → Web app
2. Execute as: Me (เจ้าของที่มีสิทธิ์เข้าถึง Sheet/Drive)
3. Who has access: Anyone หากนโยบาย Google Workspace อนุญาต (Netlify เป็น server-to-server)
4. Deploy แล้วคัดลอก Web App URL ที่ลงท้ายด้วย `/exec` ไม่ใช้ `/dev`
5. หลังแก้ Apps Script ให้ Manage deployments → Edit → New version → Deploy เพื่ออัปเดต deployment เดิม

Web App ไม่เปิด Sheet สาธารณะ; ทุก POST ถูกตรวจ API_KEY ก่อนเข้า Router และ Admin API ตรวจ Session กับ Role เพิ่มเติม

หากองค์กรไม่อนุญาต Anyone ไม่ควรเปลี่ยนสิทธิ์โดยพลการ ให้ปรึกษาผู้ดูแล Google Workspace ก่อน

## 4. GitHub และ Netlify

### 4.1 อัปโหลด GitHub

หลังแตก ZIP ให้ใช้โฟลเดอร์ `PNN-58` เป็น root ของ repository ไม่ใช่โฟลเดอร์ parent ที่ซ้อนอีกชั้น

เริ่ม Git repository ใหม่หรือใช้ branch แยก เช่น `rewrite-v2` เพื่อไม่เขียนทับ main ทันที เก็บ tag/commit เก่าก่อน merge

```bash
git init
git add .
git commit -m "PNN Attendance System 2.0"
git branch -M main
git remote add origin https://github.com/YOUR-ACCOUNT/YOUR-REPO.git
git push -u origin main
```

หากใช้ repository เดิม ให้ clone / checkout branch ใหม่ แล้วคัดลอกไฟล์ลง branch นั้นแทนคำสั่ง git init ไม่ใช้ force push และตรวจ diff ก่อน merge

### 4.2 Deploy ผ่าน Netlify

1. เปิด Netlify → Add new site/project → Import existing project จาก GitHub
2. เลือก repository และ branch ที่จะทดสอบ
3. Build command: เว้นว่าง; Publish: `public`; Functions: `netlify/functions` (netlify.toml กำหนดให้แล้ว)
4. Site/Project configuration → Environment variables สร้าง
   - GAS_URL = Apps Script deployment URL /exec
   - API_KEY = ค่าที่ตรงกับ Script Properties
5. Deploy / Redeploy
6. เปิด `/index.html`, `/admin.html`, `/list.html`, `/live.html`
7. เปิด devtools → Network ตรวจสอบว่าคำขอจาก Browser ไปยัง /.netlify/functions/api ไม่มี GAS_URL หรือ API_KEY
8. Production ให้บังคับ HTTPS และจำกัดการเข้าถึง Dashboard ผู้ดูแลตามนโยบายองค์กร

ลากเฉพาะ HTML ไปวางบน Netlify Drop จะไม่ติดตั้ง Function; ต้อง Deploy ทั้ง repository

## 5. การใช้งานครั้งแรก

1. เปิด /admin.html แล้ว login ด้วยบัญชีชั่วคราวที่ตั้งไว้
2. เพิ่มฝ่ายในเมนูจัดการฝ่าย (หรือใช้ฝ่ายเดิม)
3. เพิ่มสมาชิกหรือนำเข้า CSV โดยดาวน์โหลด template จากหน้า Admin; CSV ใช้ UTF-8
4. ในหน้า ตั้งค่าเว็บไซต์: ตั้งชื่อองค์กร ข้อมูลติดต่อ สี โลโก้ ภาพปกและรูปพื้นหลัง ปิด/เปิด Dark Mode และระบบ PIN
5. สร้างกิจกรรม กรอกวันที่ เวลาเปิด เวลาเริ่มมาสาย เวลาปิด เลือกฝ่ายที่มีสิทธิ์ และ PIN ตามต้องการ
6. กด **อัตโนมัติ** เพื่อเลือกเป็นกิจกรรมหลักตามเวลา หรือ **เปิด** เพื่อเปิดทันทีด้วยตนเอง
7. กด QR เพื่อสร้าง QR ของหน้าเช็กชื่อปัจจุบัน ดาวน์โหลด PNG แล้วสแกนจากมือถือเพื่อตรวจสอบ URL จริง
8. เปิดหน้า index.html ทดสอบนักศึกษาทดสอบที่สร้างบน Sheet สำเนา
9. เปิดรายงานและ Live Dashboard ตรวจจำนวนและสถานะ พร้อมทดสอบปิดกิจกรรม

## 6. กฎธุรกิจที่สำคัญ

### สถานะกิจกรรม (Backend authoritative)

| สถานะ | เงื่อนไข |
|---|---|
| WAITING | mode auto ก่อนเวลาเปิด |
| OPEN | mode auto ตั้งแต่เวลาเปิดถึงก่อนเวลามาสาย |
| LATE | mode auto ตั้งแต่เวลามาสายถึงก่อนเวลาปิด |
| CLOSED | mode auto ถึง/หลังเวลาปิด หรือ mode manual_closed |
| NO_EVENT | ไม่มีกิจกรรมหลัก หรือกิจกรรมถูกเก็บเข้าคลัง |
| OFFLINE | Frontend ติดต่อ API ไม่ได้ ไม่ถือว่า CLOSED |

- มี primary event เพียงหนึ่งเดียวผ่าน Settings.active_event_id
- **เปิดเอง** (manual_open) จะรับเช็กชื่อจนกว่าจะกดปิด หรือเลือกอัตโนมัติ/กิจกรรมหลักอื่น; หลังเวลามาสายจะเป็น LATE แม้เปิดเอง ผู้ดูแลควรปิดทันทีเมื่อเสร็จงาน
- **ปิดเอง** (manual_closed) ไม่เปิดกลับตามเวลาอัตโนมัติ ต้องสั่งเปิดหรือเลือกอัตโนมัติอย่างชัดเจน
- การเปลี่ยน primary event ปิดกิจกรรมเดิมและบันทึก Snapshot ก่อน
- เลือกกิจกรรมหลัก/เปิด/ปิด/เก็บคลังจะ Freeze รายชื่อผู้มีสิทธิ์; กิจกรรมเดิมที่เปิดตามเวลาจาก Migration จะ Freeze เมื่อระบบพบครั้งแรก
- การลงทะเบียนเช็กชื่อรหัสเดิมซ้ำคืนเวลา/รหัสอ้างอิงเดิม ไม่เขียนแถวใหม่
- Ticket ยืนยันรหัสผูกกับ event + student_id และหมดอายุใน 3 นาที Backend ตรวจซ้ำทั้งเวลา กิจกรรม สมาชิก และ PIN
- สถานะสมาชิก inactive ทำให้เช็กชื่อใหม่ไม่ได้ แม้มีรายชื่อ Snapshot อยู่ แต่รายงานย้อนหลังยังคงรายชื่อเดิม
- Report Preview ของกิจกรรมที่ยังไม่ Freeze ใช้รายชื่อปัจจุบันเท่านั้น หลัง Freeze ใช้ EventMembers
- เมื่อปิดกิจกรรม คนที่ไม่มี Attendance จะปรากฏเป็นขาดโดยคำนวณจาก Snapshot ไม่สร้างแถวขาดอัตโนมัติ
- เมื่อผู้ดูแลเปลี่ยนสถานะ ต้องกรอกเหตุผลและบันทึก Audit Log; การแก้ไขสถานะใน Sheet ด้วยตนเองไม่ผ่าน Audit API จึงควรจำกัดผู้แก้ Sheet
- QR เป็น URL หน้าหลักของไซต์ปัจจุบัน ไม่ผูกกับ event ID เพื่อให้ URL เดิมใช้กับกิจกรรมหลักใหม่ได้; encoder version 5-L รองรับ URL UTF-8 ไม่เกิน 106 ไบต์

### สิทธิ์

| สิทธิ์ | ความสามารถ |
|---|---|
| SUPER_ADMIN | ทุกเมนู รวมแก้ตั้งค่าเว็บไซต์และจัดการบัญชี |
| ADMIN | อ่านรายงานและแก้กิจกรรม นักศึกษา ฝ่าย สถานะ ประกาศ และอัปโหลดภาพ |
| VIEWER | อ่าน Dashboard, รายงาน, ข้อมูล, ตั้งค่าแบบอ่านอย่างเดียว ไม่แก้ไข |
| ผู้ใช้งานสาธารณะ | เช็กชื่อ ค้นรหัสในขณะเปิด และดูรายชื่อที่ผู้ดูแลอนุญาต |

ผู้ดูแลทุกระดับเปลี่ยนรหัสผ่านของตนเองได้ เซสชัน 6 ชั่วโมง; logout หรือระงับ/เปลี่ยนรหัส/เปลี่ยนสิทธิ์จะยกเลิก session ที่เกี่ยวข้อง ห้ามระงับ SUPER_ADMIN คนสุดท้าย

## 7. Schema Google Sheets

| Sheet | Primary key / ความสัมพันธ์ | ฟิลด์หลักและฟิลด์เพิ่ม |
|---|---|---|
| Students | student_id | student_id, full_name, nickname, year, faculty, department, status, profile_image, updated_at |
| Attendance | attendance_id; unique event_id + normalized student_id | attendance_id, event_id, student_id, date, check_in_time, status, created_at, updated_at, updated_by, reason |
| Events | event_id | event_id, event_name, event_date, start_time, late_time, end_time, event_status, created_at, description, mode, archived, eligible_departments, pin_hash, poster, snapshot_at, snapshot_source, updated_at |
| Departments | department_id | department_id, department_name, status, updated_at |
| Settings | setting_key | setting_key, setting_value |
| AuditLogs | log_id | log_id, admin_id, action, target_id, old_value, new_value, timestamp, reason |
| Admins | admin_id; username unique | admin_id, username, display_name, role, status, salt, password_hash, created_at, updated_at |
| Sessions | session_id | session_id, admin_id, token_hash, expires_at (epoch ms), revoked, created_at |
| EventMembers | event_id + normalized student_id | event_id, student_id, full_name, nickname, year, faculty, department, snapshot_at |
| Announcements | announcement_id | announcement_id, title, body, image, start_at, end_at, status, updated_at |
| Images | image_id | image_id, drive_id, mime, visibility, created_at, owner_id |

Departments ใน Students ใช้ชื่อฝ่ายตาม schema เดิมเพื่อความเข้ากันได้; เปลี่ยนชื่อฝ่ายผ่าน API จะอัปเดตสมาชิกและกิจกรรมที่ยังไม่ Freeze แต่ไม่เปลี่ยน Snapshot ย้อนหลัง; ไม่รองรับการลบฝ่ายแบบถาวร ให้ระงับแทน

## 8. Migration / Backup / Rollback

### ก่อน Migration

- ทำสำเนา Spreadsheet และจดจำนวนแถวแต่ละชีต
- เก็บสำเนา Apps Script เวอร์ชันเดิม และจด Deployment URL/Netlify settings
- สำรองภาพใน Drive ด้วยถ้ามีภาพจริง; การสำรอง Sheet อย่างเดียวไม่สำรองไฟล์ Drive
- ตรวจหัวคอลัมน์ซ้ำ ชื่อชีต รหัสที่เคยถูกแปลงเป็นตัวเลข และข้อมูลผิดรูปแบบ
- รหัสที่เลขศูนย์หายไปก่อน Migration ไม่สามารถกู้คืนจากตัวเลขเพียงอย่างเดียว ต้องตรวจต้นฉบับ

### Migration

`setup()` และ `migrate()` ทำงานเดียวกันแบบ idempotent:
1. สร้างชีตที่ไม่มีและเพิ่มหัวคอลัมน์ที่ขาด **ต่อด้านขวา** โดยไม่ลบหรือย้ายคอลัมน์เดิม
2. ตั้งคอลัมน์ student_id ให้เป็นข้อความ; ระบบอ่านทั้งรหัส 10 หลักและมีขีดเดิม
3. เติมเฉพาะค่า Settings ที่ยังไม่มี และสร้าง AUTH_PEPPER หากยังไม่มี
4. เพิ่ม mode ตามสถานะเดิม
5. สร้าง EventMembers ย้อนหลังสำหรับกิจกรรมเก่าที่ปิดหรือมี Attendance โดยใช้ข้อมูลปัจจุบันรวมผู้เคยบันทึกจริง พร้อมติดป้าย `legacy-reconstructed`
6. ไม่เพิ่มสมาชิกหรือกิจกรรมตัวอย่าง ไม่ลบ Attendance เดิม ไม่แก้ไขชื่อหรือรหัสจากข้อมูลเดิมแบบคาดเดา
7. ทดสอบรายงานเดิมเทียบกับสำเนาสำรอง โดยเฉพาะคนที่ถูกลบ/ย้ายฝ่ายก่อน Migration รายงานเก่าไม่สามารถย้อนคืนรายชื่อ ณ วันจัดจริงได้หากไม่เคยเก็บ Snapshot

รัน `backupDatabase()` จาก Apps Script editor เพื่อสร้างสำเนา Sheet ผ่าน Drive ได้ (บันทึก ID สำเนาที่คืนมา) ไม่ใช่ API สาธารณะ

### Rollback

หยุดรับข้อมูลชั่วคราวก่อน rollback เพื่อลดการสูญหายของรายการใหม่
- เลือก Apps Script Deployment version เดิมหรือคืนโค้ดเดิม
- Netlify rollback deploy ไป version/tag เดิม และชี้ GAS_URL ไป deployment เดิม
- หากต้องย้อนข้อมูล ให้ใช้ Spreadsheet สำรองด้วย SPREADSHEET_ID ที่ถูกต้องและทบทวนรายการ Attendance ที่เพิ่มหลัง backup ก่อนสลับ
- อย่าลบชีตใหม่หรือข้อมูลที่เพิ่มหลัง migration จนกว่าจะ reconcile กับระบบสำรอง
- สำรอง/เก็บ AUTH_PEPPER และค่าความลับอย่างปลอดภัย; ไม่เก็บใน repository

## 9. รูปภาพ

- JPEG / PNG / WebP จำกัด 500 KB ต่อรูป (ตรวจ MIME, magic bytes, ขนาด)
- ใช้ตัวอย่างก่อนบันทึก อัปโหลดแล้วเก็บ file ID ใน Drive ที่ไม่แชร์สาธารณะ
- ภาพสาธารณะจะโหลดผ่าน API เฉพาะเมื่อถูกอ้างอิงจากการตั้งค่า/กิจกรรมปัจจุบัน/ประกาศที่กำลังแสดง
- รูปนักศึกษาอัปโหลดด้วย visibility=private แล้วเรียกผ่าน Admin API เท่านั้น ไม่แสดงบนสาธารณะ
- หากใช้ URL HTTPS ภายนอก ผู้ให้บริการรูปอาจทราบการเรียกดู และสิทธิ์ไฟล์ขึ้นกับแหล่งนั้น; สำหรับข้อมูลนักศึกษาแนะนำใช้ไฟล์อัปโหลด private เท่านั้น
- ปุ่มนำรูปออกจะล้างการอ้างอิง ไม่ลบไฟล์ Drive ถาวร (เพื่อป้องกันข้อมูลย้อนหลังสูญหาย) ผู้ดูแลจัดการไฟล์ที่ไม่ใช้งานใน Drive หลังตรวจสอบได้
- หากรูปมีขนาดใหญ่ให้ลดความละเอียดก่อนอัปโหลด
- Live Dashboard แสดงจำนวนเมื่อ public_list เปิด; ถ้าปิดทั้งหมด ต้องเปิดจาก session ผู้ดูแลในแท็บเดียวกันจึงจะแสดงจำนวนภายในได้

## 10. การนำเข้า / ส่งออกรายงาน

- CSV UTF-8 หัวคอลัมน์ตาม template; ต้องมี student_id และ full_name
- สร้างฝ่ายก่อนนำเข้า ไม่เขียนทับรหัสที่มีอยู่ ตรวจสอบข้อมูลก่อนยืนยันและรายงานผลรายแถว
- จัดการไฟล์นำเข้าไม่เกิน 2 MB / 2,000 รายการต่อรอบ หน้าเว็บแบ่งคำขอครั้งละ 100 รายการ Backend ตรวจซ้ำ
- ส่งออก CSV พร้อม UTF-8 BOM และป้องกัน Spreadsheet Formula Injection ฟิลด์ข้อความ
- รายงานรองรับตัวกรองกิจกรรม ช่วงวันที่ ฝ่าย สถานะ ชื่อและรหัสรายบุคคล รวมสถิติแยกฝ่ายและกิจกรรม
- กด พิมพ์ / บันทึก PDF ในหน้ารายงาน จะดึงผลทุกหน้าตามตัวกรอง (สูงสุด 20,000 แถวต่อการส่งออก; กรองให้แคบลงเมื่อมากกว่านี้) และเปิด print dialog เพื่อเลือก Save as PDF
- ตรวจการตั้งค่า A4 แนวนอนหากรายงานมีหลายคอลัมน์

## 11. ความปลอดภัยและข้อจำกัด

- API Proxy อนุญาตเฉพาะ action ที่รู้จัก, POST, body สูงสุด 1 MB, Apps Script URL HTTPS /exec, timeout 24 วินาที, ปกป้อง API_KEY และไม่ส่งค่าอื่นนอกสัญญา API
- Backend ตรวจ API_KEY, Role, Session, validation, input sanitization, LockService, rate limiting ระดับ IP/บัญชี/PIN และ ticket
- รหัสผ่านใช้ salted, peppered, iterated SHA-256; session token แบบสุ่มเก็บเฉพาะ hash ใน Sheets; token Browser เก็บใน sessionStorage และไม่ถูกส่งโดย cookie อัตโนมัติ (ลด CSRF) CSP จำกัด JavaScript เป็นไฟล์ self ทั้งหมด
- รหัสนักศึกษาไม่ใช่หลักฐานยืนยันบุคคลที่แข็งแรง ผู้ที่ทราบรหัสและ PIN อาจเช็กชื่อแทนกันได้ จึงควรใช้ PIN ที่เปลี่ยนในแต่ละกิจกรรมและกำกับสถานที่จริง หากต้องการพิสูจน์ตัวตนเข้มขึ้นควรเชื่อม SSO/identity provider ที่องค์กรอนุมัติ
- การยืนยันด้วย ticket และ rate limit ลดการเดารหัสแต่ไม่ใช่การป้องกัน abuse เต็มรูปแบบ; CacheService อาจถูกล้างก่อน TTL และ Google Apps Script/Sheets/Netlify มีข้อจำกัด timeout, concurrency และ quota
- Google Sheets ไม่ใช่ transactional database; LockService ป้องกันการเขียนพร้อมกันผ่านระบบนี้ แต่ไม่ป้องกันบุคคลที่แก้ Sheet ตรงหรือระบบอื่นไม่ใช้ lock และไม่มี transaction ข้ามชีต
- Before production: ให้ผู้รับผิดชอบ IT ทดสอบ load/timeout/concurrency, ตรวจสอบสิทธิ์ข้อมูล, password policy, backup/restore และ privacy/retention บนข้อมูลสำเนา
- ควรหมุน API_KEY ตามนโยบายองค์กรและเก็บทั้ง Script Properties/Netlify ให้ตรงกัน; ไม่เปิด public access ให้ Google Sheet
- ค่าเริ่มต้น public_list=count; โหมด names แสดงชื่อย่อและฝ่ายเท่านั้น ควรเปิดเมื่อได้รับอนุญาต
- ฟอร์มรองรับคีย์บอร์ด, focus และ reduced motion แต่ยังไม่ได้ผ่านการตรวจ accessibility แบบครบถ้วนกับ screen reader จริง

## 12. การทดสอบ local

ต้องใช้ Node.js 20 ขึ้นไป

```bash
npm test
# Optional — ทดสอบหน้าเว็บด้วย Chromium, ต้องติดตั้ง dependency และ browser:
npm install
npx playwright install chromium
npm run test:browser
```

หรือชี้ Chromium ที่ติดตั้งไว้ผ่าน environment variable CHROMIUM_PATH

ชุดทดสอบสร้างข้อมูลเฉพาะใน memory ภายใน process ไม่สร้างข้อมูลลง Sheet จริงและไม่ใช้ API_KEY จริง ดู TEST_REPORT.md สำหรับผลที่ตรวจจริงและรายการที่ยังต้องทดสอบ live

## 13. แก้ปัญหา

| อาการ | ตรวจสอบ |
|---|---|
| OFFLINE/UPSTREAM | GAS_URL /exec, deployment version, สิทธิ์ Web App, Netlify environment, execution log |
| ห้ามเข้า Admin | bootstrapAdmin(), USERNAME, รหัสผ่าน, บัญชี active, AUTH_PEPPER เดิม, session |
| ไม่มีกิจกรรม | เลือกกิจกรรมหลักโดยกดอัตโนมัติ/เปิดในเมนูกิจกรรม |
| รอเปิด/ปิด | ตรวจวันที่/timezone Asia/Bangkok และ mode; manual_closed ต้องสั่งเปลี่ยนเอง |
| ไม่พบสมาชิก | รหัส 10 หลัก, active, ฝ่ายที่มีสิทธิ์, Snapshot ณ ตอนเลือกกิจกรรม |
| รายชื่อไม่แสดง | public_list=count (ตั้งใจซ่อนชื่อ) หรือ off |
| ภาพโหลดไม่ได้ | อัปโหลดชนิด/ขนาดที่รองรับ, รูปถูกอ้างอิงในรายการที่กำลังแสดง, Drive folder owner ยังเข้าถึงได้ |
| CSV โหลดไม่ผ่าน | UTF-8, หัวคอลัมน์ถูกต้อง, ฝ่ายมีอยู่, ไม่มีรหัสซ้ำ, จำกัดขนาด |
| QR สร้างไม่ได้ | URL เกิน 106 ไบต์ ใช้ custom domain หรือ Netlify slug สั้นลง |
| BUSY / RATE_LIMIT | ไม่กดซ้ำ รอสักครู่; หากเกิดบ่อยให้ตรวจ Apps Script quota และ load test |

## 14. ไลเซนส์ฟอนต์

Noto Sans Thai อยู่ใน public/assets พร้อมข้อความลิขสิทธิ์และเงื่อนไขใบอนุญาตของแพ็กเกจฟอนต์ โปรเจกต์ไม่ได้ใช้รูปหรือโลโก้ขององค์กรที่ไม่ทราบสิทธิ์ ผู้ดูแลอัปโหลดสินทรัพย์ขององค์กรเองได้
