# UniGrade

<p align="center">
  <img src="./assets/unigrade-social-banner.jpg" alt="UniGrade — ติดตามคะแนน วางแผนเกรด" width="100%">
</p>

<p align="center">
  เครื่องมือบันทึกผลการเรียนและวางแผน GPA สำหรับนิสิต<br>
  ใช้ได้ทั้งบนเดสก์ท็อป มือถือ และติดตั้งเป็นเว็บแอป<br>
  <a href="https://unigpa.pages.dev/">เปิด UniGrade</a> · <a href="#เริ่มต้นใช้งาน">เริ่มต้นใช้งาน</a> · <a href="./DESIGN.md">Design system</a>
</p>

UniGrade ช่วยรวมข้อมูลรายวิชา คะแนน เกรด และกำหนดการไว้ในพื้นที่เดียว ตั้งแต่การบันทึกคะแนนระหว่างเทอม ไปจนถึงการดูว่าเป้าหมาย GPA ยังต้องทำผลการเรียนระดับใดในวิชาที่เหลือ

> **สถานะของเอกสาร:** อธิบายเวอร์ชันบน branch การพัฒนา ฟีเจอร์ใหม่อาจยังไม่ขึ้นเว็บ production
>
> **หมายเหตุ:** คะแนน เกรดคาดการณ์ และแผนในแอปเป็นข้อมูลประกอบการวางแผน ไม่ใช่ผลประกาศอย่างเป็นทางการจากมหาวิทยาลัย

## Final release — 30 ธันวาคม 2569

เก็บรายละเอียดการใช้งานและปรับปรุงข้ามอุปกรณ์โดยไม่เปลี่ยนสูตรคำนวณหรือโครงสร้างข้อมูลเดิม:

- **Top Bar & Sidebar (PC):** ตัวสลับธีมแบบ 3 ปุ่ม (`สว่าง` / `มืด` / `ตามระบบ`) กดแล้วเปลี่ยนทันที, จัดระยะห่าง Top Bar สมมาตร (`ค้นหา` | `เทอม` → `ธีม` → `โปรไฟล์` → `สถานะซิงก์`), ย่อ Sidebar เหลือ `72px` โดยคงโลโก้ `U` และปุ่มขยายคร่อมเส้นขอบขวา พร้อมออกแบบปุ่ม `BUU REG` ใหม่ทั้งตอนขยายและตอนย่อ
- **หน้าภาพรวม & ปฏิทิน:** ปรับจำนวนรายการใน `กำหนดการสำคัญ` อัตโนมัติและยืดกรอบฝั่งขวาตามลำดับความสำคัญ (`กำหนดการสำคัญ` → `แนวโน้ม GPA` → `วางแผนกับบลูด้า`) ให้ขอบล่างเสมอกรอบ `รายวิชา` พร้อมแก้ระยะขอบกราฟ GPA ไม่ให้ตัดจุดที่ `4.00`, รวมกิจกรรมหลายวันในปฏิทินเป็นแถบต่อเนื่องแบบ Google Calendar และปรับหัวกรอบ `กำหนดการสำคัญ` บน iPad ให้อยู่บรรทัดเดียว
- **ตั้งค่า & PIN:** นำหน้าภาพรวมการตั้งค่าออกบน PC (เปิดโปรไฟล์เป็นหน้าแรก), ปรับหน้าต่างตั้งและยืนยัน PIN เป็น modal ขนาดกะทัดรัด, และย้ายปุ่มเปลี่ยนชื่อเทอมไปขวาสุด
- **iPadOS 27 PWA Safe Area:** เพิ่มการตรวจจับ `pwa-standalone` / `ipados-standalone` และกันระยะปลอดภัยด้านบน-ล่าง-ซ้าย-ขวาครบทุกโหมดหน้าจอ (Full Screen, Windowed/Stage Manager, Split View และ Slide Over)
- **BUU REG บน Cloudflare Pages:** เพิ่ม `functions/api/buu/grades.js`, `functions/api/buu/refresh.js` และ `server/buu-pages-http.mjs` (Web Crypto AES-256-GCM/SHA-256) พร้อมปรับ `server/buu-x1.mjs` ให้ใช้ Web-standard `TextEncoder`/`btoa` เพื่อเชื่อมต่อและดึงเกรด/ปฏิทินได้โดยตรงบน `unigpa.pages.dev`
- [บันทึกการตรวจสอบและข้อจำกัด](tests/workspace-ux-audit.md) และ [รายงานตรวจสอบ UX/UI ฉบับเต็ม](UX_UI_AUDIT_REPORT.md)
- รัน `npm test` เพื่อทดสอบ regression และ logic โดยใช้ข้อมูลจำลอง (บัญชี Google, BUU REG และการซิงก์จริงต้องใช้บัญชีทดสอบที่ได้รับอนุญาต)

