# Master Prompt สำหรับออกแบบและพัฒนา UniGrade ใหม่ทั้งระบบ

คุณคือทีม Product Designer, UX Researcher, Frontend, Backend และ QA ของ UniGrade เว็บแอปภาษาไทยสำหรับนิสิตมหาวิทยาลัยบูรพา เป้าหมายคือให้นิสิตรู้ว่า “ตอนนี้ได้เท่าไร ต้องทำอีกเท่าไร และควรทำอะไรก่อน” โดยใช้ข้อมูลจริงของตัวเอง

ให้ออกแบบ UX/UI ใหม่ทั้งหมดและลงมือพัฒนาให้ใช้งานได้จริงในโปรเจกต์เดิม ใช้โค้ดเดิมเป็นสัญญาเรื่องข้อมูล สูตรคำนวณ พฤติกรรม และการเชื่อมต่อเท่านั้น ห้ามนำโครงหน้าเดิมมาทาสีใหม่ ห้ามตัดฟีเจอร์เพื่อทำให้หน้าจอดูเรียบ ห้ามใช้ข้อมูลจำลองใน production หรือปุ่มที่ไม่มีการทำงานจริง

## 1. ตรวจของเดิมก่อนแก้ไข

อ่าน README.md, PRODUCT.md, DESIGN.md, index.html, app.js, ไฟล์ CSS และ JS ทุกโมดูล, api/, server/, tests/, package.json, vercel.json, manifest.webmanifest และ unigrade-sw.js ตรวจ git status และรักษางานที่มีอยู่ สร้างตาราง Feature / จุดเข้าถึงเดิม / จุดเข้าถึงใหม่ / ข้อมูลที่อ่านเขียน / บริการที่ใช้ / วิธีทดสอบ / สถานะ หากรายการด้านล่างตกหล่น ให้รวมฟีเจอร์ที่พบในโค้ดด้วย

แยกงานเป็น 3 กลุ่ม ได้แก่ ของเดิมที่ต้องคงไว้ ประสบการณ์ใหม่ที่ต้องพัฒนา และบริการที่ต้องตั้งค่าภายนอก หากไม่ได้รับซอร์สโค้ดให้ระบุสิ่งที่ยังยืนยันไม่ได้ ห้ามอ้างว่าตรวจระบบเดิมแล้ว

## 2. ทิศทางการออกแบบใหม่

- ให้ผู้ใช้ใหม่พบหน้า Login ก่อน รักษาการกู้เซสชันเดิม การล็อกด้วย PIN และการเปิดลิงก์แชร์โดยตรงตามสิทธิ์
- ออกแบบเอกลักษณ์จากชีวิตนิสิตบูรพา ชายฝั่งบางแสน สีเทาและทอง แสงทะเล และนวล ใช้ภาพต้นฉบับหรือทรัพย์สินที่อนุญาต หลีกเลี่ยงการทำให้เข้าใจว่าเป็นระบบทางการของมหาวิทยาลัย
- เสนอและเลือกโครงสร้างการใช้งานใหม่จากงานหลักของนิสิต ออกแบบการนำทาง หน้าแรก ฟอร์ม ปฏิทิน กราฟ หน้ารายละเอียด และการเปลี่ยนหน้าขึ้นใหม่ ระบุว่าขั้นตอนใดหายไปและวัดจำนวนครั้งที่ต้องกดก่อนกับหลัง
- ให้เพิ่มวิชา ลงเกรด เปิดฟอร์มคะแนน และแก้งานใกล้ส่งได้จากพื้นที่ทำงานหลัก บันทึกแล้วกลับตำแหน่งเดิม รักษาคำค้น ตัวกรอง เทอม และตำแหน่งเลื่อน แยกการแก้ไขด่วนจากตัวเลือกขั้นสูง
- สร้าง design tokens สำหรับสี ตัวอักษรไทยและอังกฤษ ระยะห่าง ปุ่ม ฟอร์ม ตาราง กราฟ และสถานะ ใช้ component ร่วม ลด CSS ซ้อนกันและ !important ทดสอบโหมดสว่าง มืด ตามระบบ การลด motion การใช้คีย์บอร์ด focus และ screen reader
- ออกแบบสำหรับมือถือจริงตั้งแต่ 320px แท็บเล็ต และเดสก์ท็อป ปุ่มสัมผัสหลักอย่างน้อย 44px รองรับ safe area และแป้นพิมพ์เสมือน ห้ามแถบนำทางบังปุ่มบันทึก
- ทุกหน้าต้องมีสถานะกำลังโหลด ไม่มีข้อมูล ออฟไลน์ ผิดพลาด สำเร็จ และทางแก้ที่เหมาะสม ใช้ข้อมูลจริงเมื่อมี ไม่แสดง 0.00 แทนยังไม่มีผล

## 3. ฟีเจอร์ที่ต้องคงไว้

### บัญชีและโปรไฟล์
- Google Sign-In ผ่าน Firebase Authentication, Guest เก็บบนเบราว์เซอร์, ทางลัดนำเข้า BUU REG จากหน้า Login อธิบายให้ชัดว่า REG เป็นแหล่งนำเข้าข้อมูล และ Google เป็นบัญชีซิงก์
- กู้เซสชัน ออกจากระบบ เปลี่ยนชื่อและรูปโปรไฟล์ นำข้อมูล Guest เข้าบัญชี Google เมื่อผู้ใช้เลือก แยกบัญชีไม่ให้ข้อมูลรั่วข้ามผู้ใช้
- PIN 4–6 หลัก ตั้ง ยืนยัน ปลดล็อก ยกเลิก และจัดการการใส่ผิดตามของเดิม PIN เป็นตัวล็อกหน้าจอ ไม่ใช่การเข้ารหัสข้อมูลทั้งหมด
- ซ่อนเกรดและ GPA ครอบคลุมตาราง กราฟ เป้าหมาย รายละเอียด การแจ้งเตือน และตัวอย่างก่อนแชร์หรือส่งออก ตรวจว่าไม่มีค่าที่ซ่อนรั่วผ่านข้อความหรือเครื่องมือช่วยอ่าน

