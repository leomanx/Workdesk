# Workdesk 0.28

จัดงานส่วนตัวและติดตามหลายโครงการในที่เดียว ตั้งแต่ Inbox, Tasks, Gantt และ Calendar ไปจนถึง Weekly Review

![Workdesk Command Center](docs/screenshots/overview.png)

## ภาพรวมหน้าจอหลัก

| Tasks (Kanban & Labels) | All Projects (Cross-project Board) |
| :---: | :---: |
| ![Tasks Kanban](docs/screenshots/single3.png) | ![All Projects Board](docs/screenshots/board3.png) |

| Project & Time (Gantt) | Analytics (Workload & Slippage) |
| :---: | :---: |
| ![Gantt Chart](docs/screenshots/gantt3.png) | ![Analytics](docs/screenshots/analytics.png) |

| Appearance & Settings |
| :---: |
| ![Settings](docs/screenshots/appearance.png) |

## เริ่มใช้งาน

ดาวน์โหลดจาก GitHub Releases เลือกเพียงแบบเดียว

- **Workdesk-0.28-Setup.msi** สำหรับ Windows ติดตั้งแล้วเปิด Workdesk จาก Start Menu หรือเลือก Workdesk Demo เพื่อทดลอง 3 โครงการ ตัวติดตั้งยังไม่ได้ลงลายเซ็นดิจิทัล
- **Workdesk-0.28-Pilot.zip** สำหรับใช้งานแบบพกพา แตกไฟล์ทั้งโฟลเดอร์แล้วเปิด index.html ใน Chrome หรือ Edge หากต้องการลองก่อนให้เปิด three-projects.html

**ก่อนอัปเกรด** ไปที่ Files & Drive → Download backup ในแต่ละโครงการ แล้วปิดแท็บ Workdesk รุ่นเดิม ตัวติดตั้งรองรับการอัปเกรดจาก MSI 0.27 ข้อมูลของเบราว์เซอร์ไม่ได้รวมอยู่ในตัวติดตั้ง หากเปลี่ยนตำแหน่งไฟล์ โปรไฟล์ หรือสลับจาก ZIP เป็น MSI อาจต้องกู้จากสำเนาที่เก็บไว้

ข้อมูลสำรองรวมไฟล์แนบและไม่มีการเข้ารหัส เก็บไว้นอกโฟลเดอร์ซอร์ส การซิงก์ขึ้นคลาวด์อาศัยแอป OneDrive หรือ Google Drive บนเครื่อง ดู [คู่มือ Files & Drive](docs/DRIVE-GUIDE.md)

## เปิดจากซอร์ส

เปิด [index.html](index.html) ที่รากโครงการ หรือเลือก [เดโม 3 โครงการ](examples/three-projects.html) · [ภาพรวม](examples/overview-demo.html) · [ประชุม](examples/meeting-demo.html) เดโมใช้ข้อมูลชั่วคราว

หากต้องการใช้ตัวเชื่อมโฟลเดอร์ในเครื่อง เรียก python -X utf8 server.py 8765 จากรากโครงการแล้วเปิด http://127.0.0.1:8765/ โฟลเดอร์เริ่มต้นคือ Workdesk_Backups ในโฟลเดอร์ผู้ใช้ ค่าเฉพาะเครื่องอยู่ใน container-config.json ตัวเชื่อมนี้ใช้กับซอร์สเท่านั้น

| โฟลเดอร์ | เนื้อหา |
| --- | --- |
| app/ | JavaScript, CSS และโลโก้ |
| examples/ | หน้าเปิดเดโมและข้อมูลจำลองรายสัปดาห์ใน week/ |
| docs/ | คู่มือ บันทึกการพัฒนา และภาพตัวอย่าง |
| vendor/ | ExcelJS และใบอนุญาต |
| tools/ | สคริปต์สร้างไฟล์แจก |
| tests/ | ทดสอบแอป การจัดเก็บ และตัวติดตั้ง |
| releases/ | ผลลัพธ์แยกรุ่น เก็บนอก Git |
| local/ | ไฟล์ใช้เฉพาะเครื่อง เก็บนอก Git |

## สร้างรุ่นบน Windows

ใช้ Python 3.11 ขึ้นไป, Chrome, makecab และ Windows Installer เรียกจากรากโครงการใน PowerShell

    python -m pip install -r requirements-build.txt
    python -X utf8 tests/verify-pilot.py pilot reload related heavy heavyReload board3
    python -X utf8 tests/verify-drive.py
    python -X utf8 tests/verify-drive.py --files
    python -X utf8 tools/package-pilot.py
    python tools/build-msi.py
    python tests/verify-msi.py
    python tests/verify-install.py
    python tools/release.py

ก่อนติดตั้งสามารถตรวจสอบความถูกต้องของไฟล์ดาวน์โหลดได้ด้วย `Get-FileHash` ใน PowerShell เทียบกับ `SHA256SUMS.txt` ในหน้า Releases

## แนวทางนำไปใช้และต่อยอด

Workdesk `0.28` ออกแบบเป็น **Local-first workspace** สำหรับคนคุมงานออกแบบ/สถาปัตย์/BIM ใช้จัดระบบส่วนตัวและติดตามงานหลายโครงการก่อนต่อยอดตามหน้างานจริง แนะนำให้เริ่มใช้งานจริง 2–3 สัปดาห์ แล้วเลือกต่อยอดเฉพาะจุดที่เกิดการกรอกซ้ำบ่อยที่สุด:

- **เชื่อมกับ Microsoft Teams / Planner:**
  - *Basic Plan:* ส่งออก/นำเข้า CSV–Excel, ใช้ Power Automate ผ่าน OneDrive/SharePoint (แนะนำที่สุด ไม่ต้องตั้ง Server), หรือต่อ Microsoft Graph API (`/planner/tasks`)
  - *Premium Plan (Project for the web):* เชื่อมผ่าน Dataverse API หรือ Power Automate (Dataverse connector)
- **ใช้งานร่วมกันหลายคนในทีม:** แยกชั้นเก็บข้อมูลออกจากหน้าจอ เปลี่ยนการอ้างอิงการ์ดเป็น ID ถาวร แล้วเพิ่ม API + ฐานข้อมูลกลาง (เช่น SQLite/PostgreSQL) พร้อมสิทธิ์อ่าน/แก้ไข
- **สถิติเวลาทำงาน (Time Tracking):** ต่อยอดจาก `Time log` (`Hours / Days`) และ `Daily capacity` เพื่อเก็บค่า Estimate เทียบกับ Actual และค่าเฉลี่ยจริงของแต่ละประเภทงาน

For study and personal use. Contact teerapatch@outlook.com