## เส้นทางการใช้งาน

```mermaid
flowchart LR
  term["เลือกเทอม"] --> courses["เพิ่มรายวิชา<br/>หรือนำเข้าจาก BUU REG"]
  courses --> scores["บันทึกคะแนน<br/>งานและวันครบกำหนด"]
  scores --> results["ดูเกรดคาดการณ์<br/>และ GPA"]
  results --> target["กำหนดเป้าหมาย GPA"]
  target --> plan["เปรียบเทียบแผนเกรด<br/>ตามหน่วยกิต"]
  plan --> next["ปรับแผนเรียน<br/>แล้วติดตามผลต่อ"]
  scores --> calendar["ดูงาน สอบ<br/>และปฏิทิน"]
  results --> analytics["ดูแนวโน้ม<br/>และสรุปรายเทอม"]
```

## ฟีเจอร์หลัก

| พื้นที่ | ใช้ทำอะไร |
| --- | --- |
| **ภาพรวม** | ดู GPA เทอมปัจจุบัน รายวิชา งานที่ใกล้ถึง และความคืบหน้าตามเป้าหมาย |
| **Assistant** | พิมพ์คำสั่งภาษาไทย/อังกฤษ เพิ่มวิชาและคะแนนหลายรายการ ตรวจแก้และยืนยันก่อนบันทึก |
| **รายวิชา** | เพิ่มวิชา ระบุหน่วยกิต แบ่งหมวดคะแนน และบันทึกคะแนนย่อยหรือเกรดรวบยอด |
| **เกณฑ์เกรด** | ตั้งเกณฑ์คะแนนขั้นต่ำของแต่ละเกรดให้ตรงกับรายวิชา |
| **เป้าหมาย GPA** | แยก GPA เทอมและ GPAX สะสม เปรียบเทียบหลายชุดเกรดตามหน่วยกิต ล็อกเกรดคาดการณ์ และดูผลต่างจากเป้า |
| **ปฏิทิน** | รวมงานและสอบที่บันทึกไว้กับกำหนดการจาก BUU REG และส่งออกปฏิทินได้ |
| **วิเคราะห์ผล** | ดูแนวโน้ม GPA เปรียบเทียบเทอม และสรุปการกระจายเกรด |
| **รายงาน PDF** | เลือกเทอม ซ่อนชื่อหรือผลการเรียน ตรวจตัวอย่าง A4 ทุกหน้า แล้วดาวน์โหลดหรือพิมพ์ |
| **นำเข้าและสำรอง** | เชื่อม BUU REG, นำเข้า/ส่งออกข้อมูล และสร้างไฟล์สำรอง |
| **วางแผนกับบลูด้า** | ขอคำแนะนำการอ่านจากข้อมูลที่เลือก เมื่อเปิดใช้บริการ Gemini |
| **ใช้งานได้หลายขนาดจอ** | หน้าเว็บปรับตามมือถือและเดสก์ท็อป พร้อมติดตั้งเป็น PWA |

## บลูด้า — Assistant & Smart Input

เปิดจากเมนูค้นหา, ตั้งค่า, หรือปุ่ม Assistant ในฟอร์มเพิ่มวิชา/คะแนน สามารถเพิ่ม Assistant ลงในแถบนำทางมือถือได้จาก **ตั้งค่า → แถบนำทาง** (เลือก 2–5 เมนูและจัดลำดับได้)