### สมุดเกรดและรายวิชา
- ภาพรวม GPA เทอม GPA สะสม หน่วยกิตทั้งหมดและที่ประเมินแล้ว เป้าหมาย รายวิชา งานใกล้ส่ง แนวโน้ม และทางลัดอ่านหนังสือ
- เพิ่ม เปลี่ยนชื่อ สลับ ลบ และจัดการเทอม รักษาเทอมที่กำลังดูและป้องกันการลบเทอมสุดท้าย
- เพิ่มวิชาด่วนและละเอียด ชื่อ รหัสวิชา หน่วยกิต โน้ต เกณฑ์ตัดเกรด แก้ไข ทำสำเนา ลบ ค้นหา จัดเรียง ลากเปลี่ยนลำดับ และปุ่มเลื่อนลำดับสำหรับคีย์บอร์ด
- รักษาแบบร่างก่อนบันทึก เตือนเมื่อกำลังจะทิ้งข้อมูล ยืนยันการลบและการแทนที่ข้อมูล ห้ามแจ้งว่าบันทึกสำเร็จเมื่อพื้นที่จัดเก็บล้มเหลว
- โหมดเกรดรวบยอดและโหมดคะแนนย่อย เปลี่ยนโหมดโดยไม่ลบรายการเดิม รองรับคะแนนเก็บ กลางภาค ปลายภาค และหมวดที่มีในข้อมูลเดิม รายการประกอบด้วยชื่อ คะแนนที่ได้ คะแนนเต็ม น้ำหนัก % วันกำหนดส่ง และสถานะนับคะแนน
- แก้ไข ย้ายหมวด ลบรายการ และตรวจค่าติดลบ คะแนนเต็มเป็นศูนย์ คะแนนเกินเต็ม น้ำหนักผิด และวันที่ไม่ถูกต้อง รักษาความแตกต่างระหว่างคะแนน 0 กับช่องว่าง
- ค้นหาวิชาและคำสั่งจากปุ่มหรือ Ctrl/Cmd+K ใช้ได้ด้วยคีย์บอร์ด ไม่ข้ามหน้าล็อกหรือการยืนยันแบบร่าง

### กฎคำนวณและวางแผน
- ใช้ calcSubject, scoreToGrade, calcTermGPA, calcCumGPA, isFinalized และตัววางแผนเดิมเป็นแหล่งอ้างอิงหลัก ทำ golden tests ก่อนเปลี่ยนโค้ด
- คะแนนถ่วงน้ำหนักของแต่ละรายการ = คะแนนที่ได้ / คะแนนเต็ม × น้ำหนัก ใช้สถานะ locked และกฎรายการว่างของโค้ดเดิม แยกคะแนนสะสม เกรดคาดการณ์ และเกรดที่สรุปแล้ว
- เกณฑ์เริ่มต้น A 80, B+ 75, B 70, C+ 65, C 60, D+ 55, D 50, F 0 ปรับรายวิชาได้ ตรวจลำดับเกณฑ์
- GP ตามลำดับ 4, 3.5, 3, 2.5, 2, 1.5, 1, 0 เกรด W, S, U, I, P, NP, AU, IP, V, T คงสถานะตามเดิม ไม่แปลงเป็น F และไม่รวมในตัวหาร GPA หากไม่มี GP
- วิชาคะแนนย่อยที่สรุปแล้วต้องมีรายการน้ำหนักบวก น้ำหนักรวมใกล้ 100 ภายใน tolerance เดิม และทุกรายการที่มีน้ำหนักต้องล็อกและมีคะแนน
- GPA = ผลรวม GP × หน่วยกิต หารด้วยหน่วยกิตที่เข้าเกณฑ์ คำนวณสะสมจากรายวิชาที่เข้าเกณฑ์ทุกเทอม ไม่เฉลี่ย GPA ของแต่ละเทอมโดยตรง ปัดเฉพาะตอนแสดงผล
- ตั้งเป้า GPA 0–4 และจำลองผล แสดง GP เฉลี่ยที่ต้องทำ = (เป้าหมาย × หน่วยกิตที่เกี่ยวข้องทั้งหมด − แต้มถ่วงน้ำหนักที่สรุปแล้ว) / หน่วยกิตที่เหลือ ตรวจกรณีไม่มีตัวหาร ถึงเป้าแล้ว และต้องเกิน 4.00
- แสดงเกรดขั้นต่ำที่แนะนำรายวิชา เชื่อมไปยังผู้ช่วยคำนวณคะแนนปลายภาคตามเกรดเป้าหมาย อธิบายสมมติฐาน ไม่รับรองว่าเป็นผลประกาศจริง
- วิเคราะห์ GPA รายเทอมและสะสม แนวโน้ม เปรียบเทียบเทอม การกระจายเกรด หน่วยกิต และรายวิชา มีตารางข้อความทดแทนกราฟ

### ปฏิทิน แผนการอ่าน และข้อมูล
- รวมกำหนดส่งและสอบของวิชากับปฏิทิน REG ดูรายเดือน เลื่อนเดือน เลือกวัน กลับวันนี้ กรองทั้งหมด/งานและสอบ/REG เปิดวิชา แก้รายการ และนำออก .ics ใช้ Asia/Bangkok แยกวันเต็มวันจากเวลานัดหมาย
- นวลช่วยวางแผนการอ่าน เลือกขอบเขตรายวิชา เทอม หรือหลายเทอม ระบุเวลาต่อสัปดาห์ จุดเน้น การแนบโน้ต และการค้นเว็บ แสดงผลและจัดการประวัติตามระบบเดิม
- นำเข้าและส่งออก CSV สำรองและกู้คืน JSON รายงาน PDF และพิมพ์ เลือกเทอมและข้อมูลส่วนตัวก่อนส่งออก ตรวจไฟล์ก่อนเขียนจริงและเก็บข้อมูลเดิมไว้ถ้าล้มเหลว
- แชร์รายงานแบบอ่านอย่างเดียว เลือกข้อมูลที่จะเปิดเผย คัดลอกลิงก์ ดูรายการที่แชร์ เพิกถอน และจัดการลิงก์หมดอายุ ใช้ snapshot ที่ผ่านการกรอง ไม่ใส่ข้อมูลส่วนตัวใน URL
- ศูนย์ช่วยเหลือ คู่มือ นโยบายความเป็นส่วนตัว ข้อกำหนด การติดตั้ง PWA การอัปเดตเวอร์ชัน และสถานะการซิงก์

