# รายงานตรวจสอบ UX/UI เชิงลึกและสเปกส่งมอบงานระดับ Enterprise — UniGrade (Definitive Edition)

**วันที่ตรวจสอบ:** 2026-12-30 (ตรวจซ้ำหลัง Commit `32f56f4`)  
**มาตรฐานอ้างอิง:**
1. **System Design & Product Principles:** `DESIGN.md` (Coastal Academic Workspace), `PRODUCT.md`, และชุดทดสอบอัตโนมัติ 106 รายการ (`tests/*.mjs`, `tests/*.cjs`)
2. **Usability & Cognitive Engineering:** Steve Krug — *Don't Make Me Think* (Zero Extraneous Cognitive Load, Self-Evident Affordances, Gestalt Proximity) & Jakob Nielsen's 10 Usability Heuristics
3. **Enterprise Cross-Device Geometry Audit:** วัดค่า Bounding Box (`getBoundingClientRect`), Computed Styles, ความสมมาตรซ้าย-ขวา/บน-ล่าง, ขนาดปุ่ม/Touch Targets และถ่ายภาพหน้าจอจริง **98 หน้าจอ** ด้วย Playwright + Chromium (Microsoft Edge Headless) ครอบคลุม **8 ขนาดหน้าจอ** และ **ทุกสถานะ (Light / Dark / Hide-Grades / Empty States / All Modals)**:
   - **Mobile:** `320×568` (Compact SE), `390×844` (Standard Modern Phone)
   - **Tablet:** `768×1024` (iPad Mini Portrait — `<=900px` shell), `820×1180` (iPad Air Portrait — `<=900px` shell), `1024×768` (iPad Landscape — `>=901px` shell)
   - **PC / Desktop:** `1280×800` (13" Laptop — `901–1180px` intermediate grid), `1366×860` (Standard Laptop), `1920×1080` (Full HD Desktop Monitor)

> [!IMPORTANT]
> **เอกสารฉบับนี้เป็น Master Handoff Specification สำหรับส่งต่องานแก้ไขรอบสุดท้าย (Zero-Guesswork Spec)**  
> ทุกประเด็นระบุ **ไฟล์ + บรรทัดจริง + สาเหตุระดับ DOM/CSS Cascade + ค่าพิกเซลที่วัดได้จริง + โค้ด/แนวทางแก้ที่สอดคล้องกับ `DESIGN.md` 100%** โดยไม่กระทบสูตรคำนวณ GPA/GPAX, โครงสร้างข้อมูล, หรือชุดทดสอบ Regression เดิม

---

## สารบัญ

1. [บทสรุปผู้บริหารและคะแนนประเมินคุณภาพ (Executive Scorecard)](#1-บทสรุปผู้บริหารและคะแนนประเมินคุณภาพ-executive-scorecard)
2. [ผลตรวจสอบงานแก้รอบก่อน (Post-Commit `32f56f4` Verification)](#2-ผลตรวจสอบงานแก้รอบก่อน-post-commit-32f56f4-verification)
3. [หมวดที่ 1: บัคการทำงาน, Regressions และ Dead CSS Selectors (P0–P1)](#3-หมวดที่-1-บัคการทำงาน-regressions-และ-dead-css-selectors-p0p1)
4. [หมวดที่ 2: ความไม่สมมาตรของการจัดหน้าต่างและเลย์เอาต์ แยกตามอุปกรณ์ (PC / Tablet / Mobile)](#4-หมวดที่-2-ความไม่สมมาตรของการจัดหน้าต่างและเลย์เอาต์-แยกตามอุปกรณ์-pc--tablet--mobile)
5. [หมวดที่ 3: จุดบกพร่องตามหลัก *Don't Make Me Think* และความไม่สม่ำเสมอของ UI System](#5-หมวดที่-3-จุดบกพร่องตามหลัก-dont-make-me-think-และความไม่สม่ำเสมอของ-ui-system)
6. [หมวดที่ 4: กฎเหล็กตามเอกสาร System Design และชุดทดสอบอัตโนมัติ (Make-No-Mistake Guardrails)](#6-หมวดที่-4-กฎเหล็กตามเอกสาร-system-design-และชุดทดสอบอัตโนมัติ-make-no-mistake-guardrails)
7. [หมวดที่ 5: ลำดับการส่งมอบงานและรายการตรวจรับ (Implementation Work Packages & DoD)](#7-หมวดที่-5-ลำดับการส่งมอบงานและรายการตรวจรับ-implementation-work-packages--dod)

---

## 1. บทสรุปผู้บริหารและคะแนนประเมินคุณภาพ (Executive Scorecard)

### 1.1 คะแนนคุณภาพทางเทคนิค (Technical Audit Health: **14 / 20 — Good, Needs Final Enterprise Polish**)

| มิติการประเมิน | คะแนน | สถานะปัจจุบันและประเด็นสำคัญที่พบ |
|---|---:|---|
| **1. Accessibility (WCAG AA)** | **3 / 4** | โครงสร้าง ARIA, Focus Trap และ Reduced Motion แข็งแรงมาก แต่ยังมี Initial Focus ตกผิดปุ่ม (`← กลับ` / `✕`), Touch Target `< 44px` 15 จุด และ `:focus-visible` ขีดเส้นใต้หัวข้อ `<h2>` ในหน้าตั้งค่า |
| **2. Performance & Motion** | **4 / 4** | โหลดไวมาก ไม่ใช้ Framework หนัก, แยก Lazy-load (`Sortable`, `html2pdf`, `LZString`), `motion.css` และ `press-feedback.js` ทำงานแบบ non-blocking |
| **3. Theming & Design Tokens** | **3 / 4** | โทเคนหลักใน `design-system.css` ดีเยี่ยม แต่ **Dark Mode ขาดโทเคน `--purple` และ `--purple-light`**, Chart.js Tooltip ยังใช้ฟอนต์ `Noto Sans Thai` เดี่ยว ๆ และสี Hardcoded ใน `app.js` |
| **4. Responsive & Cross-Device Symmetry** | **2 / 4** | ไม่มี Horizontal Overflow (`scrollWidth <= clientWidth` ทุกจอ) แต่พบ **ความไม่สมมาตรรุนแรงบน PC `1920px` (เยื้อง 480px), Tablet `768–820px` (Top Bar กว้าง 680px ลอยเหนือการ์ด 792px + Bottom-sheet ยืดเต็มจอ), และ Mobile Sticky Bar บัง Checkbox** |
| **5. Implementation Integrity** | **2 / 4** | พบ **Dead CSS Selectors 6 จุด** ที่เขียน `#main-app` นำหน้า Modal ที่อยู่นอก `#main-app` หรือใช้ชื่อ Class/ID ผิด และพบ `!important` สะสม 900+ จุดใน `burapha.css` |

### 1.2 คะแนน Usability & *Don't Make Me Think* (Nielsen Heuristics: **31 / 40**)

| # | Heuristic | คะแนน | ข้อสังเกตสำคัญ |
|---|---|---:|---|
| 1 | Visibility of System Status | 3.5 / 4 | สถานะซิงก์, น้ำหนักคะแนน, และโควตาชัดเจน แต่โหมดซ่อนเกรดแสดงป้ายซ้ำ 2 ชั้นติดกัน |
| 2 | Match System & Real World | 3.0 / 4 | ภาษาไทยเข้าใจง่าย แต่ Command Palette เรียกหน้าภาพรวมว่า `"สมุดเกรด"` และตัดคำภาษาไทยผิดตำแหน่ง |
| 3 | User Control & Freedom | 3.5 / 4 | ระบบ Draft Protection, Undo และ Recovery ดีเยี่ยม แต่ปุ่ม `[ ← กลับ ]` ใน Bottom Sheet เกรดรวบยอดไปอยู่มุมขวาบนผิดธรรมชาติ |
| 4 | Consistency & Standards | 2.0 / 4 | รูปแบบปุ่มปิด Modal มี 4 แบบปนกัน, ไอคอนผสมระหว่าง SVG กับตัวอักษร Unicode 14 จุด, ช่องกรอกในแถวเดียวกันมีสีพื้น/เส้นขอบต่างกัน |
| 5 | Error Prevention | 4.0 / 4 | ป้องกันข้อมูลสูญหาย, Transaction Rollback และ Validation แข็งแกร่งระดับ Enterprise |
| 6 | Recognition Rather Than Recall | 3.0 / 4 | หน้าแชร์ผลในโหมดผู้เยี่ยมชมปล่อยให้ปุ่ม Disabled แล้วบอกให้ผู้ใช้ไปหาเมนูตั้งค่าบัญชีเอง |
| 7 | Flexibility & Efficiency | 3.5 / 4 | มี `Ctrl+K`, Inline Score Input, Save & Add Next และ Bluda Smart Input (ต้องแก้บัค `showFinder` และ Initial Focus) |
| 8 | Aesthetic & Minimalist Design | 2.5 / 4 | ช่องว่างขวาโล่งในหน้าเป้าหมาย GPA (`single-plan` / ช่อง `/ 4.00`), ปุ่มยืดกว้าง 520–820px บน Desktop/Tablet, และ Header บลูด้าบนมือถือซ้อน 3 แถว |
| 9 | Error Recovery | 3.5 / 4 | มี `workspace-render-error` retry, `draft-recovery` และ `sync-choice-modal` ที่ปลอดภัย |
| 10 | Help & Documentation | 2.5 / 4 | มีคู่มือและฐานความรู้ในบลูด้าครบถ้วน |

### 1.3 สรุปจำนวนปัญหาที่ตรวจพบทั้งหมดในรอบนี้

| ระดับความสำคัญ (Severity) | จำนวน | ความหมายและการดำเนินการ |
|---|---:|---|
| **P0 — Critical / Regression** | **2** | บัคที่ทำให้ข้อความ/ฟังก์ชันหลักเพี้ยนหรือถูกบังจนใช้งานผิดพลาด ต้องแก้เป็นอันดับแรก |
| **P1 — Major UI/UX & Symmetry** | **11** | Dead CSS Selectors, การจัดหน้าต่างไม่สมมาตรอย่างเห็นได้ชัดบน PC/Tablet/Mobile, และจุดขัดหลัก *Don't Make Me Think* |
| **P2 — Medium Consistency & Polish** | **10** | ความไม่สม่ำเสมอของคอมโพเนนต์, ขนาด Touch Target ต่ำกว่า `44px`, โทเคนสี Dark Mode และไอคอน Unicode |
| **P3 — Minor / Architectural Hygiene** | **4** | การจัดระเบียบข้อความ, ฟอนต์ตัวเลขเฉพาะจุด และความเข้ากันได้ของชุดทดสอบบน Windows |

---

## 2. ผลตรวจสอบงานแก้รอบก่อน (Post-Commit `32f56f4` Verification)

จากการรันเบราว์เซอร์ตรวจผลจริงหลัง Commit `32f56f4` พบว่าหลายรายการแก้ไขสำเร็จดีแล้ว แต่มี **6 รายการที่โค้ด CSS ไม่ทำงานจริง (Dead Selectors)** และ **2 รายการที่เกิด Regression ใหม่** ดังนี้:

| รายการเดิม | สถานะจริงบนหน้าจอ | หลักฐานจากการตรวจวัดจริง |
|---|---|---|
| B2 (Bluda scroll), B3 (`ลบวิชา`), B4 (ฟอนต์แกนกราฟ), B5 (`Escape` ใน Finder), B8 (`ปี X เทอม Y`), B9 (ตั้งค่าคะแนนก่อนบันทึก), B11 (คำสั่งบลูด้า `is-neutral`), U1 (`:hover` 4 จุด) | **ผ่าน (Verified Fixed)** | ทดสอบการทำงานและ Computed Styles แล้วทำงานถูกต้อง (หมายเหตุ: B4 ยังเหลือฟอนต์ใน `chartTooltip` ดูข้อ P1-4) |
| **U11 (`showFinder` แยกบรรทัดคำสั่ง)** | **เกิด Regression (P0-1)** | ใช้ `name.split(' ')` ตัดช่องว่างภาษาไทย/อังกฤษ ทำให้ `"วางแผนเป้าหมาย GPA"` กลายเป็นหัวข้อ `"วางแผนเป้าหมาย"` + ซับไตเติล `"GPA"`, `"เชื่อมต่อ BUU REG"` กลายเป็น `"เชื่อมต่อ"` + `"BUU REG"` และชื่อวิชาภาษาอังกฤษที่ไม่มีรหัสวิชาถูกหั่นคำแรกแยกบรรทัด! |
| **U10 (ย้ายโปรไฟล์ Top Bar ไปขวาสุด)** | **เกิด Regression (P1-2)** | กำหนด `order: 1..4` ให้ลูก 4 ตัว แต่ลืม `#mobile-theme-toggle` (`order: 0`) ทำให้ **ไอคอนพระจันทร์ `🌙` กระโดดไปอยู่ซ้ายสุดของ Top Bar หน้าช่องค้นหา** บนทุกหน้าจอ Desktop (`1024px–1920px`) |
| **U5 (`#buu-connect` ไอคอนชิดซ้าย), U8 (`.subject-utility-actions` ปุ่มยืดเต็มจอ), U12 (`#subj-note` เตี้ย), U13 (`.surface-callout` ใน Modal), U17 (`#share-create` ยืด 820px), B6 (`.pin-dots .optional`), B10 (`#subject-edit-modal` ถังขยะสีฟ้า)** | **ไม่ทำงานจริง — Dead Selectors (P1-1)** | เขียน `#main-app` นำหน้า Modal ที่อยู่ใน `<body>` นอก `#main-app` หรือเขียนชื่อ Class/ID ผิด (`.subject-footer-actions` แทนที่จะเป็น `.subject-utility-actions`, `#btn-share-create` แทนที่จะเป็น `#share-create`) |

---

## 3. หมวดที่ 1: บัคการทำงาน, Regressions และ Dead CSS Selectors (P0–P1)

### [P0-1] Command Palette (`Ctrl+K` / `#finder`): ตรรกะ `.split(' ')` หั่นคำสั่งภาษาไทยและชื่อวิชาภาษาอังกฤษพังเสียหาย + ใช้คำศัพท์เก่า `"สมุดเกรด"`
- **ตำแหน่ง:** `app.js:5851-5890` (`window.showFinder`), `burapha.css:1016-1025`, `interaction.css:742-745`
- **อาการที่ตรวจพบบนหน้าจอจริง (`pc-1366-finder.png`, `mobile-390-finder.png`):**
  1. โค้ด `const [main, ...rest] = name.split(' ')` ตัดสตริงด้วยช่องว่างแรก ทำให้ข้อความแสดงผลเพี้ยนเกือบทุกรายการ:
     - `"วางแผนเป้าหมาย GPA"` → หัวข้อ: **`วางแผนเป้าหมาย`** / บรรทัดรอง: `GPA`
     - `"ส่งออก PDF รายงานผลการเรียน"` → หัวข้อ: **`ส่งออก`** / บรรทัดรอง: `PDF รายงานผลการเรียน`
     - `"นำเข้า CSV รายวิชา"` → หัวข้อ: **`นำเข้า`** / บรรทัดรอง: `CSV รายวิชา`
     - `"นำเข้า ส่งออก และกู้คืนข้อมูล"` → หัวข้อ: **`นำเข้า`** / บรรทัดรอง: `ส่งออก และกู้คืนข้อมูล`
     - `"เชื่อมต่อ BUU REG"` → หัวข้อ: **`เชื่อมต่อ`** / บรรทัดรอง: `BUU REG`
     - รายวิชาที่ไม่ได้กรอกรหัสวิชา เช่น `"Data Structures and Algorithms"` (ไม่มี `' · '`) → หัวข้อ: **`Data`** / บรรทัดรอง: `Structures and Algorithms`!
  2. รายการที่ 2 ยังใช้คำว่า **`"สมุดเกรด"`** (`()=>switchView('dashboard')`) ซึ่งไม่ตรงกับชื่อเมนู **`"ภาพรวม"`** / **`"ภาพรวมการเรียน"`** ที่ใช้ในทุกจุดของแอป (ขัดหลัก *Don't Make Me Think* — Consistency of Terminology)
  3. บน Mobile/Tablet (`390px`, `820px`) ปุ่มรายการใน `#found` และช่อง `input` / ปุ่ม `ปิด` วัดความสูงจริงได้ **`43px`** (ต่ำกว่าเกณฑ์ `44px` ของ `DESIGN.md`)
- **สเปกการแก้ไข (Exact Fix):**
  1. ใน `app.js:5851-5888` เปลี่ยนโครงสร้าง `options` เป็น `[title, subtitle, keywords, action]` อย่างชัดเจน ห้ามใช้ `.split(' ')` เด็ดขาด:
     ```js
     const options = [
       ['บลูด้า', 'เพิ่มรายวิชาและกรอกคะแนนด้วยข้อความ', 'assistant ai smart input แชต', () => window.openAssistant()],
       ['ภาพรวมการเรียน', 'ดู GPA ตารางรายวิชา และกำหนดการ', 'dashboard สมุดเกรด หน้าหลัก', () => switchView('dashboard')],
       ['จัดการรายวิชา', 'เพิ่ม แก้ไข ค้นหา และจัดลำดับวิชา', 'subjects courses', () => switchView('subjects')],
       ['วางแผนเป้าหมาย GPA', 'จำลองเกรดรายวิชาเพื่อถึงเป้าหมาย GPA / GPAX', 'targets planner', () => switchView('targets')],
       ['ปฏิทินการเรียน', 'งาน วันสอบ และกำหนดการ BUU REG', 'calendar schedule', () => switchView('calendar')],
       ['วิเคราะห์ผลการเรียน', 'กราฟแนวโน้ม GPA และสัดส่วนเกรด', 'analytics stats', () => switchView('analytics')],
       ['ตั้งค่า', 'บัญชี ธีม ความเป็นส่วนตัว และข้อมูล', 'settings preferences', () => switchView('settings')],
       ['จัดการเทอมการศึกษา', 'สลับเทอม เพิ่ม หรือเปลี่ยนชื่อเทอม', 'terms semester', () => openModal('settings-term-page')],
       ['ส่งออกรายงาน PDF', 'ดูตัวอย่าง A4 และดาวน์โหลดหรือพิมพ์', 'export pdf print', () => document.getElementById('btn-export-pdf').click()],
       ['แชร์ผลการเรียน', 'สร้างลิงก์ดูผลการเรียนแบบจำกัดเวลา', 'share link', () => document.getElementById('btn-share').click()],
       ['นำเข้าวิชาจาก CSV', 'นำเข้ารายวิชาและเกรดจากไฟล์ตาราง', 'import csv', () => openModal('csv-modal')],
       ['สำรองข้อมูลการเรียน', 'ดาวน์โหลดไฟล์สำรอง .json เก็บไว้ในเครื่อง', 'backup export json', () => document.getElementById('btn-backup').click()],
       ['นำเข้า ส่งออก และกู้คืนข้อมูล', 'จัดการไฟล์ข้อมูลและจุดกู้คืนทั้งหมด', 'data restore recovery', () => openModal('settings-data-page')],
       ['เชื่อมต่อ BUU REG', 'ดึงรายวิชา เกรด และปฏิทินจากระบบทะเบียน', 'reg buu sync', () => openModal('settings-reg-page')],
       ...getSubjects().map(s => [
         s.name,
         [s.regCode, `${s.credits} หน่วยกิต`].filter(Boolean).join(' · '),
         [s.name, s.regCode].filter(Boolean).join(' '),
         () => switchView('subject', s.id)
       ])
     ];
     ```
     *(คงคำว่า `สมุดเกรด` ไว้ใน `keywords` เพื่อรองรับผู้ใช้เก่าหรือการค้นหา แต่แสดง `title` เป็น `ภาพรวมการเรียน`)*
  2. ใน `interaction.css` กำหนด `#finder :is(input, form button, #found button) { min-height: 44px; }` เพื่อให้ผ่านเกณฑ์ Touch Target `44px` ทุกอุปกรณ์

---

### [P0-2] Mobile Score Editor (`#subject-score-editor` ที่จอ `<= 900px`): Sticky Footer ทับตัวเลือก Checkbox `"ใช้คะแนนเต็มและน้ำหนักเดิมเมื่อเพิ่มต่อ"` จนขาดครึ่งบรรทัด และปุ่ม `"บันทึกแล้วเพิ่มต่อ"` ข้อความชิดซ้ายผิดสมมาตร
- **ตำแหน่ง:** `interaction.css:197-199`, `interaction.css:209`, `interaction.css:300`, `index.html:1158-1164`
- **อาการที่ตรวจพบบนหน้าจอจริง (`mobile-390-modal-score-editor.png`):**
  1. `.score-editor-actions` ถูกตั้ง `position: sticky; bottom: 0; padding: 8px 0; background: var(--paper); z-index: 1;` เมื่อเนื้อหาฟอร์มยาวพอดีความสูงหน้าจอ (`390×844`) แถบปุ่ม Sticky ด้านล่างเลื่อนขึ้นมา **ทับ `.score-repeat-option` (`☐ ใช้คะแนนเต็มและน้ำหนักเดิมเมื่อเพิ่มต่อ`) จนเห็นเฉพาะขอบบนของ Checkbox และปลายสระด้านบนเพียง ~5px** ทำให้ผู้ใช้ไม่เห็นตัวเลือกและกดไม่ได้
  2. ปุ่ม `#score-save-next` (`บันทึกแล้วเพิ่มต่อ`) ใช้คลาส `.text-link` (ซึ่งใน `legacy-base.css` / `burapha.css` จัดข้อความชิดซ้าย) เมื่อถูกขยายความกว้างเต็มกรอบด้วย `justify-self: stretch; border: 1px solid var(--border-strong);` ทำให้ **ข้อความ `"บันทึกแล้วเพิ่มต่อ"` ไปกองชิดขอบซ้ายของปุ่มกว้าง `342px`** ในขณะที่ปุ่ม `[ยกเลิก]` และ `[บันทึกคะแนน]` ด้านบนจัดกึ่งกลาง (`justify-content: center`)
- **สเปกการแก้ไข (Exact Fix):**
  1. ใน `interaction.css` จัด `#score-save-next` ให้จัดกึ่งกลางสมมาตรเหมือนปุ่มมาตรฐาน:
     ```css
     html body #score-editor-form .score-save-next {
       display: inline-flex; align-items: center; justify-content: center; text-align: center;
       width: 100%; min-height: 44px;
     }
     ```
  2. แก้ปัญหา Sticky Footer บังเนื้อหาใน `#subject-score-editor` บนจอ `<= 900px`:
     - เพิ่ม `border-top: 1px solid var(--border); padding: 12px 0 max(12px, env(safe-area-inset-bottom));` ให้ `#subject-score-editor .score-editor-actions` เพื่อให้เห็นขอบเขตชัดเจนเมื่อเกิดการ scroll ซ้อน และไม่ลอยทับตัวหนังสือแบบไร้เส้นแบ่ง
     - หรือตั้ง `#subject-score-editor #score-editor-form { align-content: start; }` (เอา `flex: 1 0 auto` ที่ดันแถวให้ก้ำกึ่งออก) พร้อมเพิ่ม `padding-bottom` ก่อนถึง `.score-editor-actions` เพื่อไม่ให้บรรทัดสุดท้ายจมอยู่ใต้ Sticky Footer ในสถานะเริ่มต้น

---

### [P1-1] Dead CSS Selectors รวม 6 จุดใน `interaction.css` (สาเหตุ: `.modal-overlay` ทั้ง 37 หน้าอยู่ใน `<body>` นอก `#main-app` และอ้างอิงชื่อ Class/ID ผิด)
- **ตำแหน่ง:** `interaction.css:656-657`, `interaction.css:715-722`, `interaction.css:746-751`, เทียบกับ DOM จริงใน `index.html:218-420` และ `index.html:858-1295`
- **ตารางพิสูจน์สาเหตุและ Selector ที่ถูกต้อง (ตรวจสอบจาก DOM จริง 100%):**

| จุดที่พังบนหน้าจอจริง | Selector ปัจจุบันใน `interaction.css` (ไม่ทำงาน) | สาเหตุที่ไม่ Match DOM | Selector ที่ถูกต้อง (ต้องแก้เป็น) |
|---|---|---|---|
| **1. ปุ่ม `#buu-connect` ใน Modal เชื่อมต่อ BUU REG** ไอคอนลูกศรรีเฟรชยังติดขอบซ้ายสุดแยกจากข้อความ (`pc-1366-modal-buu.png`, `tablet-820-modal-buu.png`) | `#main-app #buu-connect` (`:715`) | `#buu-modal` อยู่ที่ `index.html:343` (นอก `#main-app`) และ `legacy-features.css` ตั้งความกว้าง/flex เดิมไว้ | `#buu-modal #buu-connect { display:flex!important; align-items:center!important; justify-content:center!important; gap:8px!important; }` |
| **2. ปุ่ม `โน้ตรายวิชา` และ `วางแผนกับบลูด้า`** ท้ายหน้ารายละเอียดวิชายังยืดกว้างปุ่มละ `519px–624px` บน Desktop (`pc-1920-subject-detail.png`) | `#main-app #view-subject .subject-footer-actions .btn` (`:719`) | ใน `index.html:681` ใช้คลาส `.subject-utility-actions` **ไม่มีคลาส `.subject-footer-actions` ในโปรเจกต์** | `@media (min-width:901px) { #main-app #view-subject .subject-utility-actions { display:flex; justify-content:flex-start; gap:10px; } #main-app #view-subject .subject-utility-actions .btn { flex:0 0 auto!important; width:auto!important; min-width:148px; } }` |
| **3. ปุ่ม `สร้างลิงก์` ในหน้าแชร์ผลการเรียน** ตอน Disabled ยังยืดกว้าง `776px–820px` และสีฟ้าจางอ่านยาก (`pc-1366-modal-share.png`) | `#main-app :is(...,#share-modal) .detail-primary` (`:720`) และ `#share-modal #btn-share-create:disabled` (`:749`) | `#share-modal` (`index.html:218`) อยู่นอก `#main-app` (และไม่อยู่ใน `INLINE_SETTINGS_IDS`) + ปุ่มจริงมี `id="share-create"` (`index.html:231`) ไม่ใช่ `#btn-share-create` | `:is(#settings-profile-page,#settings-term-page,#share-modal,#backup-export-modal,#calendar-export-modal,#settings-hide-grades) .detail-primary { max-width:260px; }` และ `#share-modal #share-create:disabled { opacity:1; background:var(--surface-muted)!important; color:var(--ink2)!important; border:1px solid var(--border-strong)!important; cursor:not-allowed; }` |
| **4. ถังขยะ `"ลบรายวิชา"` ใน `#subject-edit-modal`** ยังเป็นพื้นฟ้า + ไอคอนสีน้ำเงิน ทั้งที่ข้อความเป็นสีแดง (`pc-1366-modal-subject-edit.png`) | `#main-app .settings-row.danger .settings-row-icon` (`:656`) | `#subject-edit-modal` (`index.html:394`) อยู่นอก `#main-app` (และ `#settings-gemini-history` มี `.icon-neutral` ทับ) | `:is(#main-app, .modal-overlay) .settings-row.danger .settings-row-icon { background:var(--red-light)!important; color:var(--red)!important; }` |
| **5. จุด PIN หลักที่ 5–6 (`.optional`)** ใน `#settings-pin-setup` แสดงเป็นเส้นทึบเหมือน 4 จุดแรกจนแยกไม่ออก (`pc-1366-modal-pin.png`) | `#main-app .pin-dots span.optional` (`:657`) | `#settings-pin-setup` (`index.html:1104`) อยู่นอก `#main-app` | `.pin-dots span.optional { border-style:dashed!important; opacity:.65; }` |
| **6. กล่อง `.surface-callout` ในทุก Modal** (`#buu-modal`, `#share-modal`, `#backup-export-modal`, `#pwa-install-modal`) ยังมีเส้นซ้ายหนาโค้งผิดรูป (`border-left: 3px solid`) และ `#subj-note` | `#main-app :is(.surface-callout,.score-editor-error)` (`:750`) และ `#main-app #subject-note-editor #subj-note` (`:716`) | Modal ทั้งหมดอยู่นอก `#main-app` จึงโดน `burapha.css:908` (`.surface-callout { border-left: 3px solid var(--gold) !important }`) ชนะ | ตัด `#main-app` ด้านหน้าออกเป็น `:is(#main-app, .modal-overlay) :is(.surface-callout,.score-editor-error)` และ `#subject-note-editor #subj-note { min-height:140px; resize:vertical; }` |

---

### [P1-2] Desktop Top Bar (`>= 901px`): ปุ่มสลับธีม (`🌙`) กระโดดไปอยู่ซ้ายสุดหน้าช่องค้นหา + ระยะขอบซ้าย-ขวาของ Top Bar ไม่ตรงแนวเดียวกับเนื้อหาหลัก
- **ตำแหน่ง:** `interaction.css:734-739`, `burapha.css:424-476`, `index.html:509-546`
- **อาการที่ตรวจพบบนหน้าจอจริง (`pc-1366-dashboard.png`, `pc-1280-dashboard.png`, `pc-1920-settings.png`, `tablet-1024-dashboard.png`):**
  1. ใน `interaction.css:735-738` กำหนด `order` ให้ลูก 4 ตัวใน `.top-bar`:
     - `.tide-find { order: 1 }`
     - `.top-bar-center { order: 2 }`
     - `.top-bar-right { order: 3; margin-inline-start: auto }`
     - `.top-bar-left { order: 4; margin-inline-start: 8px }`
     **แต่ลืมกำหนด `order` ให้ `.mobile-theme-toggle` (`index.html:526`)!** ค่าเริ่มต้น `order: 0` จึงดันปุ่มพระจันทร์ `🌙` ไปอยู่ **ซ้ายสุดของ Top Bar ก่อนช่องค้นหา** พร้อม `margin-left: 14px; padding-left: 12px` ที่ค้างมาจาก `burapha.css:449-457`
  2. **ความไม่สมมาตรของเส้นแนวตั้ง (Vertical Grid Line Misalignment):**
     - บนจอ `1366px` ขอบซ้ายของเนื้อหาใน `#main-wrap` (`ภาพรวมการเรียน` และ `.record-sheet`) เริ่มที่ `x = 282px` แต่ไอคอนตัวแรกใน `.top-bar` เริ่มที่ `x = 294px` (เยื้อง `12px`) และช่องค้นหาเริ่มที่ `x = 342px`!
     - บนจอ `1920px` เนื้อหาใน `#main-wrap > *` ถูกจำกัด `max-width: 1260px; margin-inline: auto;` (`x = 454px .. 1714px`) แต่ `.top-bar` กว้างเต็ม `100%` (`x = 284px .. 1884px`) ทำให้ช่องค้นหาและโปรไฟล์ด้านบนกางออกนอกกรอบเนื้อหาข้างละ `170px`!
- **สเปกการแก้ไขระดับ Enterprise (Exact Fix):**
  1. จัดลำดับองค์ประกอบใน `.top-bar` บน Desktop (`@media (min-width: 901px)`) ตามมาตรฐาน Enterprise Workspace (ซ้าย = ค้นหา & บริบทเทอม | ขวา = สถานะซิงก์, สลับธีม, โปรไฟล์ผู้ใช้):
     - **ฝั่งซ้าย:** `.tide-find` (`order: 1; margin: 0;`) → `.top-bar-center` (`order: 2; margin-inline-start: 10px; padding: 0;`)
     - **ฝั่งขวา:** `.top-bar-right` (`order: 3; margin-inline-start: auto; padding: 0;`) → `.mobile-theme-toggle` (`order: 4; margin-inline-start: 12px; padding: 0; width: 38px; height: 38px; border-radius: var(--control-radius);`) → `.top-bar-left` (`order: 5; margin-inline-start: 8px; padding: 4px 8px; border-radius: var(--control-radius);`)
  2. ให้ `#top-nav` บน Desktop ใช้ `padding-inline: clamp(20px, 2.8vw, 36px)` **ค่าเดียวกับ `#main-wrap` (`burapha.css:475`)** และให้ `.top-bar` มี `max-width: 1260px; margin-inline: auto;` เพื่อให้ **ขอบซ้ายของปุ่มค้นหาตรงดิ่งกับหัวข้อ `#page-title`** และ **ขอบขวาของโปรไฟล์ตรงดิ่งกับขอบขวาของการ์ด `.record-sheet` / ปุ่ม `นำเข้าจาก BUU REG`** ในทุกความละเอียดตั้งแต่ `1024px` ถึง `2560px`!
  3. เพิ่ม `:hover` feedback ให้ `.top-bar-left:hover` และ `.mobile-theme-toggle:hover` (`background: var(--surface-muted)`)

---

### [P1-3] Dark Mode ขาดโทเคน `--purple` / `--purple-light` และ Chart.js Tooltip ยังใช้ฟอนต์ `Noto Sans Thai` เดี่ยว ๆ + สี Hardcoded
- **ตำแหน่ง:** `design-system.css:95` vs `design-system.css:163-166`, `app.js:88`, `app.js:241-256`, `app.js:301`, `app.js:461`
- **อาการและผลกระทบ:**
  1. ใน `design-system.css:95` (`:root[data-theme="light"]`) มีการประกาศ `--purple: #463f6b; --purple-light: #efedf6;` แต่ใน `:root[data-theme="dark"]` (`:163-166`) **ลืมประกาศ `--purple` และ `--purple-light`**! ส่งผลให้ในโหมดมืด ไอคอน `.icon-purple` (เช่น `"เปิดผลการเรียนบนเว็บ BUU"`, `"นำเข้า CSV"`, `"นำเข้าข้อมูลผู้เยี่ยมชม"`) แสดงกล่องสีม่วงขาวสว่างจ้า (`#efedf6`) ท่ามกลางการ์ดสีมืด และแถบ `.weight-excluded` จมกับพื้นหลังมืด
  2. ใน `app.js:253-254` ฟังก์ชัน `chartTooltip` ยังระบุ `titleFont: { family: 'Noto Sans Thai' }, bodyFont: { family: 'Noto Sans Thai' }` ซึ่งเนื่องจาก `@font-face` ของ `Noto Sans Thai` มีเฉพาะ `unicode-range: U+0E00-0E7F` ตัวเลข GPA และตัวอักษรอังกฤษใน Tooltip ของกราฟทุกหน้าจึงยังหลุดเป็นฟอนต์มีหัว (Times/Serif)!
  3. `GRADE_COLORS` (`app.js:88`) และ `toast` (`app.js:301`) ยังมีค่าสี Hardcoded (`#34c759`, `#5ac8fa`, `#ffcc00`, `#ff3b30`, `rgba(52,199,89,0.3)`) แทนที่จะใช้โทเคน `--g-*-fg` และ `--g-a-bd` จาก `design-system.css`
- **สเปกการแก้ไข (Exact Fix):**
  1. เพิ่มใน `design-system.css` ภายใต้ `:root[data-theme="dark"]`:
     ```css
     --purple: #c6b9ff; --purple-light: rgba(198, 185, 255, 0.14);
     ```
  2. ใน `app.js:253-254` เปลี่ยนฟอนต์ใน `chartTooltip` เป็น `'"Plus Jakarta Sans", "Noto Sans Thai", system-ui, sans-serif'` และใช้ `chartCssColor('--paper', ...)`, `chartCssColor('--ink', ...)`, `chartCssColor('--border', ...)`
  3. เปลี่ยน `GRADE_COLORS` และสีขอบ Toast ให้ใช้ Semantic Tokens ตาม `DESIGN.md`

---

### [P1-4] ชุดทดสอบ `tests/css-consolidation.test.mjs` ล้มเหลวบน Windows จาก Line Endings (CRLF vs LF) ใน `legacy-base.css`
- **ตำแหน่ง:** `legacy-base.css` เทียบกับ `archive/template/legacy-css/redesign.css` และ `studio.css`, `tests/css-consolidation.test.mjs:5-10`
- **สาเหตุ (ยืนยันจากผลรัน `npm.cmd test`):** `Buffer(92406)` vs `Buffer(92402)` — มีอักขระ `\r` (`0x0D`, byte `13`) เกินมา 4 ตำแหน่งตรงบรรทัดคั่น `/* ==== Original section: ... ==== */\r\n` ใน `legacy-base.css` ขณะที่ตัวทดสอบเทียบแบบ Byte-for-Byte กับ `\n`
- **สเปกการแก้ไข (Exact Fix):**
  - แปลงบรรทัดคั่นใน `legacy-base.css` กลับเป็น LF (`\n`) ให้ตรงกับ `Buffer.concat` ใน `tests/css-consolidation.test.mjs` แบบ Byte-for-Byte (ห้ามแก้เนื้อหา CSS ข้างในเด็ดขาดตาม `DESIGN.md`) และเพิ่ม `*.css text eol=lf` ใน `.gitattributes` (ถ้ามี) เพื่อป้องกัน Git บน Windows แปลงกลับเป็น CRLF อีก
  - รัน `npm.cmd install` ในโฟลเดอร์ `uniGrade` เพื่อให้แพ็กเกจ `ai` พร้อมสำหรับ `tests/gemini-pages.test.mjs` จน `npm.cmd test` ผ่านครบ **106 / 106 (100%)**

---

## 4. หมวดที่ 2: ความไม่สมมาตรของการจัดหน้าต่างและเลย์เอาต์ แยกตามอุปกรณ์ (PC / Tablet / Mobile)

### 4.1 บน PC / Desktop (`1280×800`, `1366×860`, `1920×1080`)

#### [P1-5] จอ Full HD (`1920×1080`): หน้า "ตั้งค่า" หัวข้อหลักเยื้องกับเนื้อหาด้านล่าง `170px` และตัวการ์ดเบี้ยวซ้าย (Left Gap `36px` vs Right Gap `516px` — ต่างกัน `480px`!)
- **ตำแหน่ง:** `desktop-settings.css:20`, `desktop-settings.css:45`, `desktop-settings.css:78`, เทียบกับ `burapha.css:477` (`#main-wrap > * { max-width: 1260px; margin-left: auto; margin-right: auto; }`)
- **หลักฐานที่วัดได้จริงบน `pc-1920-settings.png`:**
  - หัวข้อ `.page-heading` (`ตั้งค่า`) และฟุตเตอร์ `.app-copyright` ใช้กฎ `#main-wrap > *` จึงจัดกึ่งกลางพื้นที่ทำงาน (`max-width: 1260px` → เริ่มที่ `x = 454px`)
  - แต่ `#view-settings` ถูก `desktop-settings.css:45` บังคับ `#main-app.desktop-settings-mode #view-settings { max-width: 1120px!important; margin-inline: 0!important }` จึงกระโดดไปชิดขอบซ้ายสุดที่ `x = 284px` (**เยื้องไปทางซ้ายของคำว่า `"ตั้งค่า"` ถึง `170px`!**) และปล่อยพื้นที่ว่างด้านขวาโล่งถึง `516px`!
  - เมื่อคลิกเข้าหน้าย่อย เช่น `โปรไฟล์นิสิต` (`#desktop-settings-content`, `desktop-settings.css:78`) ความกว้างหดเหลือ `max-width: 1000px` ชิดซ้ายอีกชั้นหนึ่ง ทำให้ความกว้างไม่เท่ากันถึง 3 ระดับในหน้าเดียว (`1260px` vs `1120px` vs `1000px`)!
- **สเปกการแก้ไข (Exact Fix):**
  - ใน `desktop-settings.css:45` เปลี่ยน `#main-app.desktop-settings-mode #view-settings` เป็น `max-width: 1260px!important; width: 100%!important; margin-inline: auto!important;` เพื่อให้ **แนวขอบซ้ายและขวาของหน้าตั้งค่าตรงกับหัวข้อ `.page-heading` และตรงกับทุกหน้าอื่นในแอป 100%**
  - ปรับ `#desktop-settings-content` ให้มี `max-width: 820px` (สำหรับการ์ดฟอร์มเดี่ยว) แต่อยู่ภายใต้กรอบ `#view-settings` ที่ `margin-inline: auto` เดียวกันกับหัวข้อ

#### [P1-6] หน้า "ตั้งค่า > โปรไฟล์นิสิต" (Desktop Inline): หัวข้อ `<h2>` มีเส้นใต้สีน้ำเงินเหมือนลิงก์ และฟอร์มจัดวางปนกัน 3 แนวไม่สมมาตร
- **ตำแหน่ง:** `desktop-settings.css:79-80`, `index.html:872-880`
- **อาการที่ตรวจพบบนหน้าจอจริง (`pc-1366-settings-profile.png`):**
  1. เมื่อคลิกเปิด `โปรไฟล์นิสิต` โค้ด `desktop-settings.js:29` สั่ง `heading.focus()` แล้วกฎ `#desktop-settings-content .modal-title:focus-visible { text-decoration: underline; text-decoration-color: var(--accent); text-underline-offset: 7px }` ขีดเส้นใต้สีน้ำเงินหนาใต้หัวข้อ **`โปรไฟล์นิสิต`** ทำให้ดูเหมือนลิงก์ที่คลิกได้และตัดทับหางสระ/พยัญชนะ
  2. องค์ประกอบภายในฟอร์มวางไม่เป็นระบบแนวสายตาเดียว (Broken Axis): หัวข้อชิดซ้าย → รูปโปรไฟล์และปุ่ม `[เปลี่ยนรูปโปรไฟล์]` ลอยอยู่กึ่งกลางการ์ดกว้าง `1000px` → ช่องกรอก `ชื่อที่แสดง` ยืดกว้าง `936px` → ปุ่ม `[บันทึกโปรไฟล์]` ชิดซ้าย
- **สเปกการแก้ไข (Exact Fix):**
  1. ลบ `text-decoration: underline` ออกจาก `#desktop-settings-content .modal-title:focus-visible` (ใช้ `outline: none` สำหรับ `h2[tabindex="-1"]` เหมือน `#page-title:focus-visible` ใน `burapha.css:16`)
  2. บน Desktop (`@media (min-width: 901px)`), จัด `.profile-image-editor` เป็นแนวนอนชิดซ้าย (`display: flex; flex-direction: row; align-items: center; justify-content: flex-start; gap: 20px;`) และจำกัดความกว้าง `.detail-form` ใน `#settings-profile-page` ไว้ที่ `max-width: 480px` เพื่อให้รูปโปรไฟล์ ช่องกรอกชื่อ และปุ่มบันทึกเรียงอยู่บนแกนซ้ายเดียวกันอย่างสง่างามระดับ Enterprise Settings (แบบ Linear / GitHub / Stripe)

#### [P1-7] หน้าย่อยการตั้งค่า 9 หน้ายังเด้งเป็น Fullscreen `100vw×100vh` ทับ Sidebar บน Desktop (และหน้า `ตั้ง PIN` หัวข้อเยื้องกับแป้นตัวเลข `245px`!)
- **ตำแหน่ง:** `desktop-settings.js:2` (`INLINE_SETTINGS_IDS`), `interaction.css:395-413`, `index.html:218, 326, 885, 1084, 1104, 1117, 1235, 1244, 1253`
- **อาการที่ตรวจพบบนหน้าจอจริง (`pc-1366-modal-pin.png`, `pc-1366-modal-share.png`):**
  1. `INLINE_SETTINGS_IDS` มีเพียง 10 หน้า แต่หน้าย่อยที่มีคลาส `.settings-fullscreen` อีก 9 หน้า ได้แก่ `settings-pin-setup`, `settings-pin-verify`, `settings-profile-picture`, `settings-gemini-history`, `share-modal`, `backup-export-modal`, `pwa-install-ios`, `pwa-install-other`, `pwa-install-preview` (และ `info-modal`) **ไม่ได้อยู่ใน `INLINE_SETTINGS_IDS`**
  2. เมื่อผู้ใช้คลิกเมนู `"ล็อกด้วย PIN"` จาก Sidebar การตั้งค่าบน Desktop หน้าจอทั้งหมดถูกฉากขาว `.settings-fullscreen` ทับมิด Sidebar หายไปทันที!
  3. ใน `pc-1366-modal-pin.png` หัวข้อ `ตั้ง PIN` ชิดซ้ายอยู่ในกรอบ `820px` (`x = 273px`) แต่กล่องแป้นกด `.pin-panel` (`max-width: 330px; margin: 0 auto;`) ลอยอยู่กึ่งกลางจอ (`x = 518px`) ทำให้ **หัวข้อกับตัวกล่องแป้นกดเยื้องกัน `245px`!**
- **สเปกการแก้ไข (Exact Fix):**
  1. ในหน้า `#settings-pin-setup` และ `#settings-pin-verify`: จัดหัวข้อ `.modal-title`, `.screen-subtitle` และ `.pin-panel` ให้อยู่กึ่งกลางแนวเดียวกัน (`text-align: center; max-width: 360px; margin-inline: auto;`) หรือวางในการ์ดกลางจอขนาดกะทัดรัด (`max-width: 420px`) บนหน้าจอ `>= 768px` (โดยระวังอย่าเอาคลาส `settings-fullscreen` ออกถ้า `tests/final-release.test.mjs:39-43` ตรวจคลาสใน HTML — ให้ Override เฉพาะ CSS `@media (min-width: 768px)` หรือตรวจความเข้ากันได้กับ `tests/final-release.test.mjs:43` ที่ตรวจ string `\.modal-overlay\.settings-fullscreen > \.modal-box` ใน `interaction.css`!)
  2. สำหรับ `#share-modal` และ `#backup-export-modal` บนจอใหญ่: จำกัดความกว้างของเนื้อหาฟอร์มและปุ่มไม่ให้ยืดเต็ม `820px`

#### [P1-8] หน้า "เป้าหมาย GPA" (`#view-targets`): ช่องว่างขวาโล่งในกล่องกรอก GPA (`60%` ว่างเปล่า), คอลัมน์ขวาไม่ชิดขอบบน, และตาราง `single-plan` ทิ้งพื้นที่ขาวว่าง `370px` ทางขวา
- **ตำแหน่ง:** `interaction.css:357`, `interaction.css:544-567`, `interaction.css:679`
- **อาการที่ตรวจพบบนหน้าจอจริง (`pc-1366-targets.png`, `tablet-820-targets.png`, `mobile-390-targets.png`):**
  1. **กล่อง `.goal-value-control`:** `<input id="target-gpa-exact">` ถูกจำกัด `width: 4.3ch` ทำให้ตัวเลข `/ 4.00` ไปลอยค้างอยู่ตรงกลางค่อนซ้าย แล้วปล่อยพื้นที่ด้านขวาของกล่อง input ว่างเปล่าถึง 60% (บน `820px` ว่างเปล่าเกือบ `480px`!)
  2. **กล่องสรุปฝั่งขวา `.goal-overview` (`interaction.css:357`):** ใช้ `align-content: center` ทำให้เมื่อวางคู่กับ `.goal-controls` บน Desktop ข้อความด้านในลอยลงมากลางกล่อง ไม่ตรงเส้นขอบบนกับฝั่งซ้าย
  3. **การ์ด `แผนที่ทำได้สูงสุด` เมื่อมีแผนเดียว (`.single-plan`):** หัวการ์ด `.planner-list-heading` กางเต็มความกว้างการ์ด `1050px` (ปุ่ม `[ล้างล็อก]` ไปอยู่มุมขวาสุด) แต่ตาราง `.planner-matrix-wrap.single-plan` ถูกบีบไว้ที่ `max-width: 680px` ชิดซ้าย ทำให้เกิด **หลุมสีขาวว่างเปล่าขนาด `370×320px` ทางขวาของการ์ดใต้ปุ่ม `[ล้างล็อก]`**!
- **สเปกการแก้ไข (Exact Fix):**
  1. ใน `.goal-value-control`: ตั้ง `justify-content: space-between; align-items: baseline;` และให้ `#target-gpa-exact` มี `flex: 1 1 auto; width: 100%;` เพื่อให้ `/ 4.00` ชิดขอบขวาของช่องกรอกอย่างสมมาตรเหมือน Input Suffix มาตรฐานสากล และจำกัด `max-width` ของ `.target-exact-form` บนจอแท็บเล็ตแนวตั้งไม่ให้ยืดกว้างเกิน `440px`
  2. ใน `.goal-overview`: เปลี่ยน `align-content: center` เป็น `align-content: space-between` (หรือ `start` พร้อม `padding: 18px 20px`) เพื่อให้บรรทัดสถานะด้านบนตรงระนาบเดียวกับฝั่งซ้ายพอดี
  3. เมื่อมีเพียง 1 แผน: แทนที่จะหดเฉพาะตาราง `.planner-matrix-wrap.single-plan` แล้วปล่อยการ์ดแม่กว้าง `1050px` ให้ตั้ง `#view-targets .goal-plans:has(.single-plan) { max-width: 760px; }` (หรือให้ตาราง `width: 100%` เต็มการ์ดที่จำกัดความกว้างพอดี) เพื่อให้ **ปุ่ม `[ล้างล็อก]` ที่มุมขวาบนตรงกับขอบขวาของตารางพอดี 100%**!

#### [P1-9] หน้า "รายละเอียดวิชา" (`#view-subject`): แถบปุ่มเกรดเป้าหมาย `#final-target-btns` ใช้ Grid `8` คอลัมน์ทั้งที่มี `7` ปุ่ม ทำให้แหว่งขวา 1 ช่องเสมอ
- **ตำแหน่ง:** `burapha.css:1715` (`#main-app #final-target-btns { grid-template-columns:repeat(8,minmax(0,1fr)); gap:6px; }`), `app.js:2957` (`GRADES.filter(grade=>grade!=='F')`)
- **อาการที่ตรวจพบบนหน้าจอจริง (`pc-1920-subject-detail.png`, `tablet-820-subject-detail.png`, `pc-1366-subject-detail.png`):**
  - เนื่องจากเกรด `F` ถูกตัดออกจากปุ่มตั้งเป้าหมาย (เหลือ 7 ปุ่ม: `A, B+, B, C+, C, D+, D`) แต่ CSS ยังเป็น `repeat(8, minmax(0, 1fr))` จึง **เหลือช่องว่างเปล่าคอลัมน์ที่ 8 ทางขวาสุด (กว้าง 12.5%) ตลอดเวลา** บนจอ `820px` และ `1920px` (ส่วนบน `1366px` เมื่อ `@container (max-width: 395px)` ทำงาน ก็ตัดเป็น `repeat(4, 1fr)` ทำให้แถวบนมี 4 ปุ่ม แถวล่างมี 3 ปุ่ม + ช่องโหว่ขวา 1 ช่อง)
- **สเปกการแก้ไข (Exact Fix):**
  - เปลี่ยน `burapha.css:1715` เป็น `grid-template-columns: repeat(7, minmax(0, 1fr));` เพื่อให้ปุ่มทั้ง 7 กระจายเต็มความกว้างการ์ดซ้ายจรดขวาสมมาตร 100%! (และที่ `@container (max-width: 340px)` ค่อยพับเป็น `repeat(4, minmax(0, 1fr))` เฉพาะจอมือถือแคบมาก `320px`)

#### [P1-10] ฟอร์ม "เพิ่มวิชา" (`#directory-course-form` & `#fast-course`): ปุ่มลิงก์ซ้ายล่างเยื้องแนวแกนซ้าย `66px` และช่องกรอกแถวเดียวกันสีพื้น/เส้นขอบไม่เหมือนกัน
- **ตำแหน่ง:** `interaction.css:446-455`, `interaction.css:665-670`, `burapha.css:1203-1208`, `burapha.css:2137`
- **อาการที่ตรวจพบบนหน้าจอจริง (`pc-1366-subjects-add-form.png`, `tablet-820-subjects-add-form.png`):**
  1. ที่ `@media (min-width: 768px)` กฎ `#main-app .course-secondary-actions` เปลี่ยนเป็น `display: flex; gap: 14px;` แต่ **ไม่ได้ล้าง `width: min(100%, 420px)`** ที่ประกาศไว้ในบรรทัด `:448` และปุ่ม `.text-link` ด้านในยังติด `.course-create-actions .text-link { flex: 1; text-align: center }` จาก `burapha.css:2137`! ทำให้ปุ่ม `"บันทึกและเพิ่มต่อ"` ถูกจัดกึ่งกลางในกล่อง `200px` **ลอยเยื้องจากขอบซ้ายของฟอร์มเข้าไป `66px`** ไม่ตรงแนวกับ `"ชื่อรายวิชา"` และ `"เพิ่มหลายวิชาด้วยบลูด้า"` ด้านบน!
  2. ช่อง `"ชื่อรายวิชา"` (`<input class="w-input">`) มีพื้นสีขาว `--paper` และเส้นขอบชัดเจน `1px solid var(--border-strong)` แต่ช่อง `"หน่วยกิต"` และ `"การประเมิน"` ที่วางเรียงติดกันในแถวเดียวกันไม่มีคลาส `.w-input` จึงถูก `burapha.css:1204` ทับเป็นพื้นสีเทา `--surface-muted` ไร้เส้นขอบ (`border: 1px solid transparent`)!
- **สเปกการแก้ไข (Exact Fix):**
  1. ใน `@media (min-width: 768px)` ของ `interaction.css`: เพิ่ม `width: auto; margin: 0;` ให้ `#main-app .course-secondary-actions` และตั้ง `#main-app .course-secondary-actions .text-link { flex: 0 0 auto; padding-inline: 4px; justify-content: flex-start; text-align: start; }` เพื่อให้ชิดแนวแกนซ้ายตรงกับฟิลด์ด้านบนเป๊ะ
  2. ปรับสไตล์ `<input>` และ `<select>` ทั้ง 3 ช่องใน `.course-create-form` ให้ใช้พื้น `--paper` + `border: 1px solid var(--border-strong)` และ `min-height: 44px` เหมือนกันทุกช่อง 100%

#### [P1-11] หน้า "ปฏิทิน" (`#view-calendar`) และ "วิเคราะห์ผล" (`#view-analytics`) บน Desktop: ตำแหน่งปุ่มขัดหลัก Gestalt Proximity และเกิดพื้นที่ว่างไม่สมดุล
- **ตำแหน่ง:** `index.html:789-807`, `index.html:761-775`, `interaction.css:235-256`, `interaction.css:334-340`
- **อาการที่ตรวจพบบนหน้าจอจริง (`pc-1366-calendar.png`, `pc-1366-analytics.png`):**
  1. **หน้าปฏิทิน (`pc-1366-calendar.png`):** ปุ่ม `[ซ่อนปฏิทินเดือน]` ถูกดันไปอยู่ **ขวาสุดของหน้าจอเหนือคอลัมน์ `"กำหนดการ"`** ห่างจากตัวปฏิทินเดือนทางซ้ายกว่า `500px` (ผิดหลัก Gestalt Proximity — ปุ่มควบคุมวัตถุใดต้องอยู่ใกล้วัตถุนั้น) และบนจอ `320px` (`mobile-320-calendar.png`) ปุ่ม `[ซ่อนปฏิทินเดือน]` ตกลงมาแถวที่ 2 ชิดขวาเกิดเป็นแนวทแยงซิกแซกกับปุ่ม `[+ เพิ่มงาน]` ที่ชิดซ้ายด้านบน
  2. **แถว `"วันนี้"` กับ `"ไปวันที่"` (`.calendar-date-tools`):** วัดค่า Vertical Center ของลูกทั้งสองตัวพบว่า **เยื้องกัน `6px` บนทุกขนาดหน้าจอทั้ง 8 ขนาด** (`mobile-320` ถึง `pc-1920`)!
  3. **หน้าวิเคราะห์ผล (`pc-1366-analytics.png`):** ในการ์ด `.analytics-hero` แถวล่าง `.analytics-report-actions` ใช้ `grid-column: 1 / -1` ดันปุ่ม `[ส่งออก PDF]` `[แชร์ผลการเรียน]` ลงมาเปิดแถวใหม่ชิดขวา ทำให้พื้นที่ด้านซ้ายล่างของการ์ดว่างเปล่า 75%
- **สเปกการแก้ไข (Exact Fix):**
  1. จัด `.calendar-date-tools` ให้ `align-items: center` และล้าง `margin` บน `<label class="calendar-jump-label">` / `<button data-reset>` (ใน `burapha.css:1007` มี `#study-month .text-link { margin-top: 12px }` ซึ่งเป็นต้นเหตุที่ดันปุ่ม `"วันนี้"` ลงต่ำกว่า `"ไปวันที่"` `6px`! ต้องแก้เป็น `#study-month .calendar-date-tools .text-link { margin-top: 0; }`)
  2. บนจอมือถือแคบ (`<= 520px`) ให้ `.calendar-toolbar` จัดเรียงปุ่มอย่างสมดุลไม่เกิดขั้นบันไดทแยงมุม และในคอลัมน์ขวา `.calendar-agenda-pane` บน Desktop จัดแถบตัวกรอง `ทั้งหมด / งานและสอบ / ปฏิทิน REG` กับ `สถานะ: [ที่ต้องทำ ▾]` ให้อยู่ในแถว Toolbar เดียวกัน (`display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px;`) เพื่อประหยัดพื้นที่แนวตั้งและทำให้หัวคอลัมน์ขวาดูเป็นระเบียบสมมาตรกับปฏิทินซ้าย
  3. ใน `.analytics-hero` บน Desktop (`@media (min-width: 901px)`): จัดเป็น 3 คอลัมน์ในแถวเดียว (`grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto; align-items: center;`) โดยให้ `.analytics-report-actions` อยู่คอลัมน์ขวาสุด (`grid-column: auto; border-top: 0; padding-top: 0; margin: 0;`) กระชับและสมมาตรเหมือน `.record-sheet` ในหน้าภาพรวม!

---

### 4.2 บน Tablet (`768×1024`, `820×1180` Portrait และ `1024×768` Landscape)

#### [P1-12] Tablet Portrait (`768px` & `820px`): Top Bar ลอยเคว้งกว้างแค่ `680px` เหนือการ์ดเนื้อหากว้าง `792px` + Padding ซ้ายขวาไม่สมมาตร (`15px` vs `5px`) + Modals กลายเป็น Bottom-Sheet ยืดเต็มจอ + ปุ่มยืดกว้าง `350–792px`
- **ตำแหน่ง:** `burapha.css:1389-1410`, `burapha.css:1581`, `interaction.css:64-103`
- **หลักฐานที่ตรวจพบบนหน้าจอจริง (`tablet-820-dashboard.png`, `tablet-820-modal-buu.png`, `tablet-820-calendar.png`, `tablet-820-targets.png`):**
  1. **ความไม่สมมาตรของขอบนอกสุด (Outer Margin Mismatch ข้างละ `56px`):** ที่จอ `820px` (ซึ่งตกอยู่ใน `@media (max-width: 900px)`) `.top-bar` ถูกจำกัด `max-width: 680px` (`burapha.css:1581`) จึงลอยอยู่กลางจอ (`x = 70px .. 750px`) ในขณะที่การ์ด `.record-sheet` และตารางด้านล่างกางเต็ม `width: 792px` (`x = 14px .. 806px`) ทำให้ขอบบนกับเนื้อหาไม่ตรงแนวกันอย่างชัดเจน
  2. **Padding ซ้าย-ขวาของ `.top-bar` ไม่สมมาตรบนทุกจอ `<= 900px`:** `padding: 3px 5px 3px 15px !important` (`paddingLeft=15px` vs `paddingRight=5px`) และที่ `<= 374px` `padding-inline: 9px 2px !important` ทำให้ระยะห่างไอคอนขวาชิดขอบแคปซูลมากกว่าด้านซ้าย
  3. **Modals แสดงเป็น Phone Bottom-Sheet บนจอ iPad `820×1180` (`tablet-820-modal-buu.png`):** กฎ `burapha.css:1391-1404` บังคับ `.modal-overlay:not(.detail-screen)` ทุกหน้าใน `@media (max-width: 900px)` ให้ชิดขอบล่าง `align-items: flex-end; width: 100%; border-radius: 24px 24px 0 0;` ทำให้บน iPad หน้าต่าง `เชื่อมต่อ BUU REG` และ `นำเข้า CSV` กางกว้างเต็ม `820px` ติดขอบล่างจอ!
  4. **ปุ่มยืดกว้างเกินสัดส่วนบน Tablet (`768px–820px`):** วัดด้วย Playwright พบปุ่มยืดกว้างเกิน `350px` ถึง **20+ จุด** เช่น:
     - หน้าวิเคราะห์ผล: ปุ่ม `[เริ่มวิเคราะห์ ↗]` กว้าง **`760px`**, ปุ่ม `[ส่งออก PDF]` / `[แชร์ผลการเรียน]` กว้างปุ่มละ **`378px`**
     - หน้าปฏิทิน: ปุ่ม `[ส่งออกปฏิทิน]` / `[นำเข้าปฏิทิน REG]` กว้างปุ่มละ **`392px`** และตารางปฏิทินเดือนยืดกว้างเต็ม **`792px`**
     - หน้าตั้งค่า > เทอมการศึกษา / โปรไฟล์: ปุ่ม `[บันทึกโปรไฟล์]` กว้าง **`776px`**, ปุ่ม `[เพิ่มเทอมใหม่]` กว้าง **`383px`**
  5. **Floating Bottom Dock ทับเนื้อหาส่วนท้าย (`tablet-820-targets.png`):** ลิงก์ `<summary>วิธีคำนวณและผลของหน่วยกิต</summary>` ด้านล่างสุดของหน้าเป้าหมาย GPA ถูก Bottom Dock ลอยทับ! (สาเหตุ: `burapha.css:1645` มี `html body #main-app #main-wrap { padding-bottom: calc(90px + var(--glass-base)) !important; }` ซึ่งใช้ `!important` + higher specificity ชนะ `interaction.css:725` ที่ไม่ได้ใส่ `!important`!)
- **สเปกการแก้ไขสำหรับ Tablet (`@media (min-width: 640px) and (max-width: 900px)`):**
  1. ให้ `#top-nav .top-bar` บน Tablet (`640px–900px`) มี `max-width: none` (หรือใช้ container padding เดียวกับ `#main-wrap` คือ `padding-inline: 20px`) เพื่อให้ **ขอบซ้ายและขวาของ Top Bar ตรงกับขอบการ์ดเนื้อหาด้านล่าง 100%** และปรับ padding ภายใน `.top-bar` ให้สมมาตร (`padding-inline: 12px` เมื่อมีปุ่มไอคอนซ้าย หรือชดเชยระยะ optical ให้ขอบซ้าย-ขวาสมดุล)
  2. จำกัด Bottom-Sheet เฉพาะหน้าจอมือถือ (`@media (max-width: 639px)`): สำหรับจอ `640px–900px` ให้ `.modal-overlay:not(.detail-screen)` แสดงเป็น **Centered Modal Card (`align-items: center; padding: 24px;`)** โดย `.modal-box` มี `max-width: 480px; border-radius: var(--panel-radius) !important;`
  3. บนจอ `>= 740px` (รวม Tablet Portrait `768px` และ `820px`):
     - ให้ `#view-calendar` ใช้เลย์เอาต์ 2 คอลัมน์ (`minmax(290px, 0.88fr) minmax(0, 1fr)`) แทนที่จะรอถึง `901px` เพื่อไม่ให้ปฏิทินเดือนยืดกว้าง `792px`
     - จำกัดความกว้างปุ่ม `.buu-actions .btn`, `.analytics-report-actions .btn`, `.analytics-coach .btn`, `.subject-utility-actions .btn`, `.detail-primary` ให้ `width: auto; flex: 0 0 auto;` ไม่ยืดเต็มหน้าจอ Tablet
  4. แก้ Bottom Dock ทับเนื้อหาท้ายหน้า: เพิ่ม `html body #main-app #main-wrap { padding-bottom: calc(108px + env(safe-area-inset-bottom, 0px)) !important; }` สำหรับ `@media (max-width: 900px)` เพื่อเว้นระยะพ้นความสูงจริงของ Floating Glass Dock + เงาด้านล่างในทุกหน้า

---

### 4.3 บน Mobile (`320×568` และ `390×844`)

#### [P1-13] หน้า "บลูด้า" บน Mobile (`<= 900px`): Header เรียงซิกแซก 3 ชั้น กินพื้นที่แชตแนวตั้งและดูไม่สมมาตร
- **ตำแหน่ง:** `index.html:690-703`, `assistant.css:156-164`, `assistant.css:218-224`
- **อาการที่ตรวจพบบนหน้าจอจริง (`mobile-390-assistant.png`):**
  - ชั้นที่ 1: Top Bar แสดง `[ ←  บลูด้า                    ⚙️ ]`
  - ชั้นที่ 2: `.assistant-heading` ซ่อนโลโก้ซ้ายแล้วดัน `[ + แชตใหม่ ] [ ••• ]` ไปลอยอยู่ **ขวาสุด** (`justify-content: flex-end`)
  - ชั้นที่ 3: `#bluda-meter` (`โควตา AI  0 ครั้งวันนี้`) อยู่ใน `#assistant-body` จึงตกลงมาอยู่ **ซ้ายสุด** ในบรรทัดถัดไป!
  - เกิดเป็นขั้นบันไดทแยงมุม 3 แถวซ้อนกัน กินพื้นที่แนวตั้งไปเปล่า ๆ ~96px บนจอมือถือ
- **สเปกการแก้ไข (Exact Fix):**
  - ย้าย `#bluda-meter` เข้าไปอยู่ฝั่งซ้ายของ `.assistant-heading` (หรือจัด Grid/Flex แถวเดียวบน Mobile ให้ `#bluda-meter` อยู่ซ้าย และ `+ แชตใหม่` + `•••` อยู่ขวาในระนาบเดียวกัน `justify-content: space-between; align-items: center;`) จะยุบจาก 3 ชั้นเหลือเพียง **1 Sub-bar แถวเดียวที่สมมาตรซ้าย-ขวา** และคืนพื้นที่แชตให้ผู้ใช้ทันที `48px`!
  - บน Desktop (`pc-1366-assistant.png`): วาง `#bluda-meter` ต่อท้ายชื่อบลูด้าหรือฝั่งขวาของ `.assistant-heading` ในแถวเดียวกัน จะทำให้ Header ของบลูด้าบน PC สะอาดและสมมาตรในแถวเดียวเช่นกัน

#### [P1-14] Modal "เกรดรวบยอด" (`#subject-grade-editor` บนจอ `<= 720px`): ปุ่ม `[ ← กลับ ]` ชี้ลูกศรซ้ายแต่ไปวางอยู่มุมขวาบนของ Bottom Sheet!
- **ตำแหน่ง:** `burapha.css:1769` (`#subject-grade-editor .modal-box .screen-back { position:absolute; right:16px; top:12px; }`)
- **อาการที่ตรวจพบบนหน้าจอจริง (`mobile-390-modal-grade-editor.png`):**
  - หัวข้อ `"เกรดรวบยอด"` อยู่ซ้ายบน แต่ปุ่ม `[ ← กลับ ]` ที่มีลูกศรชี้ไปทางซ้ายกลับถูก `position: absolute; right: 16px` ดันไปอยู่มุมขวาบนสุดของ Bottom Sheet! ขัดกับโมเดลทิศทางสากล (Spatial Mapping) อย่างรุนแรง
- **สเปกการแก้ไข (Exact Fix):**
  - ใน Bottom Sheet บนมือถือ หรือ Centered Dialog บน Desktop: หากปุ่มปิดอยู่มุมขวาบนควรเป็นปุ่มไอคอนปิด `✕` (`aria-label="ปิด"`) หรือหากใช้ปุ่ม `.screen-back` (`← กลับ`) ต้องวางชิดซ้ายบน (`align-self: flex-start`) เหมือน `#subject-score-editor`, `#subject-note-editor`, และ `#subject-edit-modal` เพื่อให้ทุก Modal ในแอปมีตำแหน่งปุ่มย้อนกลับสม่ำเสมอ 100%!

#### [P1-15] โหมด "ซ่อนเกรด" บนหน้าภาพรวม: ป้าย `[🔒 ซ่อนเกรด]` ลอยกึ่งกลางหน้าจอซ้ำซ้อนเหนือแบนเนอร์ `"ซ่อนผลการเรียนอยู่"` ทันที
- **ตำแหน่ง:** `index.html:561-564` (`#hide-grades-indicator`), `interaction.css:676`, `burapha.css:494`
- **อาการที่ตรวจพบบนหน้าจอจริง (`pc-1366-dashboard-hide-grades.png`, `mobile-390-dashboard-hide-grades.png`):**
  - `#hide-grades-indicator` เป็นลูกโดยตรงของ `#main-wrap` จึงถูกกฎ `#main-wrap > * { margin-left: auto; margin-right: auto; }` จัดให้อยู่ **กึ่งกลางหน้าจอ** ลอยเดี่ยว ๆ อยู่เหนือการ์ด `.record-sheet` ซึ่งแสดงข้อความ **`"ซ่อนผลการเรียนอยู่   จัดการการแสดงเกรด"`** อยู่แล้ว! กลายเป็นการแจ้งเตือนเรื่องเดียวกันซ้ำ 2 บรรทัดติดกันและผิดแนวแกนซ้ายของหน้า
- **สเปกการแก้ไข (Exact Fix):**
  - ซ่อน `#hide-grades-indicator` ในหน้าที่แสดงแบนเนอร์ `.privacy-note` / `.analytics-private` อยู่แล้ว (`#main-wrap[data-current-view="dashboard"] #hide-grades-indicator, #main-wrap[data-current-view="targets"] #hide-grades-indicator, #main-wrap[data-current-view="analytics"] #hide-grades-indicator, #main-wrap[data-current-view="assistant"] #hide-grades-indicator { display: none !important; }`) และในหน้าที่ยังต้องแสดง (เช่น `subjects`, `subject`, `calendar`) ให้ชิดซ้ายตรงแนวหัวข้อ (`margin-inline: 0 auto !important;`) หรือเปลี่ยนเป็นปุ่มคลิกไปตั้งค่าการแสดงเกรดได้ทันที

---

## 5. หมวดที่ 3: จุดบกพร่องตามหลัก *Don't Make Me Think* และความไม่สม่ำเสมอของ UI System

### [P2-1] Initial Focus ตกผิดตำแหน่งเมื่อเปิด Modal (ตกที่ปุ่ม `← กลับ` หรือ `✕` แทนช่องกรอกข้อมูลหลัก)
- **ตำแหน่ง:** `app.js:416-418` (`const initial = modal.querySelector('.pin-panel, [autofocus], [data-initial-focus]');`)
- **หลักฐานจากภาพหน้าจอจริง (`pc-1366-modal-buu.png`, `pc-1366-modal-note.png`, `pc-1366-modal-subject-edit.png`, `mobile-390-modal-grade-editor.png`):**
  - เนื่องจากใน `index.html` ฟิลด์หลักใน Modal เหล่านี้ไม่ได้ใส่แอตทริบิวต์ `data-initial-focus` โค้ด `openModal()` จึง fallback ไปหา `allowModalFocus(modal)[0]` ซึ่งคือ **ปุ่มตัวแรกใน DOM = ปุ่ม `← รายวิชา` หรือปุ่ม `✕` ปิดหน้าต่าง!**
  - ตามหลัก *Don't Make Me Think*: เมื่อผู้ใช้คลิก `"เชื่อมต่อ BUU REG"`, `"โน้ตรายวิชา"` หรือ `"แก้ไขรายวิชา"` พวกเขาตั้งใจจะพิมพ์ข้อมูลทันที การที่ Focus ไปค้างที่ปุ่มปิด/ย้อนกลับทำให้ผู้ใช้ต้องเสียจังหวะคลิกซ้ำ และหากเผลอกด `Enter` หรือ `Space` หน้าต่างจะปิดตัวเองทันที!
- **สเปกการแก้ไข (Exact Fix):**
  - เพิ่ม `data-initial-focus` ให้ฟิลด์เป้าหมายหลักใน `index.html` (ตรวจสอบแล้วไม่กระทบ `tests/focus-regression.cjs` ซึ่งตรวจเฉพาะ `#custom-modal` Destructive Confirm ที่ต้อง focus ปุ่ม `cancel`):
    - `#buu-modal` → ใส่ `data-initial-focus` ที่ `<input id="buu-username">`
    - `#subject-note-editor` → ใส่ `data-initial-focus` ที่ `<textarea id="subj-note">`
    - `#subject-edit-modal` → ใส่ `data-initial-focus` ที่ `<input id="subject-edit-name">`
    - `#subject-credit-editor` → ใส่ `data-initial-focus` ที่ `<input id="credit-editor-value">`

---

### [P2-2] หน้า "แชร์ผลการเรียน" ในโหมดผู้เยี่ยมชมเป็นทางตัน (Dead-End Disabled State)
- **ตำแหน่ง:** `index.html:230-232`, `app.js` (`updateShareAvailability`)
- **อาการ (`pc-1366-modal-share.png`):** แสดงข้อความ `"เข้าสู่ระบบด้วย Google จากหน้าตั้งค่าบัญชีก่อนสร้างลิงก์"` แล้วแสดงปุ่ม `สร้างลิงก์` แบบ Disabled บังคับให้ผู้ใช้ต้องกดย้อนกลับ → ไปหน้าตั้งค่า → บัญชีและการซิงก์ → กดเข้าสู่ระบบ Google → แล้วค่อยกลับมาหน้าแชร์ใหม่ (4 ขั้นตอน!)
- **สเปกการแก้ไขตามหลัก *Don't Make Me Think*:**
  - เมื่ออยู่ในโหมดผู้เยี่ยมชม (`!shareUid()`) ให้แสดงปุ่มรอง `เข้าสู่ระบบด้วย Google` (`onclick="closeModal('share-modal'); openModal('settings-account-page');"` หรือเรียกฟังก์ชันล็อกอิน Google โดยตรง) วางข้างหรือแทนที่ทางตัน เพื่อให้ผู้ใช้ไปต่อได้ในคลิกเดียว

---

### [P2-3] Touch Targets ต่ำกว่ามาตรฐาน `44×44px` (Mobile/Tablet) หรือ `38px` (Desktop) รวม 5 กลุ่ม (15 จุดที่วัดได้จริง)
- **หลักฐานจากการวัด Bounding Box ด้วย Playwright:**
  1. `button.text-link.assistant-entry` (`"เพิ่มหลายวิชาด้วยบลูด้า"` ในฟอร์มเพิ่มวิชา และ `"กรอกหลายรายการด้วยบลูด้า"` ในฟอร์มคะแนน): สูงเพียง **`19.9px–20px`** บนทุกขนาดหน้าจอ (`320px` ถึง `1920px`) และบน Desktop กว้าง `448px` เต็มความกว้างกริดทั้งที่ข้อความยาวแค่ `160px`! → **แก้:** ตั้ง `min-height: 44px; width: fit-content;` (Desktop `min-height: 38px`)
  2. `#share-contents > summary` (`"ดูข้อมูลที่จะปรากฏในลิงก์"` ใน `#share-modal`) และ `.calendar-export-help > summary`, `#share-recent-panel > summary`: สูงเพียง **`23.4px`** → **แก้:** ตั้ง `:is(.calendar-export-help, #share-recent-panel) > summary { min-height: 44px; display: flex; align-items: center; cursor: pointer; }`
  3. `#btn-back-subject` (`"< กลับ"` / `"< รายวิชา"`) บน Tablet `768px` และ `820px`: สูงเพียง **`38px`** (เนื่องจาก `@media (max-width: 767px)` ใน `interaction.css:674` ครอบคลุมไม่ถึง `768px–900px` ที่เป็น Touch Shell!) → **แก้:** ขยาย `@media (max-width: 767px)` เป็น `@media (max-width: 900px)` ให้ตรงกับ Breakpoint หลักของ Mobile/Tablet Shell (`DESIGN.md`)
  4. `#finder` (`input`, ปุ่ม `ปิด`, และปุ่มผลลัพธ์ใน `#found`) บน Mobile/Tablet: สูง **`43px`** → **แก้:** ตั้ง `min-height: 44px`
  5. `#assistant-course` ในเมนู `+` ของบลูด้า: สูง **`43px`** → **แก้:** ตั้ง `min-height: 44px`

---

### [P2-4] ความไม่สม่ำเสมอของระบบไอคอน: ตัวอักษร Unicode ค้างอยู่ 14 จุด + ไอคอน `ภาพรวม` ใน Bottom Dock ดูเหมือน Active ตลอดเวลา + เลข `0` ในแป้น PIN มีขีดทับ
- **หลักฐานจาก Playwright Unicode Scanner & ภาพหน้าจอจริง:**
  1. **ตัวอักษร Unicode ที่ยังปนอยู่กับไอคอน SVG (ควรเปลี่ยนเป็น SVG `UI_ICONS` ทั้งหมดตาม `DESIGN.md` & ข้อ M14 ใน `tests/ux-audit-status.md`):**
     - `index.html:404-415` (`#subject-edit-modal`): ไอคอน `%` ในปุ่มเกณฑ์ตัดเกรด, ไอคอน `+` ในปุ่มคัดลอกรายวิชา (ควรใช้ไอคอน Copy สองแผ่นซ้อนกัน ไม่ใช่เครื่องหมายบวก!), และลูกศรขวา `›` ทั้ง 3 แถว
     - `index.html:692` (`#bluda-more summary`): `•••` → เปลี่ยนเป็น SVG 3 จุดแนวนอน
     - `index.html:733` (`.assistant-context summary`): `＋` → เปลี่ยนเป็น SVG `plus`
     - `index.html:745` (`#assistant-stop`): `■` → เปลี่ยนเป็น SVG สี่เหลี่ยมมุมมน `stop`
     - `index.html:756` (`.analytics-start .workspace-start-icon`) และ `index.html:786` (`เริ่มวิเคราะห์ ↗`): `↗` → เปลี่ยนเป็น SVG `arrowUpRight`
     - `index.html:319-321` (`#pdf-preview-prev`, `#pdf-preview-next`) และ `app.js:2335` (`.month-bar` `‹` / `›`): เปลี่ยน `‹` / `›` เป็น SVG chevron ซ้าย/ขวา ताकिอยู่กึ่งกลางปุ่มวงกลมเป๊ะไม่ลอยเยื้อง baseline
     - `index.html:345` (`#buu-modal .btn-icon`) และ `index.html:243` (`#gemini-log-modal .btn-icon`): `✕` → เปลี่ยนเป็น SVG `close`
     - `index.html:478` (`#btn-login-reg`): `›` → เปลี่ยนเป็น SVG chevron
     - `app.js:2745-2746` (ปุ่มเลื่อนลำดับวิชา `↑` / `↓`) และ `app.js:5826` (ปุ่มเลื่อนเมนูนำทาง `↑` / `↓`): เปลี่ยนเป็น SVG ลูกศรขึ้น/ลง
     - `<details>` ที่ยังแสดงลูกศรสามเหลี่ยมดำ Native ของเบราว์เซอร์ (`▸`): `.quick-course-optional summary` (`▸ รหัสวิชา (ถ้ามี)`), `.goal-details summary` (`▸ วิธีคำนวณและผลของหน่วยกิต`), `.calendar-export-help summary` (`▸ ดูข้อมูลที่จะปรากฏในลิงก์`), `.workspace-trend-values summary` → ซ่อน native marker แล้วใช้ SVG chevron หมุน 180 องศาแบบเดียวกับ `.score-more-options`!
  2. **น้ำหนักไอคอนใน Bottom Dock ไม่สม่ำเสมอ (`mobile-390-settings.png`, `mobile-390-assistant.png`):**
     - กฎ `burapha.css:1613` (`#apple-dock [data-view=dashboard] .dock-icon path, #apple-dock [data-view=targets] .dock-icon circle:last-child { fill:currentColor; }`) สั่งระบายสีทึบ (`fill: currentColor`) ให้ไอคอนบ้าน (`ภาพรวม`) **ตลอดเวลาแม้ไม่ได้อยู่ในสถานะ `.active`**! ทำให้เมื่อผู้ใช้อยู่หน้า `ตั้งค่า` หรือ `บลูด้า` ไอคอนบ้านยังดำทึบโดดออกมาตัวเดียวเหมือนถูกเลือกอยู่ ในขณะที่ไอคอนอื่นเป็นเส้นโปร่ง (Outline)
     - **สเปกการแก้ไข:** เปลี่ยน Selector เป็น `#apple-dock [data-view=dashboard].active .dock-icon path` เฉพาะตอน `.active` เท่านั้น ตอนไม่ได้เลือกให้เป็นเส้น Outline น้ำหนักเท่ากันทั้ง 5 ไอคอน!
  3. **เลข `0` บนแป้นกด PIN มีเส้นขีดฆ่ากลางตัวเลข (`0` Slashed Zero — `pc-1366-modal-pin.png`):**
     - ใน `legacy-features.css` (`pin.css`) กำหนดฟอนต์แป้นตัวเลขเป็น `var(--mono)` ทำให้เลข `0` มีขีดทับตรงกลางขัดกับฟอนต์ `Plus Jakarta Sans` ทั้งแอป → **แก้:** Override `.pin-keypad button { font-family: var(--numeric-font) !important; font-variant-numeric: tabular-nums; }`

---

### [P2-5] Navigation ซ้อน 2 ชั้นบนหน้ารายละเอียดวิชา (Mobile & Tablet `<= 900px`) และปุ่ม `เกรดรวบยอด` เบียด `+ เพิ่มคะแนน`
- **ตำแหน่ง:** `index.html:551-555` (`.subject-toolbar`), `index.html:668-674` (`.subject-section-head`), `burapha.css:1318-1335`
- **อาการ (`tablet-820-subject-detail.png`, `mobile-390-subject-detail.png`):**
  1. บนจอ `<= 900px` Top Bar แสดงแคปซูล `รายละเอียดวิชา` อยู่ด้านบน แล้วถัดลงมามีปุ่ม `< กลับ` แยกอยู่อีกแถวทางซ้าย (คนละขอบกับ Top Bar บน Tablet) ในขณะที่หน้า `ตั้งค่า` และ `บลูด้า` รวมปุ่มย้อนกลับ `←` เข้าไปใน Top Bar เรียบร้อยแล้ว (`#mobile-workspace-back`)
  2. ในการ์ด `บันทึกคะแนน` ปุ่ม `เกรดรวบยอด` เป็นข้อความลิงก์เปลือย ๆ วางเบียดชิดปุ่มสีน้ำเงินทึบ `[+ เพิ่มคะแนน]` ห่างกันแค่ `6px` ดูเหมือนปุ่มรองที่วางผิดที่
- **สเปกการแก้ไข:**
  1. ใน `.subject-score-actions`: เพิ่ม `gap: 10px` และให้ `#btn-open-grade` ใช้สไตล์ปุ่มขอบบางกะทัดรัด (`.btn.btn-outline` หรือ `padding: 0 12px; border: 1px solid var(--border-strong); border-radius: var(--pill-radius);`) เพื่อให้สมดุลคู่กับ `[+ เพิ่มคะแนน]`
  2. บนจอ `<= 900px` พิจารณาให้ `#top-nav[data-screen="subject"] #mobile-workspace-back` แสดงปุ่มย้อนกลับใน Top Bar (เรียก `document.getElementById('btn-back-subject').click()`) แล้วซ่อน `.subject-toolbar` ซ้ำซ้อนด้านล่าง เพื่อให้รูปแบบ Secondary Route Header เหมือนหน้า `ตั้งค่า` และ `บลูด้า` ทุกประการ! *(หมายเหตุ: คง `#btn-back-subject` ไว้บน Desktop `>= 901px` และคง element ใน DOM ไว้เพื่อให้ script อ้างอิงได้ปกติ)*

---

### [P2-6] มาตรฐานรูปแบบ Header ของ Modal 4 แบบปนกัน (Modal Chrome Standardization)
จากการตรวจครบทั้ง 37 Modals พบว่าปัจจุบันมีการจัดวางส่วนหัวของ Modal ปนกัน 4 รูปแบบ:
1. **แบบที่ 1:** ปุ่ม `[ ← ชื่อหน้าก่อน ]` มุมซ้ายบน + `<h2>` ด้านล่าง (ใช้ใน Settings Subpages, Note, Edit Subject, Score Editor)
2. **แบบที่ 2:** ปุ่ม `[ ← กลับ ]` ซ้าย + `<h2>` กลาง + ปุ่ม `[ ✕ ]` ขวา (ใช้ใน `#buu-modal` — ซึ่งบน Desktop ซ่อน `← กลับ` เหลือแต่ `✕` ในกรอบสี่เหลี่ยมใหญ่)
3. **แบบที่ 3:** ปุ่ม `[ ← กลับ ]` ลอยอยู่มุมขวาบน! (ใช้ใน `#subject-grade-editor` บนจอ `<= 720px`)
4. **แบบที่ 4:** ไอคอนตรงกลาง + Title กลาง + ปุ่มคู่ด้านล่าง ไม่มีปุ่มปิดมุมบน (`#custom-modal`, `#csv-modal`)

**มาตรฐาน Enterprise ที่กำหนดให้ใช้ร่วมกัน:**
- **Dialog / Sheet ที่เปิดทับหน้าปัจจุบัน** (`#buu-modal`, `#subject-grade-editor`, `#subject-note-editor`, `#subject-edit-modal`, `#subject-score-editor`, `#subject-credit-editor`, `#score-goal-modal`, `#gemini-log-modal`):
  - ปุ่มย้อนกลับ/ปิด `.screen-back` (หากเป็น Sub-flow เช่น `เกณฑ์ตัดเกรด ← แก้ไขรายวิชา`) อยู่ **ซ้ายบนเสมอ** ห้ามย้ายไปขวาบนเด็ดขาด
  - ปุ่มปิด `✕` (`.btn-icon`) อยู่มุมขวาบนขนาด `40×40px` (`44×44px` บน Mobile) ทรงกลม/มนโค้ง `border-radius: var(--control-radius)` ไม่มีกรอบเส้นทึบขณะปกติ และเปลี่ยนพื้นเป็น `var(--surface-muted)` เมื่อ `:hover`
- **Confirmation / Alert Dialog** (`#custom-modal`, `#csv-modal`): คงรูปแบบ Centered Card กะทัดรัด (`max-width: 380px`) ปุ่มซ้าย `ยกเลิก` / ปุ่มขวา `ยืนยัน` (50/50 Grid) ตามมาตรฐานปัจจุบันที่ทำได้ดีแล้ว

---

## 6. หมวดที่ 4: กฎเหล็กตามเอกสาร System Design และชุดทดสอบอัตโนมัติ (Make-No-Mistake Guardrails)

ผู้รับงานแก้ไขต่อ **ต้องปฏิบัติตามกฎทั้ง 5 ข้อนี้อย่างเคร่งครัด** เพื่อไม่ให้เกิด Regression หรือขัดกับสถาปัตยกรรมระบบ:

### 6.1 ตารางความเป็นเจ้าของไฟล์ CSS (`DESIGN.md` Stylesheet Ownership)

| ไฟล์ | หน้าที่ตาม `DESIGN.md` | กฎเหล็กในการแก้ไข |
|---|---|---|
| `legacy-base.css`, `legacy-features.css`, `legacy-layout.css` | รวมไฟล์ CSS ดั้งเดิม 8 ไฟล์เพื่อความเข้ากันได้ | **ห้ามแก้เนื้อหา CSS เด็ดขาด!** (`tests/css-consolidation.test.mjs` ตรวจ Byte-for-Byte กับ `archive/template/legacy-css/*`) **ยกเว้น** แปลง `\r\n` ตรงบรรทัด Header คั่นของ `legacy-base.css` กลับเป็น `\n` เพื่อให้ Test ผ่านบน Windows |
| `archive/**` | คลังเก็บไฟล์ต้นฉบับและเทมเพลตเก่า | **ห้ามแก้ไขและห้ามนำเข้า Runtime หรือ Service Worker เด็ดขาด** |
| `design-system.css` | Semantic Color Tokens (Light/Dark), ฟอนต์, และ Controls พื้นฐาน | เพิ่มเฉพาะโทเคนที่ขาด (`--purple`, `--purple-light` ใน Dark Mode) ห้ามใส่สี Hardcoded ในไฟล์ View |
| `burapha.css` | กฎการจัดวางหน้าหลัก (Workspace Views) และ Responsive Shell | แก้ไข Grid/Layout เฉพาะหน้า (`#final-target-btns` 7 คอลัมน์, Tablet Top Bar, Mobile Grade Sheet back button, Dock active fill) |
| `interaction.css` | Task-first Controls, ขนาด Touch Target `44px`, ตารางเปรียบเทียบแผน GPA | แก้ไข Dead Selectors ทั้ง 6 จุด, Desktop Top Bar order, `.goal-value-control`, `.single-plan`, Sticky Score Footer |
| `assistant.css` | หน้าแชตบลูด้าและการ์ดคำสั่ง | จัด `.assistant-heading` + `#bluda-meter` ให้อยู่ในแถวเดียวสมมาตรและแก้ `min-height: 44px` |
| `desktop-settings.css` | เมนูและการแสดงผลหน้าตั้งค่าบนจอ `>= 901px` | แก้ `#view-settings` ให้ `max-width: 1260px; margin-inline: auto;` ตรงกับ `.page-heading` และเอาเส้นใต้ `.modal-title:focus-visible` ออก |

### 6.2 กฎการอัปเดตเลขเวอร์ชัน (`?v=`) และ Service Worker Precache แบบ Lockstep
ทุกครั้งที่แก้ไขไฟล์ CSS หรือ JS แม้แต่บรรทัดเดียว **ต้องอัปเดตเลข `?v=` ให้ตรงกันทั้ง 4 จุดนี้เสมอ** (มิฉะนั้น `tests/final-release.test.mjs:35-38` และ `tests/regression.cjs:22-29` จะตกทันที!):
1. `<link rel="stylesheet" href="...">` หรือ `import('./app.js?v=...')` ใน **`index.html`**
2. รายการ `CORE = [...]` และชื่อ `CACHE = 'unigrade-shell-...'` ใน **`unigrade-sw.js`**
3. รายการตรวจสอบเวอร์ชันใน **`tests/final-release.test.mjs`** (บรรทัด ~36)
4. รายการตรวจสอบลำดับเวอร์ชันใน **`tests/regression.cjs`** (บรรทัด ~25 เช่น `burapha.css?v=...`)

### 6.3 รายการ Selector / โครงสร้าง HTML ที่ชุดทดสอบตรวจด้วย Regex (ห้ามลบหรือเปลี่ยนชื่อ!)
- **ห้ามลบคลาส `settings-fullscreen`** ออกจาก `<div id="settings-..." class="modal-overlay ... settings-fullscreen">` ทั้ง 16+ หน้าใน `index.html` และห้ามลบบล็อก `.modal-overlay.settings-fullscreen > .modal-box` ที่มียืนพื้น `max-width:none!important` / `max-height:none!important` ใน `interaction.css` (ตรวจโดย `tests/final-release.test.mjs:39-44`) — หากต้องการปรับขนาดเฉพาะ `#settings-pin-setup` บน Desktop ให้ปรับที่ `.pin-panel` และหัวข้อภายใน `.modal-box` แทน!
- **คงลำดับการโหลด `motion.css?v=...` ให้อยู่หลัง `interaction.css?v=...`** ใน `index.html` เสมอ (`tests/final-release.test.mjs:115`)
- **คงโครงสร้าง `.course-primary-actions` และ `.course-secondary-actions`** ใน `courseCreateForm` (`tests/final-release.test.mjs:53-60`)
- **คง `id="mobile-workspace-back" onclick="returnToWorkspace()"`** และ `[data-screen=assistant] .top-bar-center {display:none!important;}` (`tests/ux-audit.test.mjs:44-49`)
- **ห้ามเปลี่ยนสูตรคำนวณ GPA/GPAX**, สเกลเกรด, โครงสร้าง `localStorage` (`st_data:*`), หรือคีย์ซิงก์ Firebase

---

## 7. หมวดที่ 5: ลำดับการส่งมอบงานและรายการตรวจรับ (Implementation Work Packages & DoD)

แนะนำให้ดำเนินการแก้ไขเป็น **4 Work Packages (WP)** ตามลำดับต่อไปนี้เพื่อให้แก้จบครบสมบูรณ์ในรอบเดียว:

### WP1: แก้ไข Regressions, Dead CSS Selectors และชุดทดสอบพื้นฐาน (P0-1, P0-2, P1-1, P1-3, P1-4)
- [ ] แก้ `legacy-base.css` line endings เป็น LF (`\n`) ให้ `tests/css-consolidation.test.mjs` ผ่าน
- [ ] แก้ `window.showFinder` ใน `app.js` ให้ใช้ Tuple `[title, subtitle, keywords, action]` แทน `.split(' ')` และเปลี่ยนชื่อแสดงผล `"สมุดเกรด"` เป็น `"ภาพรวมการเรียน"` (โดยยังค้นคำว่า `"สมุดเกรด"` เจอ)
- [ ] แก้ Dead Selectors ทั้ง 6 จุดใน `interaction.css` (เอา `#main-app` ที่นำหน้า Modal นอก `#main-app` ออก, แก้ `.subject-footer-actions` → `.subject-utility-actions`, แก้ `#btn-share-create` → `#share-create`)
- [ ] แก้ Sticky Footer ของ `#subject-score-editor` บน Mobile ไม่ให้ทับ `.score-repeat-option` และจัดข้อความ `#score-save-next` ให้อยู่กึ่งกลางปุ่ม
- [ ] เพิ่ม `--purple` และ `--purple-light` ใน `:root[data-theme="dark"]` (`design-system.css`) และแก้ฟอนต์ `chartTooltip` ใน `app.js`

### WP2: จัดความสมมาตรระดับพิกเซลบน PC / Desktop (`1024px` – `1920px`) (P1-2, P1-5 ถึง P1-11)
- [ ] จัด `order` ของ `#mobile-theme-toggle` ใน Desktop `.top-bar` ไปไว้ฝั่งขวา (หน้าโปรไฟล์) และจัด `max-width: 1260px; margin-inline: auto;` ของ `.top-bar` ให้ตรงแนวเดียวกับเนื้อหา `#main-wrap`
- [ ] แก้ `#view-settings` ใน `desktop-settings.css` จาก `max-width: 1120px; margin-inline: 0` เป็น `max-width: 1260px; margin-inline: auto` ให้ตรงกับหัวข้อ `"ตั้งค่า"` บนจอ `1920×1080`
- [ ] เอาเส้นใต้ `.modal-title:focus-visible` ในหน้าตั้งค่า Desktop ออก และจัดฟอร์ม `โปรไฟล์นิสิต` + หน้า `ตั้ง PIN` ให้สมมาตรในแกนเดียวกัน
- [ ] แก้ `#final-target-btns` จาก `repeat(8, 1fr)` เป็น `repeat(7, 1fr)`
- [ ] แก้ `.goal-value-control` (ดัน `/ 4.00` ชิดขวาช่องกรอก), `.goal-overview` (ชิดขอบบนตรงกับฝั่งซ้าย), และ `.goal-plans:has(.single-plan)` (ไม่ให้เหลือช่องขาวว่าง 370px ทางขวา)
- [ ] แก้ `.course-secondary-actions` ในฟอร์มเพิ่มวิชาให้ชิดแนวแกนซ้ายตรงกับช่องกรอก และปรับสไตล์ช่อง `หน่วยกิต` / `การประเมิน` ให้มีพื้นขาวและเส้นขอบเหมือนช่อง `ชื่อรายวิชา`
- [ ] แก้ `.calendar-date-tools` (`margin-top: 0` บนปุ่ม `"วันนี้"` ให้ตรงศูนย์กลางแนวตั้งกับ `"ไปวันที่"` เป๊ะ) และจัด `.analytics-hero` บน Desktop เป็นแถวเดียว 3 คอลัมน์
- [ ] ซ่อน `#hide-grades-indicator` ในหน้าที่แสดงแบนเนอร์ `"ซ่อนผลการเรียนอยู่"` อยู่แล้วเพื่อไม่ให้ป้ายซ้อน 2 ชั้น

### WP3: จัดความสมมาตรบน Tablet (`768px–900px`) และ Mobile (`320px–430px`) (P1-12 ถึง P1-14)
- [ ] ปรับ `.top-bar` บน Tablet (`640px–900px`) ให้กว้างตรงกับขอบการ์ดเนื้อหาด้านล่าง และแก้ padding ซ้าย-ขวาของ `.top-bar` ให้สมมาตร
- [ ] ปรับ `.modal-overlay:not(.detail-screen)` บนจอ `640px–900px` ให้เป็น Centered Modal Card (`max-width: 480px`) แทน Bottom-Sheet เต็มจอกว้าง `820px`
- [ ] ปรับ `#view-calendar` ให้เริ่มเป็น 2 คอลัมน์ตั้งแต่ `740px` และจำกัดความกว้างปุ่มคู่/ปุ่มเดี่ยวบน Tablet ไม่ให้ยืดกว้าง `350–792px`
- [ ] แก้ `padding-bottom` ของ `#main-wrap` บนจอ `<= 900px` (`calc(108px + env(safe-area-inset-bottom, 0px)) !important`) ไม่ให้ Bottom Dock ลอยทับเนื้อหาท้ายหน้า
- [ ] ยุบ Header ของบลูด้าบน Mobile (`+ แชตใหม่`, `•••`, และ `#bluda-meter`) ให้อยู่ในแถวเดียวสมมาตรซ้าย-ขวา
- [ ] ย้ายปุ่ม `[ ← กลับ ]` ใน `#subject-grade-editor` บนมือถือจากมุมขวาบนกลับมาซ้ายบน (หรือใช้ปุ่มปิด `✕` มุมขวาบน) ตามมาตรฐานเดียวกับทุก Modal

### WP4: เก็บงาน *Don't Make Me Think*, Touch Targets `44px`, ไอคอน SVG และการตรวจรับขั้นสุดท้าย (P2-1 ถึง P2-6)
- [ ] เพิ่ม `data-initial-focus` ให้ `#buu-username`, `#subj-note`, `#subject-edit-name`, `#credit-editor-value` และเพิ่มปุ่มทางลัดเข้าสู่ระบบ Google ใน `#share-modal` เมื่อเป็นผู้เยี่ยมชม
- [ ] ปรับ `min-height: 44px` ครบทั้ง 5 กลุ่มที่ยังต่ำกว่าเกณฑ์ (`.assistant-entry`, `summary` ใน Share/Export, `#btn-back-subject` ที่ `<= 900px`, `#finder` controls, `#assistant-course`)
- [ ] เปลี่ยนตัวอักษร Unicode ทั้ง 14 จุดเป็น SVG Icons, แก้ไอคอนบ้านใน Bottom Dock ให้ `fill: currentColor` เฉพาะตอน `.active`, และใช้ `--numeric-font` กับแป้นกด PIN เพื่อไม่ให้เลข `0` มีขีดทับ
- [ ] อัปเดตเลข `?v=` และ `CACHE` ใน `index.html`, `unigrade-sw.js`, `tests/final-release.test.mjs`, `tests/regression.cjs` ให้ตรงกันทั้งหมด

### เกณฑ์ตรวจรับงานขั้นสุดท้าย (Definition of Done — Zero-Defect Gate)
1. **Automated Tests:** รัน `npm.cmd test` ผ่านครบ **106 / 106 tests (0 failures)**
2. **Symmetry & Geometry Verification:**
   - บน `1920×1080`, `1366×860`, `1024×768`: ขอบซ้ายและขวาของ `.top-bar`, `.page-heading`, และทุก View (`#view-dashboard` ถึง `#view-settings`) อยู่ในระนาบแนวตั้งเดียวกัน (`|leftGap - rightGap| <= 1px`)
   - บน `820×1180` และ `768×1024`: ขอบของ `.top-bar` ตรงกับการ์ดเนื้อหาด้านล่าง, ไม่มีปุ่มใดยืดเกิน `320px` โดยไม่ตั้งใจ, และ Modals อยู่กึ่งกลางจออย่างสมมาตร
   - บน `390×844` และ `320×568`: `scrollWidth <= clientWidth` ทุกหน้า, ไม่มี Sticky Footer หรือ Bottom Dock บังข้อความ/ปุ่มใด ๆ, และทุก Interactive Control มีความสูง `>= 44px`
3. **Cognitive Walkthrough (*Don't Make Me Think*):** เปิดทุก Modal แล้วพิมพ์ได้ทันทีโดยไม่ต้องคลิกซ้ำ, ค้นหาคำสั่งใน `Ctrl+K` ไม่พบคำขาดครึ่งบรรทัด, และสลับ Light/Dark/Hide-Grades ไม่พบสีหลุดโทเคนหรือป้ายซ้อนกัน