- พิมพ์ เช่น `เพิ่มวิชา OOP 3 หน่วยกิต`, `Data Structure ได้แล็บ 8 เต็ม 10` หรือ `แก้คะแนนกลางภาค OOP เป็น 26`
- ถามข้อมูลที่มีจริง เช่น “GPA ตอนนี้เท่าไหร่”, “คะแนน OOP เท่าไหร่”, “งานวันนี้”, “เป้าหมาย GPAX 3.50 ทำได้ไหม” หรือ “ส่งออก PDF ยังไง” ค่าที่อ่านใช้ logic เดียวกับหน้าแอป; ดูแผนโดยไม่เปลี่ยนเป้าหมายที่บันทึก และเปิดหน้าที่เกี่ยวข้องด้วยปุ่ม
- ฐานความรู้ในเครื่องครอบคลุมเมนูหลัก, REG, เทอม, PDF, แชร์, สำรอง/กู้คืน, บัญชี, แถบนำทาง, การติดตั้ง, ความเป็นส่วนตัว และธีม ไม่ใช่ LLM และไม่รู้ข้อมูลนอกระบบ; คำถามที่ไม่รู้จะแจ้งตรง ๆ
- สนทนากับบลูด้าในหน้าแชต: ส่งข้อความ ตอบคำถามเพื่อเติมข้อมูลที่ขาด แล้วตรวจสรุปก่อนบันทึก (ประมวลผลในเครื่อง ไม่ใช่ LLM)
- แตะไมโครโฟนในแชตเพื่อถอดเสียงไทย/อังกฤษเป็นข้อความที่แก้ไขได้ก่อนส่ง ใช้เฉพาะ Web Speech API แบบ on-device เมื่อรองรับ (อาจต้องดาวน์โหลดภาษา) ไม่มีการส่งเสียงจากแอปไปบริการภายนอก หากไม่รองรับ ใช้การป้อนตามคำบอกของแป้นพิมพ์ตามการตั้งค่าความเป็นส่วนตัวของอุปกรณ์แทน
- สร้างรายการรอคะแนนได้โดยเว้นคะแนนที่ได้ว่างไว้ เช่น `OOP กลางภาค ยังไม่ได้คะแนน` หากไม่ทราบคะแนนเต็มหรือน้ำหนัก สามารถเลือกใช้ค่าเริ่มต้นชั่วคราว 100 และ 0% เฉพาะค่าที่ขาด แล้วแก้ภายหลัง ไม่ตีความเป็น F หรือ 0 คะแนน
- หลายคำสั่งใช้บรรทัดใหม่หรือเครื่องหมาย ; เลือกวิชาเป็นบริบทสำหรับเกณฑ์คะแนน เช่น `กลางภาค 30% ปลายภาค 40% งาน 30%`
- ตรวจรายการที่ตรวจจับ เลือกวิชาหรือรายการเดิมเมื่อกำกวม และระบุคะแนนเต็ม/น้ำหนักที่ขาดก่อนกด **ยืนยันบันทึก** ไม่มีการแปลงคะแนนเต็มเป็นน้ำหนักโดยอัตโนมัติ
- ย้อนกลับชุดล่าสุดได้ในเซสชันเดียวกัน หากข้อมูลไม่เปลี่ยนจากอีกหน้า/อุปกรณ์ ข้อมูลชุดเดิมไม่ถูกแก้จนกว่าจะบันทึกในเครื่องสำเร็จ
- ประวัติการสนทนาของคำสั่งที่ยืนยันล่าสุด 30 ชุดซิงก์ผ่าน Firestore ในเอกสารบัญชีเดิม หรือเก็บในเครื่องในโหมด Guest ล้างประวัติได้โดยไม่ลบคะแนน
- คำถามทั่วไปและ Smart Input ไม่เรียก API ภายนอก ส่วนคำสั่งวางแผนการเรียน/อ่านหนังสือ/เตรียมสอบเปิดโหมดวางแผนของบลูด้าโดยเจาะจง ใช้ Gemini เมื่อกดวิเคราะห์เท่านั้น อนุญาตครั้งแรกต่อบัญชีบนอุปกรณ์นี้ ถอนสิทธิ์ได้ในฟอร์ม และแผนที่บันทึกจะแสดงทางลัดในแชต (ประวัติแผนยังเก็บในเครื่อง)
- ไม่ใช้ API key, LLM หรือบริการ AI ภายนอกสำหรับ Smart Input; การแปลคำสั่งรองรับรูปแบบที่กำหนด ไม่ใช่การสนทนาทั่วไป