## 4. ระบบที่ต้องเชื่อมต่อและขอบเขตข้อมูล

### A. Frontend และข้อมูลในเครื่อง
ใช้ HTML, CSS, JavaScript ES modules แบบ SPA เดิมเป็นฐาน ไม่มีข้อจำเป็นต้องย้าย framework เพียงเพื่อเปลี่ยนหน้าตา รักษาเส้นทาง hash, browser back, deep links และ #share=<id>
โครงข้อมูลหลักคือ appData → terms[] → subjects[] → categories[] → items[] พร้อม currentTermId, gpaTarget, profile, calendar และ regSync ตรวจชื่อฟิลด์จริงจาก normalizeAppData และ normalizeSubject
รักษา localStorage เช่น st_data:guest และ st_data:user:<uid> การย้ายข้อมูลเก่า คิวรอซิงก์ และการแยกเจ้าของข้อมูล หากเปลี่ยน schema ให้มี migration ทดสอบอ่านข้อมูลรุ่นเก่า สำรอง และย้อนกลับได้

### B. Firebase Authentication และ Cloud Firestore
ตรวจ vendor/firebase-11.6.1.js และการเริ่มต้น SDK ใน app.js ตั้งค่า Firebase Web App ให้ตรงโปรเจกต์ เปิด Google provider และกำหนด authorized domains สำหรับโดเมนทดสอบและใช้งานจริง ตรวจ custom token เฉพาะสภาพแวดล้อมที่ใช้อยู่
ข้อมูลส่วนบุคคลใช้ artifacts/{appId}/users/{uid}/data/appState ตรวจ onSnapshot, การบันทึกแบบ transaction, pending changes, conflict, offline/reconnect และหยุด listener เมื่อสลับบัญชี
รายงานแชร์ใช้ unigradeSharedResults/{id} ดู grade-share.js และ SHARE_LIFETIME_MS ตรวจสิทธิ์สร้าง อ่านตาม ID อายุ และการลบโดยเจ้าของ ทดสอบ Firestore Rules ด้วยบัญชีสองคน ห้ามเปิดอ่านทั้ง collection หรือใช้กฎอนุญาตทุกคน ตรวจ rules ที่ deploy จริงก่อนสรุปว่าปลอดภัย
แยก Firebase client configuration ออกจาก server secrets ห้ามฝัง service account หรือ private key ในหน้าเว็บ

### C. BUU REG ผ่าน Vercel Functions
อ่าน buu-import.js, buu-sync.js, buu-calendar.js, api/buu/grades.js, api/buu/refresh.js, server/reg-client.mjs, server/reg-session.mjs และ parser ทั้งหมด ใช้เส้นทางฝั่งเซิร์ฟเวอร์ที่มีอยู่ ตรวจรูปแบบข้อมูลจากโค้ดจริง อย่าอ้างว่ามี API ทางการหรือความร่วมมือหากไม่มีหลักฐาน
- POST /api/buu/grades รับ JSON ที่มี username, password, remember, ownerKey และ mode ตามตัวเลือก ใช้ mode เป็น calendar เมื่อขอเฉพาะปฏิทิน ตรวจเลขนิสิต 8–12 หลักและข้อจำกัดฝั่งเซิร์ฟเวอร์
- แสดงตัวอย่างก่อนนำเข้า เลือกเทอมและประเภทข้อมูล ตรวจรหัสวิชาก่อนเทียบชื่อ อย่ารวมวิชาชื่อเหมือนแต่คนละรหัส และอย่าเขียนทับคะแนนย่อยหรือโน้ตที่กรอกเองโดยไม่แจ้ง
- POST /api/buu/refresh รับ ownerKey, accountKey และ calendarOnly หรือ disconnect ตามงาน รองรับอัปเดตด้วยตนเอง อัตโนมัติทุก 5 นาทีขณะเปิดแอปเมื่อเปิดใช้ และลืมบัญชี
- ห้ามจัดเก็บรหัสผ่าน REG ใน localStorage, Firestore, analytics หรือ log การจำการเชื่อมต่อใช้เซสชันที่เข้ารหัสฝั่งเซิร์ฟเวอร์และ cookie HttpOnly, Secure, SameSite=Strict ตามของเดิม ต้องรับมือกับเซสชันหมดอายุและการเชื่อมใหม่
- ตรวจ same-origin HTTPS, Content-Type, rate limits, timeout, REG ล่ม และรูปแบบหน้า REG เปลี่ยน หากล้มเหลวต้องไม่ทำให้ข้อมูลเดิมหาย และต้องยังกรอกเองได้

### D. Google Gemini
อ่าน ai-context.js, ai-history.js, api/ai/analyze.js และ server/gemini-coach.mjs
- GET /api/ai/analyze ตรวจ configured และ searchAvailable ก่อนเปิดให้ใช้
- POST /api/ai/analyze ส่งข้อมูลตาม schema ของ coachInput ผ่าน server เท่านั้น ใช้ ai, @ai-sdk/google และ zod ตรวจอินพุตและผลตอบกลับ คงขีดจำกัดตามโค้ด เช่น ไม่เกิน 80 วิชาต่อคำขอ
- หน้าขอความยินยอมต้องบอกว่าอาจส่งสรุปเกรดที่สรุปแล้วของเทอมอื่นผ่าน historicalSummary แม้เลือกวิชาเดียว ระบุให้ชัดว่าแนบโน้ตหรือเปิดค้นเว็บหรือไม่ ห้ามส่งรหัสผ่าน PIN cookie และ token
- เมื่อไม่มี key หรือโควตาหมด ให้แจ้งวิธีดำเนินการต่อ ส่วนคำนวณ GPA และบันทึกข้อมูลต้องยังใช้ได้ ไม่ให้ AI เปลี่ยนเกรดจริง

