# Architecture & source audit

## Repository ต้นฉบับที่ตรวจ

ตรวจ source archive ของ commit c209d4e881b2cf2a5216ee9d0ff09256b0e413c5 จาก branch main:
- google-apps-script/Code.gs, Attendance.gs, Admin.gs
- netlify/functions/api.js
- public/index.html, list.html, admin.html, app.js, style.css
- netlify.toml, README.md และไฟล์ .gitkeep

รวม source files ที่มีเนื้อหา 11 ไฟล์ (excluding .gitkeep) ระบบเดิมใช้ Google Sheets 6 ชีต, Apps Script Web App, Netlify API proxy และ static pages ภาษาไทย

## จุดที่พบจากโค้ดจริงและการเปลี่ยน

| เดิม | ใหม่ |
|---|---|
| index.html เรียก getActiveEvent เพียงครั้งเดียว | polling 12 วินาที ตรวจสถานะและ event ID ซ้ำ |
| list.html เรียก getAttendees แต่ router/backend ไม่มี | API getAttendees มี mode, privacy, filter และ pagination |
| toggleEvent สลับ open/closed โดยไม่ปิดกิจกรรมเดิม | selectEvent/openEvent/closeEvent แยกคำสั่ง มี primary event หนึ่งเดียว |
| createEvent ไม่รองรับแก้รายละเอียด/เวลา/PIN/เลือกฝ่าย | saveEvent/copy/archive พร้อม validate และ snapshot |
| getReport ผูกกับ Students ปัจจุบัน | EventMembers snapshot; legacy approximation ติดป้าย |
| setup เพิ่มตัวอย่างนักศึกษา | idempotent append schema ไม่สร้างข้อมูลตัวอย่าง |
| ADMIN_PASSWORD plain text ใน Script Properties | bootstrap ชั่วคราว, salted/peppered hash, Admins และ Sessions, 3 roles |
| tokens เก็บใน cache อย่างเดียว | Session hash และ expiry/revoke ใน Sheet |
| admin.html รวม details และโค้ด inline | sidebar 10 views และ Modal, ไฟล์ admin.js, CSP self |
| CSS ซ้ำกับ Tailwind CDN | CSS variables และ local Thai fonts |
| api.js body limit 5,000 ตัวอักษรและไม่มี timeout/action allowlist | body 1 MB, action allowlist, structured response, timeout, batch import |
| AuditLogs ใช้ admin ID คงที่ | actor จริง, reason, old/new redacted |
| รูปภาพต้องแก้ source | Drive upload, image reference, permission gate |
| รหัสนักศึกษา format มีขีด | คง format เดิม รองรับ input 10 หลักและศูนย์ด้านหน้า |
| ไม่จัดการ Network offline ชัดเจน | OFFLINE แยกจาก CLOSED, retry เฉพาะ read API |
| ไม่มี Live Dashboard | live.html, polling, countdown, fullscreen |

## Standard API

Browser POST `/.netlify/functions/api`:
```json
{"action":"getStudents","data":{"page":1,"limit":25},"token":"<admin session only>"}
```

Proxy เพิ่ม key/ip จากฝั่ง server ตรวจ method/action/size และส่งไป Apps Script. Response ทุก API:
```json
{"success":true,"message":"สำเร็จ","data":{},"errorCode":null,"timestamp":"2026-12-23T09:00:00.000Z"}
```
Failure `success:false`, `data:null`, `errorCode` เช่น VALIDATION, AUTH, FORBIDDEN, NOT_FOUND, RATE_LIMIT, CONFLICT, EVENT_CHANGED, CLOSED, REVERIFY, PIN, BUSY, OFFLINE, UPSTREAM.

### API matrix

| Action | Access | Input หลัก / ผลลัพธ์ |
|---|---|---|
| getActiveEvent | Public | event, state, serverTime, public Settings, announcements |
| getStudentById | Public OPEN/LATE | studentId, eventId → confirmation data + ticket |
| saveAttendance | Public OPEN/LATE | studentId,eventId,ticket,pin → receipt; duplicate boolean |
| getAttendees | Public | page,limit,q,department,status → public mode, total, late, entries with masked name |
| getImage | Public | ref → referenced public image base64/mime |
| login | Public | username,password → token,user,expiresAt |
| sessionInfo | Viewer+ | session token → account profile |
| logout | Viewer+ | revoke session |
| changePassword | Viewer+ | oldPassword,newPassword |
| getDashboard | Viewer+ | eventId optional → summary, department, trend, recent |
| getEvents | Viewer+ | page,limit,q,archived → events, active |
| getStudents | Viewer+ | page,limit,q,department,faculty,year,status |
| getDepartments | Viewer+ | page,limit,q,eventId |
| getReport | Viewer+ | eventId,from,to,studentId,department,status,q,page,limit |
| getAuditLogs | Viewer+ | q,page,limit |
| getSettings | Viewer+ | current settings |
| getAnnouncements | Viewer+ | q,page,limit |
| getPrivateImage | Viewer+ | ref → image data after authenticated authorization |
| saveEvent | Admin+ | event_id optional,event_name,event_date,start_time,late_time,end_time,description,eligible_departments,poster,pinAction,pin |
| copyEvent | Admin+ | eventId |
| selectEvent | Admin+ | eventId → primary auto |
| openEvent | Admin+ | eventId → primary manual_open |
| closeEvent | Admin+ | eventId → manual_closed |
| archiveEvent | Admin+ | eventId → archive |
| saveStudent | Admin+ | student fields, overwrite=true + expected_updated_at for existing |
| importStudents | Admin+ | rows max 100, preview boolean |
| bulkStudents | Admin+ | ids max 100,status |
| saveDepartment | Admin+ | department_id optional,department_name,status |
| updateAttendanceStatus | Admin+ | eventId,studentId,status,reason |
| saveAnnouncement | Admin+ | announcement_id optional,title,body,image,start_at,end_at,status |
| uploadImage | Admin+ | mime,base64,private → img:ID |
| saveSettings | Super Admin | allowlisted setting keys |
| getAdmins | Super Admin | q,page,limit |
| saveAdmin | Super Admin | admin_id optional,username,display_name,role,status,password optional for update |

### Data consistency

All modifications go through Apps Script router and script lock. Data cache only lasts an execution; writes invalidate the relevant internal cache. Snapshot uniqueness is event_id + normalized student_id and duplicate attendance check is event_id + normalized student_id. API does not create Sheets rows for missing students in production automatically. No credentials are shipped in frontend.

### Operational decision and limitations

Kept Google Sheets, which is appropriate for modest activity volumes but still subject to service limits. Manual open is persistent until explicit change; closing always persists. Roles choose simple least-privilege policy: website settings and account management SUPER_ADMIN-only. Public attendance uses count default; show names only with explicit configuration. Legacy reconstruction is approximate. QR uses the current site URL, not a deep-linked event. Uploaded image deletion is reference removal rather than destroying historical files. No real deployment occurred during delivery.