`smart-input.js` แยก provider contract (`parse(text, context)`) จาก UI, ใช้ normalization, regex, acronym และ fuzzy matching พร้อม validation. `assistant-knowledge.js` แยกการตอบคำถามและนำทางแบบอ่านอย่างเดียวจากการแก้ข้อมูล; `assistant-ui.js` แสดงข้อเสนอและบริบท; `app.js` ใช้ `normalizeSubject`, `scoreProgress` และ `saveData` เดิมสำหรับ transaction แบบ local-first และซิงก์ จึงไม่เพิ่มสูตร GPA หรือ dependency. การเปลี่ยน provider ในอนาคตยังต้องผ่าน validation และการยืนยันเดิม

## Settings บนจอใหญ่

เมื่อเปิดตั้งค่าบนเดสก์ท็อป sidebar เปลี่ยนเป็นเมนูย่อย และเนื้อหาแต่ละหมวดอยู่ในพื้นที่หลัก สามารถกลับไปหน้าที่เปิดก่อนหน้าได้ บนมือถือยังใช้หน้าตั้งค่าเต็มจอแบบเดิม

## ตัววางแผนเกรด

- **GPA เทอม:** คำนวณจากผลที่บันทึกครบและรายวิชาที่ยังรอผลในเทอมที่เลือก
- **GPAX สะสม:** รวมผลที่บันทึกครบจากทุกเทอมและจำลองวิชาที่เหลือของเทอมที่เลือกเท่านั้น
- เปรียบเทียบชุดเกรดที่แตกต่างกันได้สูงสุด 3 แผน พร้อม GPA ที่คาดการณ์ ส่วนต่างจากเป้า และผลกระทบตามหน่วยกิต
- การล็อกเกรดเป็นเงื่อนไขจำลองในเซสชัน ไม่เปลี่ยนเกรดจริงและไม่ซิงก์ไปบัญชี; ล้างเองได้หรือโหลดหน้าใหม่
- หากเป้าหมายไม่สามารถทำได้ จะแสดงค่าสูงสุดภายใต้เงื่อนไขและติดป้ายว่าไม่ถึงเป้า

เกณฑ์ตัดเกรดใช้สเกลเดียวกับระบบ GPA (A = 4.00, B+ = 3.50, B = 3.00, C+ = 2.50, C = 2.00, D+ = 1.50, D = 1.00, F = 0.00) และไม่นับผลที่ไม่คิด GPA. แผนเป็นเพียงความเป็นไปได้ทางคณิตศาสตร์ ไม่ใช่การประเมินความยากหรือการรับรองผลจริง

## โครงสร้างข้อมูลการเรียน

คะแนนของแต่ละวิชาจัดเป็นลำดับจากเทอมลงมาถึงรายการประเมิน เพื่อให้เห็นว่าคะแนนและกำหนดส่งมาจากส่วนใด

```mermaid
flowchart TB
  term["เทอมการศึกษา"] --> course["รายวิชา<br/>รหัสวิชา · หน่วยกิต"]
  course --> category["หมวดคะแนน<br/>น้ำหนัก · คะแนนเต็ม"]
  category --> item["รายการประเมิน<br/>คะแนน · วันครบกำหนด"]
  course --> grade["เกรดที่บันทึก<br/>หรือเกรดเป้าหมาย"]
  course --> boundary["เกณฑ์ตัดเกรด<br/>ปรับได้รายวิชา"]
```

## ภาพรวมสถาปัตยกรรม

UniGrade เป็นเว็บแอปแบบ single-page ที่เสิร์ฟไฟล์หน้าเว็บโดยตรง ส่วนการเชื่อมต่อ BUU REG และ AI ใช้ API ฝั่งเซิร์ฟเวอร์