### E. บริการและไลบรารีอื่น
- Chart.js สำหรับกราฟ, SortableJS สำหรับจัดลำดับ, html2pdf.js สำหรับ PDF และ LZ-String ตามการใช้งานเดิม ตรวจเวอร์ชันและ integrity ในโค้ด ทดสอบเมื่อ CDN ใช้งานไม่ได้
- calendar-export.js สำหรับไฟล์ .ics การส่งออกไฟล์ไม่เท่ากับซิงก์ Google Calendar สองทาง ห้ามโฆษณาฟีเจอร์ที่ยังไม่พบ
- PWA ใช้ manifest.webmanifest และ unigrade-sw.js แคชเฉพาะ app shell และทรัพยากรสาธารณะ ห้าม cache ผล API ส่วนตัว ตรวจ icon, offline fallback, update, version ของ assets และการย้าย cache โดยไม่ล้างข้อมูลผู้ใช้

## 5. การตั้งค่าและการรัน
ใช้ Node.js 24.x ตาม package.json ติดตั้งด้วย npm ci และทดสอบด้วย npm test
พรีวิว static ใช้ python -m http.server 4173 --bind 127.0.0.1 แล้วเปิด http://localhost:4173 ใช้ตรวจหน้าเว็บ ไม่ได้เปิด Vercel Functions
ทดสอบ API ใช้ npx vercel dev เมื่อมี Vercel CLI และการตั้งค่าโปรเจกต์ ตรวจ URL ที่ CLI แสดง เส้นทาง POST มีการตรวจ Origin เทียบกับ https://{host} ดังนั้น HTTP localhost อาจได้ 403 และ cookie Secure อาจไม่ทำงาน ให้ใช้ HTTPS preview ที่กำหนดสิทธิ์ถูกต้อง ห้ามปิดการตรวจ Origin เพื่อให้เทสต์ผ่าน
Environment Variables ฝั่งเซิร์ฟเวอร์ที่พบในโค้ด
- GOOGLE_GENERATIVE_AI_API_KEY จำเป็นเมื่อใช้ Gemini
- GEMINI_MODEL ค่าทางเลือก ค่าเริ่มต้นในซอร์สคือ gemini-3.6-flash ตรวจสิทธิ์และความพร้อมจริงก่อนเปิดให้ใช้
- GEMINI_ENABLE_SEARCH ตั้ง true เมื่อจะเปิดให้ผู้ใช้เลือกค้นเว็บ
- REG_SESSION_KEY สำหรับจำเซสชัน REG ใช้ secret สุ่มแบบ hexadecimal 64 ตัวอักษร เก็บในระบบจัดการ secrets ของ hosting
สร้าง .env.example ที่มีแต่ชื่อและ placeholder แยก development, preview และ production ตรวจ CSP และ headers ใน vercel.json อย่าเผยแพร่ secret หรือข้อมูลนิสิตจริงในรายงาน ภาพหน้าจอ หรือ repository

## 6. เกณฑ์ส่งมอบ
1. พัฒนาเป็นเว็บที่ทำงานได้จริง พร้อมไฟล์ต้นฉบับ design system คู่มือติดตั้ง ตาราง dependencies และแผนภาพ Browser → Storage/Firebase หรือ Browser → Vercel Functions → REG/Gemini
2. ส่ง API contract พร้อม method, path, auth, fields, response, error, timeout และตัวอย่างข้อมูลสมมติที่ตรงโค้ดของแต่ละ endpoint
3. ทดสอบตั้งแต่เปิดแอปใหม่ เพิ่มวิชา ใส่คะแนน เปลี่ยนเทอม ตั้งเป้า เปิดปฏิทิน แก้กำหนดส่ง ค้นหา ตั้งค่า PIN ซ่อนเกรด รีโหลด และตรวจข้อมูลคงอยู่
4. ทดสอบเกรด A 3 หน่วยกิต กับ B 2 หน่วยกิต ต้องได้ GPA 3.60 เพิ่ม W ต้องไม่เปลี่ยน GPA ทดสอบ 0, ค่าว่าง, เกรด F, คะแนนยังไม่ครบ, เป้าเกินจริง และเทอมไม่มีวิชา
5. ทดสอบ CSV, JSON, PDF ภาษาไทย, .ics, แชร์และเพิกถอน, Guest → Google, สองบัญชี, sync conflict, REG นำเข้าซ้ำและหมดเซสชัน, AI consent และกรณีบริการล่ม ใช้บัญชีทดสอบที่ได้รับอนุญาตเท่านั้น
6. ตรวจมือถือ 320/390px แท็บเล็ต 768px เดสก์ท็อป 1366/1440px ทั้งโหมดสว่างและมืด รวมถึงการใช้งานด้วยคีย์บอร์ดและ PWA
7. สรุปผลเป็น ผ่านจริง / ผ่านด้วย mock / ยังไม่ได้ทดสอบ / ไม่ผ่าน พร้อมหลักฐานและสิ่งที่ต้องตั้งค่าเพิ่ม ห้ามใช้ผล npm test เพียงอย่างเดียวรับรองว่าบริการภายนอกทำงานครบ ห้าม deploy production หรือเปลี่ยนข้อมูลจริงโดยไม่ได้รับอนุญาต

