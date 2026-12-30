# is this puzzle +2?

**[ไทย](#ไทย) | [English](#english)**

**https://cristcuber.github.io/is-this-puzzle-plus2/**

<p>
<img src="docs/images/th/camera.jpg" width="200" alt="หน้ากล้อง / Camera screen">
<img src="docs/images/th/placed.jpg" width="200" alt="วางจุด / Placing points">
<img src="docs/images/en/result-ok.jpg" width="200" alt="ผลไม่เกินเกณฑ์ / Result within limit">
<img src="docs/images/en/result-plus2.jpg" width="200" alt="ผล +2 / Result +2">
</p>

## ไทย

เว็บแอปที่ใช้กล้องมือถือช่วยวัดว่าชั้นของ twisty puzzle เบี้ยวกี่องศา และเกินเกณฑ์ +2 หรือไม่ ทำสำหรับกรรมการและ Delegate ในงานแข่ง

> **ไม่ใช่แอปของ WCA** ใช้เป็นเครื่องมือช่วยเท่านั้น ผลจากแอปนี้ไม่ได้ถูกต้อง 100% กรรมการเป็นผู้ตัดสิน

**[อ่านคู่มือการใช้งาน พร้อมภาพหน้าจอ](docs/guide-th.md)**

### ทำอะไรได้

- ถ่ายภาพ ลากจุดไปที่มุมของลูก แล้วแอปคำนวณมุมให้
- รองรับ 2x2 ถึง 7x7, Megaminx, Pyraminx, Skewb, Square-1 และ FTO (ไม่รองรับ Clock)
- ตอบว่า **ก้ำกึ่ง** เมื่อมุมใกล้เกณฑ์เกินไป แทนการเดา
- ใช้แบบออฟไลน์ได้หลังเปิดครั้งแรก และเพิ่มลงหน้าจอโฮมได้
- มีภาษาไทยและอังกฤษ
- ภาพอยู่ในเครื่องเท่านั้น ไม่มีการส่งออก

### เกณฑ์ที่ใช้

| Puzzle | เกณฑ์ | ข้อ |
|---|---|---|
| 2x2 ถึง 7x7 | 45° | 10f1 |
| Megaminx | 36° | 10f2 |
| Pyraminx, Skewb, FTO | 60° | 10f3 |
| Square-1 ชั้นบน/ล่าง | 45° | 10f4 |
| Square-1 แนว / | 90° | 10f4 |

เป็นเกณฑ์ของกฎฉบับ 2 มกราคม 2027 ที่อ่านจาก **ฉบับร่าง** ของ WCA และยังไม่ได้เทียบกับฉบับประกาศจริง ให้ยึด[กฎทางการของ WCA](https://www.worldcubeassociation.org/regulations/)

### แม่นแค่ไหน

- **3x3:** ทดสอบกับภาพจริง 14 ภาพที่รู้มุม คลาดมากสุด 0.8° เมื่อวางจุดอย่างละเอียด การใช้งานจริงอาจคลาดมากกว่านี้ แอปจึงเผื่อไว้อย่างน้อย ±3°
- **Skewb และ Square-1:** ลองกับภาพจริงแล้ว แต่ยังไม่มีค่ามุมจริงมาเทียบ
- **Puzzle อื่น:** ทดสอบกับภาพจำลองเท่านั้น

### สำหรับผู้พัฒนา

ต้องมี Node.js (GitHub Actions ใช้รุ่น 24) ไม่ต้องติดตั้งแพ็กเกจเพิ่ม

| คำสั่ง | ใช้ทำอะไร |
|---|---|
| `npm start` | เปิดแอปที่ http://localhost:4173 |
| `npm run start:lan` | เปิดให้มือถือใน Wi-Fi เดียวกันเข้าได้ (กล้องสดต้องใช้ https จึงใช้ได้แค่แอปกล้องของเครื่องหรือเลือกภาพ) |
| `npm test` | รันชุดทดสอบทั้งหมด |
| `npm run stamp` | รันทุกครั้งหลังแก้ไฟล์ใน `src/` เพื่ออัปเดตรายการไฟล์ออฟไลน์ |

แอปอยู่ใน `src/` เป็น JavaScript ล้วน ไม่มีขั้นตอน build เกณฑ์และเลขข้ออยู่ใน [src/rules.js](src/rules.js) ที่เดียว เมื่อ push ขึ้น `main` ระบบจะรันชุดทดสอบก่อน แล้วจึงขึ้น GitHub Pages

ฟอนต์ K2D ใช้ตาม [SIL Open Font License](src/fonts/OFL.txt) ส่วนโค้ดของแอปยังไม่ได้กำหนด license

## English

A web app that uses a phone camera to help measure how many degrees a twisty puzzle's layers are misaligned, and whether that is over the +2 limit. Made for judges and Delegates at competitions.

> **Not a WCA app.** Use it only as an aid. Results are not 100% accurate. The judge decides.

**[Read the user guide, with screenshots](docs/guide-en.md)**

### What it does

- Take a photo, drag points onto the corners, and the app works out the angle.
- Supports 2x2 to 7x7, Megaminx, Pyraminx, Skewb, Square-1 and FTO (not Clock).
- Says **Unclear** when the angle is too close to the limit, instead of guessing.
- Works offline after the first visit, and can be added to the home screen.
- Thai and English.
- Photos stay on the phone. Nothing is sent.

### Limits used

| Puzzle | Limit | Regulation |
|---|---|---|
| 2x2 to 7x7 | 45° | 10f1 |
| Megaminx | 36° | 10f2 |
| Pyraminx, Skewb, FTO | 60° | 10f3 |
| Square-1, top or bottom layer | 45° | 10f4 |
| Square-1, slash / | 90° | 10f4 |

These are for the Regulations of 2 January 2027, read from the WCA's **draft** and not yet compared with the published version. Follow the [official WCA Regulations](https://www.worldcubeassociation.org/regulations/).

### How accurate is it?

- **3x3:** tested on 14 real photos with known angles. The largest error was 0.8° with carefully placed points. Everyday use can be less exact, so the app allows at least ±3°.
- **Skewb and Square-1:** tried on real photos, but with no known angle to compare with.
- **Other puzzles:** tested on simulated photos only.

### For developers

You need Node.js (GitHub Actions uses version 24). There are no packages to install.

| Command | What it does |
|---|---|
| `npm start` | Opens the app at http://localhost:4173 |
| `npm run start:lan` | Lets phones on the same Wi-Fi open it (the live camera needs https, so there you can only use the phone's camera app or choose a photo) |
| `npm test` | Runs all tests |
| `npm run stamp` | Run after every change in `src/` to update the list of offline files |

The app is in `src/`: plain JavaScript with no build step. The limits and Regulation numbers are only in [src/rules.js](src/rules.js). A push to `main` runs the tests first, then publishes to GitHub Pages.

The K2D font is used under the [SIL Open Font License](src/fonts/OFL.txt). No licence has been chosen yet for the app's own code.