```mermaid
flowchart TB
  subgraph browser["เบราว์เซอร์ / PWA"]
    html["index.html<br/>หน้าแอปและมุมมองต่าง ๆ"]
    app["app.js<br/>สถานะ · คำนวณ · การทำงาน"]
    features["โมดูลรายฟีเจอร์<br/>นำเข้า · ปฏิทิน · แชร์ · AI"]
    storage["localStorage<br/>ข้อมูลโหมดเครื่อง"]
    firebase["Firebase Auth<br/>และ Firestore"]
    sw["Service worker<br/>แคชไฟล์แอป"]
    html --> app
    app --> features
    app --> storage
    app --> firebase
    sw -. แคชเฉพาะ app shell .-> html
  end

  subgraph server["Cloudflare Pages / Vercel Functions"]
    regApi["/api/buu/grades<br/>และ /api/buu/refresh"]
    aiApi["/api/ai/analyze"]
  end

  features --> regApi
  features --> aiApi
  regApi --> reg["BUU REG"]
  aiApi --> gemini["Google Gemini"]
```

### แหล่งเก็บข้อมูลและการเชื่อมต่อ

```mermaid
flowchart LR
  guest["โหมดไม่เข้าสู่ระบบ"] --> local["เก็บข้อมูลในเบราว์เซอร์"]
  account["เข้าสู่ระบบ Google"] --> auth["Firebase Authentication"]
  auth --> cloud["Firestore sync"]
  regInput["ข้อมูลสำหรับเชื่อม BUU REG"] --> regApi["API ฝั่งเซิร์ฟเวอร์"]
  regApi --> reg["BUU REG"]
  aiConsent["เลือกข้อมูลและยืนยันก่อนวิเคราะห์"] --> aiApi["/api/ai/analyze"]
  aiApi --> gemini["Gemini"]
```

## Cloudflare Pages (BUU REG และ Gemini)

Cloudflare Pages (`unigpa.pages.dev`) รองรับทั้ง BUU REG และ Gemini ผ่านโฟลเดอร์ `functions/`:

- **BUU REG:** `functions/api/buu/grades.js` และ `functions/api/buu/refresh.js` เรียก `server/buu-pages-http.mjs` (ใช้ Web Crypto API `crypto.subtle`) และ `server/buu-x1.mjs` (Web-standard `TextEncoder`/`btoa`) ตั้งค่า `REG_SESSION_KEY` (hex 64 ตัวอักษร) ใน Cloudflare Pages → Settings → Variables and Secrets เพื่อเปิดใช้การจำบัญชีอัปเดตอัตโนมัติ (หากไม่ตั้งค่า ยังสามารถเชื่อมต่อและนำเข้าเกรด/ปฏิทินได้ตามปกติ)
- **Gemini:** `functions/api/ai/analyze.js` เรียกโมดูล coach เดิมฝั่งเซิร์ฟเวอร์ ตั้งค่า `GOOGLE_GENERATIVE_AI_API_KEY` เป็น Secret, `GEMINI_MODEL` และ `GEMINI_ENABLE_SEARCH` เป็นตัวเลือก (เปิด Node.js compatibility สำหรับ runtime ถ้าต้องใช้ SDK) แล้ว deploy ใหม่ ตรวจ GET `/api/ai/analyze` ว่าได้ JSON `configured: true` ก่อนทดสอบด้วยข้อมูลจำลองและความยินยอมของผู้ใช้ โควตา/โมเดลขึ้นกับบัญชี Gemini; rate limit ใน Pages เป็นแบบต่อ Worker isolate ไม่ใช่โควตารวมข้ามทุกเครื่อง

## เริ่มต้นใช้งาน

### เปิดหน้าเว็บแบบ preview

แนะนำให้เปิดผ่าน HTTP แทนการดับเบิลคลิก `index.html` เพราะโมดูล JavaScript และ service worker ต้องทำงานในบริบทของเว็บเซิร์ฟเวอร์

```bash
python3 -m http.server 4173
```

จากนั้นเปิด <http://localhost:4173>