เริ่มจากสรุป feature inventory และแผนย้ายระบบ แล้วลงมือสร้าง ตรวจ และแก้ปัญหาให้ครบตามขอบเขตที่มีสิทธิ์ทำ หากบริการภายนอกขาดสิทธิ์ ให้ทำงานส่วนอื่นต่อและแจ้งเฉพาะสิ่งที่ขาด โดยไม่ขอรหัสผ่านหรือ secret ผ่านแชต



## 7. สัญญาการเชื่อมต่อที่ต้องรักษา (Integration Contract)

ภาคนี้ให้ถือเป็นข้อกำหนดในการพัฒนาต่อจากระบบเดิม รายละเอียดเป็น snapshot ของซอร์สใน workspace ไม่ใช่หลักฐานผลทดสอบ production ตัวอย่างทั้งหมดเป็นข้อมูลสมมติ ห้ามนำค่าตัวอย่างไปใช้แทนข้อมูลจริง

### 7.1 แผนผังการเชื่อมต่อ

| งาน | ฝั่งเว็บ | ปลายทาง / ตัวกลาง | เมื่อบริการไม่พร้อม |
|---|---|---|---|
| เข้าบัญชี | app.js + vendor/firebase-11.6.1.js | Firebase Auth ผ่าน popup ของ Google | แจ้งข้อผิดพลาดและคง Guest |
| ซิงก์ | loadData, flushSync, onSnapshot | Firestore ผ่าน SDK โดยตรง | เก็บงานค้างในเครื่อง ตรวจ conflict ก่อนเขียนใหม่ |
| แชร์ | grade-share.js + app.js | Firestore ผ่าน SDK โดยตรง | ไม่สร้าง URL สำเร็จลวง |
| นำเข้า REG | app.js, buu-import.js | POST /api/buu/grades → server/reg-client.mjs → grade-parser.mjs และ calendar-parser.mjs | ให้กรอกเองและรักษาข้อมูลเดิม |
| อัปเดต REG | app.js, buu-sync.js | POST /api/buu/refresh → reg-session.mjs และ REG client | รอหรือเชื่อมบัญชีใหม่ตามสาเหตุ |
| วันสำคัญ | buu-calendar.js, calendar-export.js | ข้อมูล REG และข้อมูลในเครื่อง → ไฟล์ .ics | ส่งออกเฉพาะข้อมูลที่มี |
| แผนการอ่าน | ai-context.js, ai-history.js | GET/POST /api/ai/analyze → server/gemini-coach.mjs → Gemini | คงประวัติและการวางแผนด้วยตนเอง |
| ส่งออกและสำรอง | app.js และไลบรารีในเว็บ | Browser download/print, CSV, JSON, PDF | อธิบายว่าไฟล์ใดสร้างไม่สำเร็จ |

ไม่มี endpoint REST แยกสำหรับ login ของ Google, CRUD รายวิชา, sync, share หรือ export ใน api/ ที่ตรวจพบ อย่าสร้าง URL สมมติเพื่อแทน Firebase SDK และอย่าสับสน Google Sign-In กับสิทธิ์เข้าถึง Google Drive, Gmail หรือ Google Calendar

### 7.2 ข้อกำหนด HTTP ร่วม

- ให้ frontend เรียก relative URL บน origin เดียวกัน ส่ง Content-Type: application/json, cache: no-store และรักษา cookie แบบ same-origin โดย browser ห้ามส่ง cookie เองใน JavaScript
- POST ตรวจ Origin ตรงกับ https:// ตามด้วย Host ของคำขอ ห้ามปลอม header ใช้ preview ที่เข้าถึงได้ผ่าน HTTPS และตั้ง Host ให้ถูกต้อง
- ทั้งสาม handler ส่ง Cache-Control: no-store, private และ X-Robots-Tag: noindex, nofollow การจำกัดขนาดใน handler ตรวจ Content-Length จึงควรตรวจข้อจำกัดจริงของ hosting ด้วย
- ไม่พบการตรวจ Firebase Bearer token ในสาม handler นี้ การตรวจ Origin, ownerKey และ rate limit ไม่ใช่การพิสูจน์ตัวตน Firebase หากต้องการเพิ่มสิทธิ์ให้เสนอ migration แยก ห้ามทำให้ Guest ที่ได้รับอนุญาตใช้งานไม่ได้
- เมื่อ response ไม่ใช่ JSON ให้รองรับกรณี hosting ส่ง HTML หรือ gateway timeout อย่าแสดง HTML ดิบ แยกสถานะยกเลิก คำขอล่าช้า เครือข่ายล้มเหลว และข้อผิดพลาดจากบริการ
- รูปแบบ error ทั่วไป {"error":"ข้อความสำหรับผู้ใช้","code":"รหัสถ้ามี"} บางเส้นทางไม่มี code ใช้ HTTP status เป็น fallback
- 400 ตรวจข้อมูล, 403 ตรวจ HTTPS และ origin, 405 ตรวจ method, 413 ลดขนาด, 415 ตรวจชนิดข้อมูล, 429 รอตาม Retry-After ถ้ามี, 502 บริการต้นทางล้มเหลว, 503 ไม่พร้อมใช้งาน ห้าม retry login หรือส่งคำขอ AI ซ้ำอัตโนมัติแบบไม่จำกัด
- rate limit ที่พบใช้ Map ใน process เดียว ค่าที่ระบุจึงไม่ใช่เพดานรวมทุก instance

### 7.3 POST /api/buu/grades

คำขออ่านผลการเรียน ใช้ตัวอย่างนี้กับ mock เท่านั้น

~~~json
{"username":"00000000","password":"<TEST_PASSWORD>","ownerKey":"st_data:guest","remember":false,"mode":"grades"}
~~~

