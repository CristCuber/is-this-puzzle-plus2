# is this puzzle +2?

**[ไทย](#ไทย) | [English](#english)**

**https://cristcuber.github.io/is-this-puzzle-plus2/**

<p>
<img src="docs/images/th/camera.jpg" width="155" alt="หน้ากล้อง / Camera screen">
<img src="docs/images/th/check.jpg" width="155" alt="ตรวจจุดที่แอปวางให้ / Checking the points the app placed">
<img src="docs/images/en/result-ok.jpg" width="155" alt="ผลไม่เกินเกณฑ์ / Result within limit">
<img src="docs/images/en/result-plus2.jpg" width="155" alt="ผล +2 / Result +2">
</p>

## ไทย

เว็บแอปที่ใช้กล้องมือถือช่วยวัดว่าชั้นของ twisty puzzle เบี้ยวกี่องศา และเกินเกณฑ์ +2 หรือไม่ ทำสำหรับกรรมการและ Delegate ในงานแข่ง

> **ไม่ใช่แอปของ WCA** ใช้เป็นเครื่องมือช่วยเท่านั้น ผลจากแอปนี้ไม่ได้ถูกต้อง 100% กรรมการเป็นผู้ตัดสิน

**[อ่านคู่มือการใช้งาน พร้อมภาพหน้าจอ](docs/guide-th.md)**

### ทำอะไรได้

- เปิดกล้องแล้วแอปจับลูกให้เอง วางจุดบนมุมของลูก คุณตรวจและแก้จุด แล้วแอปคำนวณมุมให้ (Square-1 ที่บิดทั้งสองแนว ต้องกดถ่ายเอง)
- ถ้าแอปไม่มั่นใจ จะไม่วางจุดให้ และให้คุณวางเอง
- รองรับ 2x2 ถึง 7x7, Megaminx, Pyraminx, Skewb, Square-1 และ FTO (ไม่รองรับ Clock)
- เทียบสีของชิ้นที่เห็นในภาพ แล้วบอกว่าเหลือ 1 move หรือมากกว่า (ยกเว้น Square-1; Megaminx เตือนอย่างเดียว) ไม่ได้ยืนยันว่าลูกเสร็จ
- ตอบว่า **ก้ำกึ่ง** เมื่อมุมใกล้เกณฑ์เกินไป แทนการเดา
- ใช้แบบออฟไลน์ได้หลังเปิดครั้งแรก และเพิ่มลงหน้าจอโฮมได้
- มีภาษาไทยและอังกฤษ และมีคู่มือย่อในแอป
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
- **Megaminx:** ภาพจริง 3 ภาพที่รู้มุมจากรูปถ่ายด้านบน ต่างไม่เกิน 2° เมื่อวางจุดอย่างละเอียด
- **Pyraminx และ FTO:** ภาพจริงอย่างละลูก ถ่ายเฉียงจากด้านหน้า ลองเล็งหลายแบบ แอปวางจุดให้ Pyraminx 44 จาก 48 ครั้ง และ FTO 29 จาก 32 ครั้ง มุมต่างจากที่อ่านจากรูปถ่ายด้านบนไม่เกิน 4° ยกเว้นปลาย Pyraminx ที่เห็นแค่ด้านเดียวในภาพหนึ่ง ต่างได้ถึง 7° ถ้าถ่ายจากด้านบนตรง ๆ แอปมักวางจุดให้ไม่ได้
- **Puzzle อื่น:** ทดสอบกับภาพจำลองเป็นหลัก
- **กล้องจับเอง:** ทดสอบกับภาพจริงที่ทำให้ขยับเหมือนมือถือสั่น ไม่ใช่กล้องมือถือจริง 3x3 จับได้ทั้ง 14 ภาพ Megaminx 4 จาก 5 ภาพ (ภาพที่ไม่ได้บิดสองด้าน)
- **จุดที่แอปวางให้ (ภาพจริง):** 3x3 ชุดเดียวกัน แอปวางให้ 10 ถึง 13 จาก 14 ภาพ ขึ้นกับการเล็ง ถ้าเลือกเส้นร่างผิดด้าน ยังวางให้ 70 จาก 84 ครั้ง ทุกภาพที่วางให้ มุมคลาดไม่เกิน 2.3° ส่วน Megaminx 13 ภาพ ลองเล็งหลายแบบรวม 156 ครั้ง วางให้ 128 ครั้ง ด้านที่วางให้บิดอยู่จริงทุกครั้ง ทั้งสองชนิดลองแค่อย่างละลูก
- **Megaminx ที่บิดสองด้าน:** แอปวัดด้านเดียว และจะถามเมื่ออีกด้านดูเหมือนบิดด้วย ในภาพจริงที่บิดสองด้านและแอปวางจุดให้ ถาม 15 จาก 19 ครั้ง ถ้าอีกด้านโผล่ให้เห็นนิดเดียว แอปไม่ถาม ให้ดูด้านอื่นจากลูกจริงทุกครั้ง
- **จุดที่แอปวางให้ (ภาพจำลอง):** 2x2 ถึง 7x7 วางให้ 106 จาก 142 ภาพ ยิ่งชั้นเยอะยิ่งวางให้ได้น้อย ส่วน Megaminx, Pyraminx, FTO และ Square-1 วางให้ 155 จาก 216 ภาพ ในจำนวนนี้จุดผิด 2 ภาพ และไม่เห็นชั้นที่เบี้ยวอีกชั้น 4 ภาพ จึงต้องตรวจจุด ชั้น และสีทุกครั้ง

### สำหรับผู้พัฒนา

ต้องมี Node.js (GitHub Actions ใช้รุ่น 24) ไม่ต้องติดตั้งแพ็กเกจเพิ่ม

| คำสั่ง | ใช้ทำอะไร |
|---|---|
| `npm start` | เปิดแอปที่ http://localhost:4173 |
| `npm run start:lan` | เปิดให้มือถือใน Wi-Fi เดียวกันเข้าได้ (กล้องสดต้องใช้ https จึงใช้ได้แค่แอปกล้องของเครื่องหรือเลือกภาพ) |
| `npm test` | รันชุดทดสอบทั้งหมด |
| `npm run stamp` | รันทุกครั้งหลังแก้ไฟล์ใน `src/` เพื่ออัปเดตรายการไฟล์ออฟไลน์ |

แอปอยู่ใน `src/` เป็น JavaScript ล้วน ไม่มีขั้นตอน build เกณฑ์และเลขข้ออยู่ใน [src/rules.js](src/rules.js) ที่เดียว คู่มือในแอปอยู่ใน [src/guide.js](src/guide.js) และเลขเวอร์ชันที่ต้องเพิ่มทุกครั้งก่อนขึ้นเว็บอยู่ใน [src/version.js](src/version.js) เมื่อ push ขึ้น `main` ระบบจะรันชุดทดสอบก่อน แล้วจึงขึ้น GitHub Pages

โค้ดของแอปใช้ [MIT License](LICENSE) ส่วนฟอนต์ K2D ใช้ตาม [SIL Open Font License](src/fonts/OFL.txt) และ icon ของแต่ละ event มาจาก [cubing/icons](https://github.com/cubing/icons) ใช้ตาม [MIT License](src/icons/events-LICENSE.txt)

## English

A web app that uses a phone camera to help measure how many degrees a twisty puzzle's layers are misaligned, and whether that is over the +2 limit. Made for judges and Delegates at competitions.

> **Not a WCA app.** Use it only as an aid. Results are not 100% accurate. The judge decides.

**[Read the user guide, with screenshots](docs/guide-en.md)**

### What it does

- Open the camera and the app catches the puzzle by itself and places points on its corners. You check and correct them, and the app works out the angle. (A Square-1 that is off both ways needs a tap to take the photo.)
- If the app is not sure, it places nothing and you do it yourself.
- Supports 2x2 to 7x7, Megaminx, Pyraminx, Skewb, Square-1 and FTO (not Clock).
- Compares the colours of the pieces in the photo and says when 1 move or more is left (not for Square-1; only a warning for Megaminx). It does not confirm that the puzzle is solved.
- Says **Unclear** when the angle is too close to the limit, instead of guessing.
- Works offline after the first visit, and can be added to the home screen.
- Thai and English, with a short guide inside the app.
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
- **Megaminx:** on 3 real photos with an angle known from a photo taken from above, within 2° with carefully placed points.
- **Pyraminx and FTO:** real photos of one puzzle each, taken at an angle from the front and aimed in different ways. The app placed the points 44 out of 48 times on the Pyraminx and 29 out of 32 on the FTO. The angles were within 4° of those read from photos taken from above, except for a Pyraminx tip that showed only one side in one photo: up to 7° off. From straight above, the app usually cannot place the points.
- **Other puzzles:** tested mainly on simulated photos.
- **Caught by the camera:** tested with real photos moved like a phone in a hand, not with a real phone camera. All 14 photos of a 3x3 were caught, and 4 of 5 of a Megaminx (the fifth has two sides off).
- **Points placed by the app (real photos):** on the same 3x3 photos it placed them on 10 to 13 of 14, depending on the aim. With the outline on the wrong side it still placed them 70 out of 84 times. Every one it placed was within 2.3° of the real angle. On 13 photos of a Megaminx, aimed in different ways 156 times in all, it placed them 128 times, always on a side that really was off. Only one puzzle of each was tried.
- **Megaminx with two sides off:** the app measures one side, and asks when another one looks turned too. On real photos with two sides off where it placed the points, it asked 15 out of 19 times. When the other side barely shows, it does not ask. Always check the other sides on the real puzzle.
- **Points placed by the app (simulated photos):** it placed 106 of 142 for 2x2 to 7x7; the more layers, the less often it can. For Megaminx, Pyraminx, FTO and Square-1 it placed 155 of 216. On 2 of those the points were wrong, and on 4 it missed a second layer that was off. Always check the points, the layers and the colours.

### For developers

You need Node.js (GitHub Actions uses version 24). There are no packages to install.

| Command | What it does |
|---|---|
| `npm start` | Opens the app at http://localhost:4173 |
| `npm run start:lan` | Lets phones on the same Wi-Fi open it (the live camera needs https, so there you can only use the phone's camera app or choose a photo) |
| `npm test` | Runs all tests |
| `npm run stamp` | Run after every change in `src/` to update the list of offline files |

The app is in `src/`: plain JavaScript with no build step. The limits and Regulation numbers are only in [src/rules.js](src/rules.js). The guide inside the app is in [src/guide.js](src/guide.js). Raise the version in [src/version.js](src/version.js) before every release. A push to `main` runs the tests first, then publishes to GitHub Pages.

The app's code is under the [MIT License](LICENSE). The K2D font is under the [SIL Open Font License](src/fonts/OFL.txt). The event icons are from [cubing/icons](https://github.com/cubing/icons), under the [MIT License](src/icons/events-LICENSE.txt).