วิธีนี้เหมาะสำหรับดูหน้าเว็บและทดสอบการทำงานฝั่งเบราว์เซอร์ แต่ API ของ BUU REG และ Gemini ต้องรันผ่าน Cloudflare Pages Functions หรือ Vercel Functions

### ติดตั้ง dependency และรันทดสอบ

ใช้ Node.js รุ่น `24.x` ตามที่กำหนดใน [package.json](./package.json)

```bash
npm ci
npm test
```

ชุดทดสอบรวม scenario planner, การตรวจ stylesheet และ PWA cache, การคำนวณ GPA การนำเข้าและตรวจข้อมูล การแยกข้อมูลบัญชี การแชร์ผล และกรณีสำคัญของการซิงก์

### ทดสอบหน้าจอด้วยข้อมูลจำลอง (เพิ่มเติม)

ติดตั้ง Playwright ในสภาพแวดล้อมทดสอบแยกต่างหาก และเปิด static server ที่พอร์ต 8856:

```bash
npm install --no-save --package-lock=false playwright
npx playwright install chromium
# ในอีก terminal: python3 -m http.server 8856
node tests/browser-access.cjs
node tests/browser-zaki-dock.cjs
```

การทดสอบนี้จำลอง Firebase Auth popup และใช้ข้อมูล Guest ตัวอย่างเท่านั้น ไม่เชื่อมบัญชีบุคคลจริง ภาพผลลัพธ์อยู่ใน `evidence/` (ไม่ commit อัตโนมัติ)

### Mobile navigation: Liquid Glass