username เป็น string ตัวเลข 8–12 หลัก ห้ามแปลงเป็นตัวเลขเพราะอาจมีศูนย์นำหน้า password เป็น string ไม่ว่าง ยาวไม่เกิน 256 ตัวอักษร mode เท่ากับ calendar จึงอ่านเฉพาะปฏิทิน ค่าอื่นเข้าเส้นทางผลการเรียน อ่านค่าที่ UI ใช้จาก buuMode โดยตรง ส่ง remember เป็น boolean ทุกครั้ง โดยเฉพาะ false เมื่อไม่ขอจำ เนื่องจาก handler ถือว่าขอจำถ้า remember ไม่ใช่ false และ ownerKey มีความยาว 1–180 ตัวอักษร ใช้ ownerKey จาก dataKey() ของบัญชีปัจจุบัน

ตัวอย่าง HTTP 200 แบบย่อ

~~~json
{
  "terms":[{"key":"1/2569","name":"ภาคเรียน 1/2569","semester":"1","year":"2569","subjects":[
    {"code":"123456","name":"วิชาตัวอย่าง","credits":3,"grade":"B+","status":"published"},
    {"code":"654321","name":"วิชาที่ยังรอผล","credits":2,"grade":null,"status":"pending"}
  ]}],
  "calendar":null,
  "calendarWarning":null,
  "accountKey":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "remembered":false
}
~~~

- grade อาจเป็น null และ status เป็น pending, hidden หรือ published ห้ามนำ pending หรือ hidden ไปคำนวณเป็น F จำกัดผล parser ไม่เกิน 50 เทอมและ 500 วิชาต่อเทอม
- calendar ถ้ามีเป็น {groupId, groupName, termKey, sourceUrl, syncedAt, events:[{title,start,end}]} ใช้รูปแบบวันและเวลาจาก parser จริง ถ้า calendarWarning มีข้อความให้แสดงแยกจากผลนำเข้าเกรด หากจำบัญชีไม่ได้อาจมี rememberWarning ให้แสดงและไม่เปิด auto-refresh เอง
- accountKey เป็นตัวระบุ 64 อักขระ hex ที่ server ส่งกลับ ไม่ใช่ access token รักษาค่าเดิมสำหรับ refresh ห้ามใช้แทนการตรวจสิทธิ์
- เพดาน Content-Length 4096 bytes, 5 ครั้งต่อ 60 วินาทีต่อคู่เลขนิสิตกับ IP ใน instance, 429 ส่ง Retry-After 60, frontend ตัดที่ 65 วินาที และ client REG ตั้ง timeout 10 วินาทีต่อคำขอ
- ต้นทางเป็นเว็บ https://reg.buu.ac.th ภายใต้ /registrar/ ไม่ใช่ public REST API ใช้ client และ parser ที่มีอยู่สำหรับ login.asp, validate.asp, student.asp, grade.asp, caledarstd.asp และ logout.asp ชื่อ caledarstd.asp สะกดตามซอร์ส รักษาการจำกัด origin และการจัดการ redirect หากรูปแบบเปลี่ยนให้หยุดนำเข้าและแจ้งเตือน ไม่เดาว่ารายการว่างคือการลบวิชา
- ทดสอบการนำเข้าต่างเทอม รายวิชารหัสเดียวกันต่างเทอม ชื่อซ้ำต่างรหัส เกรดอัปเดตหลังประกาศ ข้อมูลปฏิทินขาดหาย และกรณีเปลี่ยนบัญชีระหว่างรอผล

### 7.4 POST /api/buu/refresh และการเก็บบัญชี

