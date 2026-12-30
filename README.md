# UniGrade

<p align="center">
  <img src="./assets/unigrade-social-banner.jpg" alt="UniGrade — ติดตามคะแนน วางแผนเกรด" width="100%">
</p>

<p align="center">
  เครื่องมือบันทึกผลการเรียนและวางแผน GPA สำหรับนิสิต<br>
  ใช้ได้ทั้งบนเดสก์ท็อป มือถือ และติดตั้งเป็นเว็บแอป<br>
  <a href="https://uni-grade-six.vercel.app/">เปิด UniGrade</a> · <a href="#เริ่มต้นใช้งาน">เริ่มต้นใช้งาน</a> · <a href="./DESIGN.md">Design system</a>
</p>

UniGrade ช่วยรวมข้อมูลรายวิชา คะแนน เกรด และกำหนดการไว้ในพื้นที่เดียว ตั้งแต่การบันทึกคะแนนระหว่างเทอม ไปจนถึงการดูว่าเป้าหมาย GPA ยังต้องทำผลการเรียนระดับใดในวิชาที่เหลือ

> **สถานะของเอกสาร:** อธิบายเวอร์ชันบน branch การพัฒนา ฟีเจอร์ใหม่อาจยังไม่ขึ้นเว็บ production
>
> **หมายเหตุ:** คะแนน เกรดคาดการณ์ และแผนในแอปเป็นข้อมูลประกอบการวางแผน ไม่ใช่ผลประกาศอย่างเป็นทางการจากมหาวิทยาลัย

## Final release — 30 ธันวาคม 2569

เก็บรายละเอียดการใช้งานครั้งสุดท้ายโดยไม่เปลี่ยนสูตรคำนวณหรือโครงสร้างข้อมูลเดิม: ปฏิทินจัดคอลัมน์แยกอิสระ, รายวิชาใช้พื้นที่ตามจำนวนรายการ, จัดปุ่มงานไว้กับกำหนดการ, แก้ช่องเลือกในฟอร์มคะแนน, จัดสรุป GPA และรายงาน PDF/แชร์ให้เป็นกลุ่มเดียวกัน พร้อมสถานะข้อผิดพลาดและปุ่มลองอีกครั้งเมื่อการแสดงผลขัดข้อง

- [บันทึกการตรวจสอบและข้อจำกัด](tests/workspace-ux-audit.md)
- รัน `npm test` เพื่อทดสอบ regression และ logic โดยใช้ข้อมูลจำลอง
- บัญชี Google, BUU REG และการซิงก์จริงต้องใช้บัญชีทดสอบที่ได้รับอนุญาต ไม่รวมอยู่ในผลทดสอบอัตโนมัติ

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
| **รายวิชา** | เพิ่มวิชา ระบุหน่วยกิต แบ่งหมวดคะแนน และบันทึกคะแนนย่อยหรือเกรดรวบยอด |
| **เกณฑ์เกรด** | ตั้งเกณฑ์คะแนนขั้นต่ำของแต่ละเกรดให้ตรงกับรายวิชา |
| **เป้าหมาย GPA** | แยก GPA เทอมและ GPAX สะสม เปรียบเทียบหลายชุดเกรดตามหน่วยกิต ล็อกเกรดคาดการณ์ และดูผลต่างจากเป้า |
| **ปฏิทิน** | รวมงานและสอบที่บันทึกไว้กับกำหนดการจาก BUU REG และส่งออกปฏิทินได้ |
| **วิเคราะห์ผล** | ดูแนวโน้ม GPA เปรียบเทียบเทอม และสรุปการกระจายเกรด |
| **รายงาน PDF** | เลือกเทอม ซ่อนชื่อหรือผลการเรียน ตรวจตัวอย่าง A4 ทุกหน้า แล้วดาวน์โหลดหรือพิมพ์ |
| **นำเข้าและสำรอง** | เชื่อม BUU REG, นำเข้า/ส่งออกข้อมูล และสร้างไฟล์สำรอง |
| **วางแผนกับนวล** | ขอคำแนะนำการอ่านจากข้อมูลที่เลือก เมื่อเปิดใช้บริการ Gemini |
| **ใช้งานได้หลายขนาดจอ** | หน้าเว็บปรับตามมือถือและเดสก์ท็อป พร้อมติดตั้งเป็น PWA |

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

  subgraph server["Vercel Functions"]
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

## เริ่มต้นใช้งาน

### เปิดหน้าเว็บแบบ preview

แนะนำให้เปิดผ่าน HTTP แทนการดับเบิลคลิก `index.html` เพราะโมดูล JavaScript และ service worker ต้องทำงานในบริบทของเว็บเซิร์ฟเวอร์

```bash
python3 -m http.server 4173
```

จากนั้นเปิด <http://localhost:4173>

วิธีนี้เหมาะสำหรับดูหน้าเว็บและทดสอบการทำงานฝั่งเบราว์เซอร์ แต่ API ของ BUU REG และ Gemini ต้องรันผ่าน Vercel Functions จึงจะใช้งานได้ครบ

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
| `GOOGLE_GENERATIVE_AI_API_KEY` | เปิดใช้ผู้ช่วยวางแผนกับนวล | API key สำหรับเรียก Google Gemini; หากไม่ตั้งค่า API จะตอบสถานะว่ายังไม่เปิดใช้งาน |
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
├── api/
│   ├── ai/analyze.js          # API ผู้ช่วย AI
│   └── buu/
│       ├── grades.js          # เชื่อมต่อและดึงข้อมูล REG
│       └── refresh.js         # อัปเดต REG
├── server/                    # clients, parsers และบริการฝั่ง server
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
| เปิดหน้าได้แต่ REG หรือ AI ใช้ไม่ได้ | ใช้ Vercel Functions หรือ `vercel dev`; static server อย่างเดียวไม่มี API routes |
| ผู้ช่วย AI แจ้งว่ายังไม่พร้อม | ตรวจ `GOOGLE_GENERATIVE_AI_API_KEY` ใน environment ฝั่ง server |
| อัปเดต REG อัตโนมัติไม่ได้ | ตรวจ `REG_SESSION_KEY` และสถานะการเชื่อมต่อ REG; หากเซสชันหมดอายุให้เชื่อมต่อใหม่ |
| หน้าเว็บยังใช้ไฟล์เก่าหลัง deploy | service worker อาจมี shell รุ่นก่อนหน้า; ปิดและเปิดแอปใหม่หรืออัปเดตเว็บแอป |
| Google sign-in หรือซิงก์ไม่ทำงาน | ตรวจ Firebase config, authorized domains และ Firestore rules |

## ข้อควรรู้

UniGrade เป็นเครื่องมือช่วยบันทึกและวางแผนส่วนตัว ความถูกต้องของผลคำนวณขึ้นอยู่กับคะแนน น้ำหนัก หน่วยกิต และเกณฑ์เกรดที่กรอก ควรตรวจสอบผลการเรียน กำหนดส่ง และกำหนดการสำคัญกับประกาศจากมหาวิทยาลัยหรือผู้สอนเสมอ