หน้าจอขนาดไม่เกิน 900px ใช้ [Zaki Sheriff Liquid Glass](https://www.npmjs.com/package/@zakisheriff/liquid-glass) (GlassNav 5.0.1, MIT) แบบโหลดเมื่อจำเป็น พร้อมการลากเลือกเมนูและการเปลี่ยนสถานะจาก WebGL. ระบบนำทางและการยืนยันแบบร่างเดิมยังทำงานผ่านปุ่มเดิม หากโหลดไม่ได้ ใช้การตั้งค่าลด motion/transparency หรือเปิดซ่อนเกรด จะใช้แถบเดิมแทน ส่วน desktop ไม่โหลด React หรือ WebGL สำหรับแถบนี้

ดูวิธี build และข้อจำกัดใน [tools/zaki-dock/README.md](./tools/zaki-dock/README.md).

### รัน API ในเครื่อง

โปรเจกต์ใช้ Vercel Functions ในโฟลเดอร์ [api/](./api/) หากติดตั้ง Vercel CLI และตั้งค่าตัวแปรแวดล้อมแล้ว สามารถใช้:

```bash
npx vercel dev
```

เมื่อมีการเรียก API ในโหมด local ให้ใช้ URL ที่ Vercel CLI แสดง แทน static server ด้านบน

## การ deploy และตั้งค่าบริการเสริม

สามารถ deploy ไฟล์หน้าเว็บและ API Functions ไปยัง Vercel ได้ โดยตั้งค่าความลับใน Environment Variables ของโปรเจกต์ ห้ามใส่ API key หรือ secret ลงใน `app.js`, HTML หรือไฟล์ที่ส่งไปยังเบราว์เซอร์

| ตัวแปร | จำเป็นเมื่อ | รายละเอียด |
| --- | --- | --- |
| `GOOGLE_GENERATIVE_AI_API_KEY` | เปิดใช้ผู้ช่วยวางแผนกับบลูด้า | API key สำหรับเรียก Google Gemini; หากไม่ตั้งค่า API จะตอบสถานะว่ายังไม่เปิดใช้งาน |
| `GEMINI_MODEL` | ต้องการเปลี่ยนโมเดล | ไม่บังคับ; ค่าเริ่มต้นในโค้ดคือ `gemini-3.6-flash` |
| `GEMINI_ENABLE_SEARCH` | เปิดใช้การค้นเว็บในคำแนะนำ | ไม่บังคับ; ต้องกำหนดเป็น `true` จึงเปิดให้ใช้ |
| `REG_SESSION_KEY` | ต้องการจำการเชื่อมต่อ BUU REG | ไม่บังคับ; ใช้ secret แบบ hexadecimal 64 ตัวอักษรสำหรับเข้ารหัสเซสชันที่จำไว้ |

สร้างค่า `REG_SESSION_KEY` ได้ด้วย:

```bash
openssl rand -hex 32
```

เก็บค่าที่ได้ไว้ใน Environment Variables ของ hosting เท่านั้น หากไม่ได้ตั้งค่านี้ การดึงข้อมูล REG อาจยังทำได้ แต่ระบบจะไม่สามารถจำเซสชันเพื่ออัปเดตอัตโนมัติได้

การเข้าสู่ระบบและซิงก์ข้อมูลใช้ Firebase Authentication และ Cloud Firestore หาก deploy บน Cloudflare Pages ให้เพิ่ม `unigpa.pages.dev` ใน Firebase Authentication > Settings > Authorized domains และเพิ่ม `https://unigpa.pages.dev` ใน Authorized JavaScript origins ของ Google OAuth Web Client รวมถึง redirect URI `https://unigpa.pages.dev/__/auth/handler` จากนั้น deploy Cloudflare Pages Functions ใน `functions/` เพื่อ proxy เส้นทาง Firebase Auth ไปยัง `ude-63c04.firebaseapp.com` ก่อนเปิดให้ใช้งานจริง หากหน้าแอปยังให้บริการจาก Vercel, CSP ใน `vercel.json` อนุญาต auth iframe บนโดเมน Pages แล้ว

## API ที่หน้าเว็บเรียกใช้

| Method | Endpoint | หน้าที่ |
| --- | --- | --- |
| `POST` | `/api/buu/grades` | เชื่อมต่อ BUU REG และดึงรายวิชา เกรด หรือปฏิทิน |
| `POST` | `/api/buu/refresh` | อัปเดตข้อมูลจากเซสชัน REG ที่เชื่อมต่อไว้ |
| `GET` | `/api/ai/analyze` | ตรวจสอบว่าสถานะผู้ช่วย AI และการค้นเว็บพร้อมใช้งานหรือไม่ |
| `POST` | `/api/ai/analyze` | สร้างคำแนะนำการเรียนจากข้อมูลที่ผู้ใช้เลือกและยินยอมส่งวิเคราะห์ |

## ความเป็นส่วนตัวและการใช้งานออฟไลน์

- **โหมดเครื่อง:** ข้อมูลนักศึกษาเก็บในพื้นที่จัดเก็บของเบราว์เซอร์บนอุปกรณ์นั้น
- **โหมดบัญชี:** เมื่อเข้าสู่ระบบ Google ข้อมูลแอปสามารถซิงก์ผ่าน Firebase/Firestore
- **BUU REG:** รหัสผ่านส่งไปยัง API ผ่านคำขอเพื่อเชื่อมต่อ ไม่เก็บไว้ใน `localStorage`; หากเลือกให้จำการเชื่อมต่อ เซสชันจะถูกเข้ารหัสและเก็บใน secure, HttpOnly cookie ฝั่งเบราว์เซอร์
- **Assistant:** แปลข้อความในเครื่อง ไม่เรียกบริการ AI; ประวัติที่ยืนยันเป็นส่วนหนึ่งของข้อมูลบัญชีและไฟล์สำรอง JSON ส่วนโหมดซ่อนเกรดจะปิดหน้าแชต
- **ผู้ช่วย AI:** ส่งเฉพาะข้อมูลที่เลือกเพื่อวิเคราะห์เมื่อผู้ใช้เริ่มใช้งานและให้ความยินยอม คำขอไปยัง Gemini ผ่าน API ฝั่งเซิร์ฟเวอร์
- **PWA:** service worker แคชไฟล์ shell และ asset สาธารณะของแอป ส่วน API ต้องเชื่อมต่อเครือข่ายและไม่ถูกแคช

ควรสำรองข้อมูลก่อนล้างข้อมูลเบราว์เซอร์ เปลี่ยนอุปกรณ์ หรือออกจากบัญชีที่ใช้ซิงก์

## โครงสร้างโปรเจกต์

```text
.
├── index.html                 # shell, login, มุมมอง และหน้าต่างต่าง ๆ
├── app.js                     # routing, state, การคำนวณ และ event handlers
├── design-system.css          # tokens, theme, typography และ controls
├── access.css                 # login และ GPA planner UI
├── gpa-planner.js             # คำนวณแผนเกรดแบบถ่วงหน่วยกิต
├── legacy-base.css            # โครงสร้างเดิมและ print compatibility
├── legacy-features.css        # REG, AI และ PIN รุ่นเดิม
├── legacy-layout.css          # layout เดิม, responsive และ PWA
├── draft-recovery.js          # แบบร่างในเครื่อง แยกตามบัญชี/แท็บ
├── archive/template/legacy-css/ # สำเนา CSS ต้นฉบับ
├── buu-import.js              # นำเข้าและตรวจข้อมูลจาก REG
├── buu-sync.js                # จัดการข้อมูลซิงก์จาก REG
├── buu-calendar.js            # ปรับรูปแบบกำหนดการ
├── calendar-export.js         # ส่งออกปฏิทิน
├── grade-share.js             # สร้างและตรวจข้อมูลแชร์ผล
├── ai-context.js              # เตรียมบริบทที่เลือกสำหรับ AI
├── ai-history.js              # ประวัติคำแนะนำ
├── functions/
│   ├── api/ai/analyze.js      # Cloudflare Pages AI endpoint
│   ├── api/buu/grades.js      # Cloudflare Pages BUU REG connect/import
│   ├── api/buu/refresh.js     # Cloudflare Pages BUU REG refresh
│   └── __/auth/[[path]].js    # Firebase Auth proxy
├── api/
│   ├── ai/analyze.js          # Vercel API ผู้ช่วย AI
│   └── buu/
│       ├── grades.js          # Vercel เชื่อมต่อและดึงข้อมูล REG
│       └── refresh.js         # Vercel อัปเดต REG
├── server/                    # clients, parsers, Web-standard handlers และบริการฝั่ง server
├── assets/                    # ภาพประกอบและไอคอนปัจจุบัน
├── archive/template/          # เทมเพลตเก่า (ไม่ใช่ runtime)
├── tests/                     # regression และ backend tests
├── manifest.webmanifest       # metadata สำหรับติดตั้งเป็น PWA
├── unigrade-sw.js             # cache shell และไฟล์สาธารณะ
└── vercel.json                # headers และการตั้งค่า serverless functions
```

## เมื่อพบปัญหา

| อาการ | จุดตรวจสอบ |
| --- | --- |
| เปิดหน้าได้แต่ REG หรือ AI ใช้ไม่ได้ | ใช้ backend ที่มี API routes (Gemini รองรับ Cloudflare Pages Functions); static server อย่างเดียวไม่มี API routes |
| ผู้ช่วย AI แจ้งว่ายังไม่พร้อม | ตรวจ `GOOGLE_GENERATIVE_AI_API_KEY` ใน environment ฝั่ง server |
| อัปเดต REG อัตโนมัติไม่ได้ | ตรวจ `REG_SESSION_KEY` และสถานะการเชื่อมต่อ REG; หากเซสชันหมดอายุให้เชื่อมต่อใหม่ |
| หน้าเว็บยังใช้ไฟล์เก่าหลัง deploy | service worker อาจมี shell รุ่นก่อนหน้า; ปิดและเปิดแอปใหม่หรืออัปเดตเว็บแอป |
| Google sign-in หรือซิงก์ไม่ทำงาน | ตรวจ Firebase config, authorized domains และ Firestore rules |

## ข้อควรรู้

UniGrade เป็นเครื่องมือช่วยบันทึกและวางแผนส่วนตัว ความถูกต้องของผลคำนวณขึ้นอยู่กับคะแนน น้ำหนัก หน่วยกิต และเกณฑ์เกรดที่กรอก ควรตรวจสอบผลการเรียน กำหนดส่ง และกำหนดการสำคัญกับประกาศจากมหาวิทยาลัยหรือผู้สอนเสมอ