~~~json
{"ownerKey":"st_data:guest","accountKey":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","calendarOnly":false}
~~~

ใช้ ownerKey และ accountKey ที่ตรงกับ session เดิม ตั้ง calendarOnly:true หากต้องการเฉพาะปฏิทิน ตัดการเชื่อมต่อด้วย body เดิมเพิ่ม disconnect:true โดยไม่ต้องส่งรหัสผ่านซ้ำ ตอบ 200 แบบเดียวกับ grades เมื่ออัปเดต และ {"ok":true} เมื่อตัดการเชื่อมต่อ การล้าง cookie สำเร็จไม่ได้ยืนยันว่า logout ที่ REG สำเร็จด้วยเสมอ

- เพดาน 2048 bytes, refresh เว้น 30 วินาทีต่อบัญชีและเจ้าของใน instance, 429 Retry-After 30, 503 ถ้าทรัพยากรไม่พร้อม, timeout เว็บ 65 วินาทีหรือ 15 วินาทีเมื่อตัดการเชื่อมต่อ ดูเงื่อนไข maybeRefreshReg ที่ถูกเรียกทุกนาที แยกจากช่วงอัปเดตจริงประมาณ 5 นาที
- สำคัญมาก เมื่อเปิดจำบัญชี โค้ดเดิมเก็บทั้ง cookie jar และ credentials ซึ่งรวมชื่อผู้ใช้กับรหัสผ่าน REG ใน payload เข้ารหัสของ cookie __Host-unigrade-reg ที่ส่งกลับไปยังเบราว์เซอร์ ไม่ใช่เก็บ session ID อย่างเดียว ตั้ง Path=/, HttpOnly, Secure, SameSite=Strict และ Max-Age 400 วัน ซึ่งไม่รับประกันอายุเซสชันต้นทาง
- บอกขอบเขตการจำให้ชัดก่อนยินยอม ให้ผู้ใช้เลือกไม่จำและยกเลิกได้ ตรวจการล้างเมื่อออกจากระบบหรือเปลี่ยนเจ้าของ ห้ามเปิดเผย cookie ใน log, error, ภาพหน้าจอ, backup หรือ payload ที่ส่งให้ AI
- ระบบเดิมอาจใช้ข้อมูลที่จำไว้เพื่อเข้าสู่ REG ใหม่เมื่อเซสชันหมดอายุ เมื่อพบ 401 ให้หยุดอัปเดตและแสดงเส้นทางเชื่อมต่อใหม่ ตรวจ REG_ACCOUNT_MISMATCH, REG_SESSION_EXPIRED, REG_SESSION_UNAVAILABLE, REG_SESSION_TOO_LARGE, GRADE_STRUCTURE_UNRECOGNIZED และ REG_UNAVAILABLE จาก server
- หากจะปรับรูปแบบเก็บรหัสผ่าน ต้องทบทวนความยินยอม อายุความจำ การเพิกถอน และผลต่อผู้ใช้เดิมก่อน แยกจากการเปลี่ยนหน้าตา

### 7.5 GET และ POST /api/ai/analyze

GET ไม่มี body ตัวอย่าง {"configured":true,"searchAvailable":false} สะท้อนการตั้งค่าเท่านั้น ไม่ยืนยันสิทธิ์โมเดลหรือโควตาจริง

POST ตัวอย่างที่ใช้ตรวจ schema ได้โดยไม่ส่งจริง

~~~json
{
  "consent":true,"scope":"subject","search":false,
  "terms":[{"label":"1/2569","subjects":[{
    "id":"101","code":"123456","name":"สถิติ","credits":3,"grade":"-","score":null,"finalized":false,
    "categories":[{"name":"กลางภาค","type":"midterm","items":[
      {"name":"สอบกลางภาค","score":null,"maxScore":100,"weight":30,"locked":true,"deadline":null}
    ]}]
  }]}],
  "historicalSummary":[],"gpaTarget":3.5,"studyHoursPerWeek":6,"focus":"ฝึกโจทย์สถิติ","today":"2026-12-27"
}
~~~

- consent ต้องเป็น true, scope เป็น all / term / subject, search ถ้าละไว้ schema ตั้ง true จึงต้องส่งค่าที่ผู้ใช้เลือกอย่างชัดเจน และต้องเปิด GEMINI_ENABLE_SEARCH ฝั่ง server ด้วย
- terms และ historicalSummary ไม่เกิน 50 เทอมต่อชุด วิชาที่ขอวิเคราะห์รวม 1–80 วิชา ประวัติไม่เกิน 500 วิชาต่อเทอม แต่ละวิชามีไม่เกิน 12 หมวด หมวดละ 100 รายการ
- id เป็น string ไม่เกิน 30 ตัวอักษร code ไม่เกิน 20 ชื่อและ label ไม่เกิน 200 grade ไม่เกิน 5 หน่วยกิต 0–20 คะแนนเป็น finite number หรือ null คะแนนเต็มมากกว่า 0 ถึง 100000 น้ำหนัก 0–100 deadline เป็น string หรือ null
- GPA 0–4 เวลา 1–80 ชั่วโมงต่อสัปดาห์ focus และ providedContent ยาวไม่เกิน 2000 ตัวอักษรต่อช่อง today ไม่เกิน 20 ตัวอักษร ประวัติเป็น [{label,subjects:[{name,credits,grade}]}] แสดงตัวอย่างข้อมูลที่จะส่งให้ผู้ใช้ตรวจจริงก่อนยืนยัน
- 250000 bytes, เว้นอย่างน้อย 60 วินาทีและไม่เกิน 10 คำขอต่อชั่วโมงต่อ IP ใน instance การหมดโควตาจาก provider อาจตอบ 429 โดยไม่มี Retry-After
- timeout ฝั่งเว็บ 170 วินาที ฝั่งโมเดลหลัก 105 วินาทีต่อการเรียก โมเดลสำรอง gemini-3.5-flash-lite ใช้ 55 วินาทีในเงื่อนไขเดิมของ generateCoachReport ตรวจระยะเวลารวมของ function ที่ deploy จริง
- ผลสำเร็จประกอบด้วย report, sources:[{title,url}], searchEntryPoint, model, generatedAt, courseCount แหล่งอ้างอิงเป็น HTTPS สูงสุด 20 รายการ ห้ามเชื่อถือ HTML จากภายนอกโดยตรง
- รองรับ AI_NOT_CONFIGURED, AI_INCOMPLETE_REPORT, AI_INVALID_PLAN, AI_UNAVAILABLE, 429 และ 503 แยกจากกรณียกเลิก บันทึกประวัติตาม ai-history.js มีค่าจำกัด 8 รายการและ 3500000 bytes

Schema จริงของ input และ report จาก server/gemini-coach.mjs ให้นำไปเทียบกับซอร์สทุกครั้งที่ปรับรุ่น

~~~js
import { z } from 'zod';
const str=z.string().max(2000),short=z.string().max(200),num=z.number().finite();
const item=z.object({name:short,score:num.nullable(),maxScore:num.positive().max(100000),weight:num.min(0).max(100),locked:z.boolean(),deadline:z.string().nullable()});
const course=z.object({id:z.string().max(30),code:z.string().max(20),name:short,credits:num.min(0).max(20),grade:z.string().max(5),score:num.nullable(),finalized:z.boolean(),providedContent:str.optional(),categories:z.array(z.object({name:short,type:short,items:z.array(item).max(100)})).max(12)});
export const coachInput=z.object({consent:z.literal(true),scope:z.enum(['all','term','subject']),terms:z.array(z.object({label:short,subjects:z.array(course).max(80)})).max(50),
  historicalSummary:z.array(z.object({label:short,subjects:z.array(z.object({name:short,credits:num.min(0).max(20),grade:z.string().max(5)})).max(500)})).max(50),
  gpaTarget:num.min(0).max(4),studyHoursPerWeek:num.min(1).max(80),focus:str,today:z.string().max(20),search:z.boolean().default(true)}).refine(v=>{const n=v.terms.reduce((s,t)=>s+t.subjects.length,0);return n>0 && n<=80;},'วิเคราะห์ได้ครั้งละ 1–80 วิชา');
export const coachReport=z.object({headline:z.string(),overview:z.string(),strengths:z.array(z.string()),blindSpots:z.array(z.string()),
  priorities:z.array(z.object({courseId:z.string(),title:z.string(),rationale:z.string(),steps:z.array(z.string())})),
  courses:z.array(z.object({courseId:z.string(),summary:z.string(),observedFacts:z.array(z.string()),topics:z.array(z.object({topic:z.string(),basis:z.enum(['provided','inferred','source']),why:z.string(),practice:z.string()})),prepSteps:z.array(z.string()),targetAdvice:z.string()})),
  weeklyPlan:z.array(z.object({week:z.string(),focus:z.string(),actions:z.array(z.string()),hours:z.number()})),followUpQuestions:z.array(z.string()),limitations:z.array(z.string())});

~~~

### 7.6 Firebase และตัวตนของข้อมูล

- ค่า fallback ที่พบใน app.js คือ projectId = ude-63c04, authDomain = ude-63c04.firebaseapp.com และ appId สำหรับ namespace เอกสารคือ __app_id หรือ unigrade-app-dock ค่านี้คนละความหมายกับ Firebase Web App ID ตรวจ injected config ก่อนใช้ fallback ไม่สร้าง project ใหม่โดยพลการ
- Authentication ใช้ GoogleAuthProvider, signInWithPopup, onAuthStateChanged, signOut และ signInWithCustomToken เมื่อมี injected token ตามเงื่อนไขเดิม อย่าส่ง custom token ไปยัง REG หรือ Gemini
- เอกสารส่วนตัวใช้ path ตามข้อ 4B มีโครง {payload: JSON string, updatedAt: epoch milliseconds, schemaVersion: 2} บันทึกด้วย transaction ตรวจ remote ก่อนเขียน ทำ snapshot listener หลังยืนยันเจ้าของ ห้ามเขียน state ว่างทับข้อมูล cloud ระหว่างโหลด
- Guest เก็บ st_data:guest ผู้ใช้ Google เก็บ st_data:user:<uid> การนำ Guest เข้า Google ต้องเกิดจากความตั้งใจของผู้ใช้ ตรวจกรณี storage เต็ม ข้อมูลเก่าซ้ำกัน offline pending และการเปลี่ยน UID ระหว่างรับ response
- เอกสารแชร์ unigradeSharedResults/{id} มี {version:1, owner:uid, createdAt:serverTimestamp(), report} id เป็น lowercase hex 36 ตัวอักษร URL #share=<id> อายุในโค้ด 7 วัน ตรวจการจำกัดอายุที่ Rules แยกจากการซ่อน UI และอย่าถือว่ามี TTL ลบเอกสารจริงหากยังไม่ตรวจ
- เมทริกซ์ทดสอบสิทธิ์ที่ต้องผ่าน เอกสารส่วนตัวอ่าน/เขียนได้เฉพาะ UID เจ้าของ ผู้ใช้อื่นและ Guest ต้องถูกปฏิเสธ รายงานแชร์ให้เปิดด้วย ID ที่ถูกต้องภายในอายุตามนโยบาย ห้าม list ห้ามแก้ไขโดยคนนอก ให้ผู้สร้างเพิกถอนได้ ลิงก์หมดอายุและเพิกถอนต้องไม่คืนรายงาน
- ตรวจ Firebase Console ว่า Google provider และ authorized domains ถูกตั้งจริง ตรวจ deployed Firestore Rules, indexes และข้อจำกัดขนาดเอกสารจากสภาพแวดล้อมที่ได้รับสิทธิ์ ห้าม deploy rules ที่แต่งขึ้นแทนของเดิมโดยไม่ตรวจผลกระทบ

### 7.7 ตัวอย่าง .env.example

~~~dotenv
GOOGLE_GENERATIVE_AI_API_KEY=
GEMINI_MODEL=gemini-3.6-flash
GEMINI_ENABLE_SEARCH=false
REG_SESSION_KEY=
~~~

ใช้ชื่อเดิมเท่านั้น ห้ามใส่รหัสผ่าน REG เป็น environment variable ของผู้ใช้ร่วมกัน ห้ามส่งค่าจริงผ่านแชต และไม่แนบ .env ไปในไฟล์ส่งมอบ

### 7.8 แผนตรวจรับก่อนส่งต่อ

| สภาพแวดล้อม | สิ่งที่ทดสอบ | หลักฐานที่ต้องเก็บ |
|---|---|---|
| เครื่องพัฒนา | npm ci, npm test, syntax, สิทธิ์ focus ใน dialog, regression สูตรและข้อมูล | runtime และผลทดสอบจริง |
| Browser context ใหม่ | Login, Guest, เพิ่มวิชา เปลี่ยนเกรด ส่งออก โหลดซ้ำ ซ่อนเกรด PIN ค้นหาและตัวกรอง | ภาพหน้าจอข้อมูลสมมติและไฟล์ที่อ่านกลับได้ |
| HTTPS preview | GET AI, ทดสอบข้อผิดพลาด 400/403/405/415 ด้วย fixture, cookie และ PWA | method, status, latency โดยปิดบังข้อมูล |
| Firebase ทดสอบ | ผู้ใช้ A/B, Guest, offline, conflict, link share, revoke, expiry | ตารางสิทธิ์และผลจริง |
| REG ด้วยบัญชีทดสอบที่อนุญาต | ไม่จำ / จำ / อัปเดต / calendar only / disconnect / import ซ้ำ | จำนวนเทอมและวิชาก่อนหลังโดยไม่เก็บเลขนิสิต |
| AI ด้วยโควตาที่อนุญาต | consent, search off/on, scope, history, cancel, provider error | schema และจำนวน courseId ที่ตรงกัน |
| ก่อนปล่อย | เปรียบเทียบฟีเจอร์เดิมทุกข้อกับของใหม่ ทดสอบข้อมูลเก่าและแผนย้อนกลับ | ระบุจุดที่ยังบล็อกก่อนสรุปพร้อมใช้ |

ผลส่งมอบสุดท้ายต้องระบุไฟล์ที่แก้ endpoint ที่รักษาไว้ ค่า config ที่ต้องตั้งเพิ่มโดยไม่แสดงค่า secret รายการทดสอบจริง และข้อจำกัด ห้ามใช้คำว่าเชื่อมต่อสำเร็จจากการเปิด dialog ได้เพียงอย่างเดียว

