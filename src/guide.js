// The guide inside the app: a list of topics, and the pages behind them. No state and no DOM, only text and HTML.
// [key] in a text is the wording of that button or label in i18n.js, so the guide always names what is on the screen.
import { dateText, translate } from './i18n.js';
import { RULES, limitFor } from './rules.js';

export const TOPICS = ['steps', 'result', 'limits', 'place', 'turn', 'hidden', 'slip', 'trouble'];
const PICTURES = ['pick', 'aim', 'points', 'colour', 'dial']; // one for each step; no words in them, so they serve both languages
const RESULTS = [['ok', 'is-within'], ['plus2', 'is-over'], ['dnf', 'is-over'], ['unsure', 'is-near'], ['unseen', 'is-open'], ['other', 'is-open']];
/** [puzzles, kind of axis]: puzzles with the same limit share a line. */
export const LIMIT_ROWS = [[['222', '333', '444', '555', '666', '777']], [['minx']], [['pyram', 'skewb', 'fto']], [['sq1'], 'ud'], [['sq1'], 'slash']];

export const GUIDE = {
  th: {
    steps: { title: 'วัด 5 ขั้น', pages: [
      ['เลือก puzzle', 'แอปจำชนิดที่วัดล่าสุดไว้ กด [shoot.change] ถ้าเป็นชนิดอื่น'],
      ['ให้ลูกพอดีวง', 'มองเฉียงให้เห็นชั้นที่เบี้ยว โดยไม่แตะลูก เมื่อเส้นเกาะลูกแล้ว ถือนิ่งจนวงเต็ม แอปจะค้างภาพเอง ระหว่างหาให้ทำตามข้อความบนภาพ ถ้าแอปหาไม่เจอ กด [live.self]'],
      ['ตรวจจุดที่แอปวางให้', 'ทุกจุดต้องอยู่บนมุมจริงของลูก ลากจุดที่ไม่ตรงได้ และดูว่าชั้นที่แอปบอกว่า [layer.turned] เหมือนกับลูกจริง'],
      ['ตรวจสี', 'วง A กับ B บนลูกต้องอยู่บนสีเดียวกัน และตรงกับชื่อสีด้านล่าง ถ้าไม่ใช่ กด [check.wrong] ถ้าถูกแล้ว กด [colour.right]'],
      ['ดูผล', 'เข็มชี้มุมที่วัดได้ ฟ้าอ่อนคือไม่เกินเกณฑ์ ส้มคือเกินเกณฑ์ แอปดูสีของชิ้นที่เห็นด้วย ชิ้นที่สีไม่เข้ากันมีวงเหลือง ถ้าแอปอ่านผิด กด [left.wrong] หรือ [left.unsolved]'],
    ] },
    result: { title: 'อ่านผล', means: {
      ok: 'ทุกคู่ไม่เกินเกณฑ์', plus2: 'หนึ่งคู่เกินเกณฑ์ หรือเหลือ 1 move', dnf: 'สองคู่ขึ้นไปเกินเกณฑ์ เหลือเกิน 1 move หรือมีทั้งสองอย่าง',
      unsure: 'ใกล้เกณฑ์เกินกว่าจะบอกได้ ถ่ายเพิ่มจากอีกมุม หรือดูจากลูกจริง', unseen: 'ยังมีคู่ที่มองไม่เห็น กด [result.more]', other: 'มีอีกด้านของ Megaminx หรือปลาย Pyraminx ที่เบี้ยว หรือสี Megaminx ไม่เข้ากัน ดูจากลูกจริง',
    }, note: '± คือช่วงที่มุมจริงอาจต่างจากที่วัดได้ อย่างน้อย 3°', judge: 'กรรมการเป็นผู้ตัดสินทุกครั้ง' },
    limits: { title: 'เกณฑ์ของแต่ละ puzzle', cubes: '2x2 ถึง 7x7', ud: 'Square-1 ชั้นบน/ล่าง', slash: 'Square-1 แนว /', note: 'กฎฉบับ {date} อ่านจากฉบับร่าง ยังไม่ได้เทียบกับฉบับจริง ให้ยึดกฎทางการของ WCA' },
    place: { title: 'แอปวางจุดให้ไม่ได้', intro: 'วางเองต่อได้เลย หรือถ่ายใหม่ ให้ลูกพอดีวงและอยู่ในภาพทั้งลูก', list: [
      'เทียบเลขชั้นบนภาพ เลือก [layer.turned] ให้คู่ที่จะวัด [layer.aligned] ให้คู่ที่ตรง แล้วกด [layer.next]',
      'ลากจุดไปบนมุมจริงของลูก จุดกลมเป็นของส่วนที่ 1 จุดเหลี่ยมเป็นของส่วนที่ 2',
      'วางส่วนละประมาณ 4 จุด ปุ่มล่างบอกว่าเหลือกี่จุด เลือกมุมที่อยู่ห่างกัน กางสองนิ้วเพื่อซูมให้วางตรง',
      'กด [mark.next] หรือ [mark.measure]',
    ] },
    turn: { title: 'Skewb และ Square-1', intro: 'กล้องจับให้ทั้งสองแบบ ยกเว้น Square-1 ที่บิดทั้งสองแนว ให้กด [live.self] ถ้าต้องวางจุดเอง ให้หมุนเส้นร่างก่อน', parts: [
      ['Skewb', ['ถ่ายให้เห็นสีเดียวกันบนทั้งสองส่วน', 'ปัดซ้ายหรือขวาเพื่อหมุนเส้นร่างให้ใกล้ลูก', 'ถ้าไม่มีมุมไหนตรง สลับ [turn.left] กับ [turn.right]', 'กด [layer.next]']],
      ['Square-1 แนว /', ['ที่หน้า [layer.title] กดลูกศรจนขึ้นว่า [side.slash] แล้วกด [layer.next]', 'ปัดเพื่อหมุน แล้วเลื่อนแถบให้บิดเท่าลูก', 'ถ้ารอยตัดอยู่คนละฝั่ง กด [turn.over]', 'กด [layer.next]']],
    ] },
    hidden: { title: 'มองไม่เห็นบางชั้น', list: [
      'ในหน้าเลือกชั้น เลือก [layer.hidden] ให้คู่ที่เห็นไม่ชัด แล้ววัดคู่ที่เห็นก่อน',
      'ถ้าผลขึ้นว่า [result.unseen] กด [result.more]',
      'เดินไปอีกมุมโดยไม่แตะลูก แอปจะบอกว่าต้องเห็นคู่ไหน แล้วจับภาพให้เอง',
      'แอปนับเลขชั้นตามภาพแรก ถ้าไม่แน่ใจจะให้คุณเทียบเลข ถ้ากลับกัน กด [layer.swap]',
    ], outro: 'แอปรวมทุกภาพเป็นผลเดียว' },
    slip: { title: 'กดพลาด', answers: [
      ['กด [result.new] โดยไม่ตั้งใจ', 'กด [add.back] ที่มุมขวาบนของภาพกล้อง ก่อนถ่ายหรือเลือกภาพใหม่ จอเตี้ยจะเห็นเป็นลูกศรย้อนกลับ'],
      ['วางจุดผิดหรือยืนยันสีผิด', 'ที่หน้าผล กด [result.points] แล้วกด [points.edit]'],
      ['อยากวางจุดใหม่ทั้งหมด', 'กด [mark.reset] ในหน้าวางจุดเอง'],
      ['ปุ่มล่างจางลงแวบหนึ่ง', 'เป็นเรื่องปกติ แอปพักปุ่มสั้น ๆ หลังเปลี่ยนหน้า กันการแตะซ้ำ'],
    ] },
    trouble: { title: 'ปัญหาที่พบบ่อย', answers: [
      ['ขึ้นว่า ยังไม่ชัด ลองขยับมุม', 'ถ้าทุกชั้นตรง แอปจะไม่จับ ถ้ามีชั้นที่เบี้ยว ให้ลูกพอดีวง มองเฉียงจากอีกมุมในที่แสงพอ หรือกด [live.self]'],
      ['กล้องไม่เปิด', 'อนุญาตให้เว็บนี้ใช้กล้องในการตั้งค่าเบราว์เซอร์ และปิดแอปอื่นที่ใช้กล้อง หรือกด [shoot.choose]'],
      ['ขึ้นว่าจุดไม่เข้ากับรูปทรงของลูก', 'ตรวจจุดสีแดงก่อน ถ้าไม่มี ให้ซูมดูทุกจุด และดูว่าเลือกชั้นที่เบี้ยวถูกไหม'],
      ['จุดไปอยู่ผิดมุม', 'กด [mark.layer] หรือ [mark.turn] ให้เส้นร่างใกล้ลูกก่อน แล้ววางใหม่'],
      ['ได้ผลก้ำกึ่งทุกครั้ง', 'มุมอาจอยู่ใกล้เกณฑ์จริง ลองถ่ายอีกมุมและวางจุดให้ละเอียดขึ้น ถ้ายังเหมือนเดิม ให้ดูจากลูกจริง'],
      ['แอปถามว่าอีกด้านของ Megaminx เบี้ยวไหม', 'ดูจากลูกจริง แล้วกด [other.aligned] หรือ [other.off] แอปอาจไม่ถามทุกครั้ง จึงต้องดูด้านอื่นเองเสมอ'],
      ['ขึ้นว่า สีที่เห็นเข้ากันหมด', 'แอปดูได้เฉพาะด้านที่อยู่ในภาพ ไม่ได้ยืนยันว่าลูกเสร็จ ดูด้านอื่นจากลูกจริงด้วย และแอปยังไม่ดูสีของ Square-1'],
      ['ไม่มีอินเทอร์เน็ต', 'ใช้ได้ ถ้าเคยเปิดแอปตอนมีอินเทอร์เน็ตมาแล้วหนึ่งครั้ง'],
      ['ภาพถ่ายถูกส่งไปไหนไหม', 'ไม่ ภาพอยู่ในเครื่องของคุณ และแอปไม่เก็บไว้หลังปิด'],
    ] },
  },
  en: {
    steps: { title: 'Measure in 5 steps', pages: [
      ['Choose the puzzle', 'The app remembers the last one you measured. Tap [shoot.change] for another type.'],
      ['Fill the circle', 'Look from a slant at the layer that is off, without touching the puzzle. When lines appear on it, hold still until the ring is full. The app takes the picture itself. Until then, do what the words on the picture say. If it finds nothing, tap [live.self].'],
      ['Check the points', 'Every point must be on a real corner. Drag any that are off, and check that the app says [layer.turned] for the right layer.'],
      ['Check the colours', 'Circles A and B on the puzzle must be on one colour, the one named below. If not, tap [check.wrong]. If all is right, tap [colour.right].'],
      ['See the result', 'The needle shows the measured angle. Light blue is within the limit, orange is over it. The app also compares the colours in view and circles pieces that do not match. If it is mistaken, tap [left.wrong] or [left.unsolved].'],
    ] },
    result: { title: 'Read the result', means: {
      ok: 'No pair is over the limit', plus2: 'One pair is over the limit, or 1 move is left', dnf: 'Two or more pairs are over the limit, 2 or more moves are left, or one of each',
      unsure: 'Too close to the limit to say. Add a photo from another angle, or check the real puzzle', unseen: 'A pair has not been seen yet. Tap [result.more]', other: 'Another side of a Megaminx or a tip of a Pyraminx is off, or colours on a Megaminx do not match. Check the real puzzle',
    }, note: '± is how far the real angle may be from the measured one, at least 3°', judge: 'The judge always decides' },
    limits: { title: 'Limits for each puzzle', cubes: '2x2 to 7x7', ud: 'Square-1, top or bottom', slash: 'Square-1, slash\u00a0/', note: 'Regulations of {date}, read from the draft and not yet compared with the published version. Follow the official WCA Regulations.' },
    place: { title: 'The app placed no points', intro: 'Place them yourself, or take a new photo with the whole puzzle in the picture, filling the circle.', list: [
      'Compare the layer numbers on the photo. Choose [layer.turned] for the pair to measure and [layer.aligned] for a straight one, then tap [layer.next].',
      'Drag points onto real corners of the puzzle. Round points belong to part 1, square points to part 2.',
      'Place about 4 on each part, on corners far apart. The lower button counts how many are left. Pinch to zoom and place them exactly.',
      'Tap [mark.next] or [mark.measure].',
    ] },
    turn: { title: 'Skewb and Square-1', intro: 'The camera catches both by itself, but for a Square-1 that is off both ways, tap [live.self]. If you place the points yourself, turn the outline first.', parts: [
      ['Skewb', ['Take a photo with one colour seen on both parts.', 'Swipe left or right until the outline is close to the puzzle.', 'If no angle fits, switch between [turn.left] and [turn.right].', 'Tap [layer.next].']],
      ['Square-1, slash\u00a0/', ['On the screen [layer.title], tap the arrows until it says [side.slash], then [layer.next].', 'Swipe to turn, then move the slider until it is twisted like the puzzle.', 'If the slash is on the wrong side, tap [turn.over].', 'Tap [layer.next].']],
    ] },
    hidden: { title: 'Some layers are hidden', list: [
      'When choosing the layer, tap [layer.hidden] for the pair that is not clear. Measure the pair you can see first.',
      'If the result says [result.unseen], tap [result.more].',
      'Walk around without touching the puzzle. The app says which pair to show, and catches the puzzle again.',
      'The app numbers the layers like the first photo. If it is not sure it asks you to compare; if they are the other way round, tap [layer.swap].',
    ], outro: 'The app combines all photos into one result.' },
    slip: { title: 'Undo a slip', answers: [
      ['Tapped [result.new] by mistake', 'Tap [add.back] at the top right of the camera picture, before you take or choose a new photo. Short screens show a return arrow.'],
      ['Wrong point, or wrong colours confirmed', 'On the result, tap [result.points], then [points.edit].'],
      ['Want to place all points again', 'Tap [mark.reset] while placing the points yourself.'],
      ['The lower buttons fade for a moment', 'This is normal. They rest briefly after each screen change, so that a double tap does nothing.'],
    ] },
    trouble: { title: 'Common problems', answers: [
      ['It says “Not clear, try another view”', 'A puzzle with straight layers is never found. If a layer is off, fill the circle and look from another slant in good light, or tap [live.self].'],
      ['The camera does not open', 'Allow the camera for this site in your browser settings and close other apps that use it, or tap [shoot.choose].'],
      ['The points do not fit the shape of the puzzle', 'Check the red point first. If none is red, zoom in on them all, and check that you chose the right layer.'],
      ['Points are on the wrong corners', 'Tap [mark.layer] or [mark.turn], bring the outline close to the puzzle, then place them again.'],
      ['The result is always unclear', 'The angle may really be close to the limit. Try another angle and place the points more carefully. If it stays the same, check the real puzzle.'],
      ['The app asks about another side of a Megaminx', 'Look at the real puzzle, then tap [other.aligned] or [other.off]. The app may not always ask, so check the other sides yourself every time.'],
      ['It says “All colours in view match”', 'The app only sees the sides in the photo, so this does not mean that the puzzle is solved. Check the other sides on the real puzzle. Colours of a Square-1 are not checked yet.'],
      ['There is no internet connection', 'The app works if you have opened it once with a connection.'],
      ['Are my photos sent anywhere?', 'No. They stay on your phone, and the app does not keep them after you close it.'],
    ] },
  },
};

/** Every page in reading order: five steps, then one page for each other topic. */
export const PAGES = [...PICTURES.map((picture, step) => ({ topic: 'steps', step, picture })), ...TOPICS.slice(1).map((topic) => ({ topic }))];
export const topicPage = (topic) => PAGES.findIndex((p) => p.topic === topic);
/** The page after or before one: a number, 'list' before the first and 'start' after the last. */
export const turnPage = (at, by) => (at + by < 0 ? 'list' : at + by >= PAGES.length ? 'start' : at + by);

const NAMES = { minx: 'Megaminx', pyram: 'Pyraminx', skewb: 'Skewb', fto: 'FTO' };
const say = (lang, s) => s.replace(/\[([\w.]+)\]/g, (_, key) => `<b>${translate(lang, key)}</b>`);
const numbered = (lang, list) => `<ol>${list.map((s) => `<li>${say(lang, s)}</li>`).join('')}</ol>`;

const BODY = {
  result: (g, lang) => `<ul class="means">${RESULTS.map(([k, look]) => `<li class="${look}"><b>${translate(lang, `result.${k}`)}</b><span>${say(lang, g.means[k])}</span></li>`).join('')}</ul><p>${g.note}</p><p><strong>${g.judge}</strong></p>`,
  limits: (g, lang) => `<ul class="limits">${LIMIT_ROWS.map(([ids, kind]) => { const { limit, rule } = limitFor(ids[0], kind); return `<li><b>${limit}°</b><span>${kind ? g[kind] : ids[0] in NAMES ? ids.map((id) => NAMES[id]).join(', ') : g.cubes}</span><small>${rule}</small></li>`; }).join('')}</ul><p class="warn">${g.note.replace('{date}', dateText(lang, RULES.date))}</p>`,
  place: (g, lang) => `<p>${say(lang, g.intro)}</p>${numbered(lang, g.list)}`,
  turn: (g, lang) => `<p>${say(lang, g.intro)}</p>${g.parts.map(([name, list]) => `<h2>${name}</h2>${numbered(lang, list)}`).join('')}`,
  hidden: (g, lang) => `${numbered(lang, g.list)}<p>${g.outro}</p>`,
  slip: (g, lang) => g.answers.map(([q, a]) => `<h2>${say(lang, q)}</h2><p>${say(lang, a)}</p>`).join(''),
};
BODY.trouble = BODY.slip;

/** at: 'list' or the number of a page. top: what goes in the corner of every screen, such as the language button. measuring: opened from a measurement, to go back to. */
export function guideScreen(at, lang, top = '', { measuring = false } = {}) {
  const leave = measuring ? `data-do="leave">${translate(lang, 'guide.return')}` : `data-do="home">${translate(lang, 'guide.home')}`;
  const t = (key, values) => translate(lang, key, values), all = GUIDE[lang];
  if (at === 'list') return `<section class="screen pick topics">${top}<h1 tabindex="-1">${t('guide.title')}</h1>
    <ul>${TOPICS.map((k) => `<li><button data-do="topic" data-at="${topicPage(k)}">${all[k].title}</button></li>`).join('')}</ul>
    <div class="actions"><button class="side" ${leave}</button></div></section>`;
  const page = PAGES[at], g = all[page.topic], last = turnPage(at, 1) === 'start' || (measuring && turnPage(at, 1) >= topicPage('result')); // while measuring, one topic is enough
  const next = last ? `<button class="main" ${leave}</button>` : `<button class="main" data-do="turnpage" data-by="1">${t('guide.next')}</button>`;
  if (page.topic === 'steps') {
    const [title, text] = g.pages[page.step];
    return `<section class="screen step">${top}<button class="link" data-do="topics">${t('guide.all')}</button>
      <div class="shown"><img src="guide/${page.picture}.webp" alt="" class="${page.picture}"></div>
      <div class="panel"><small>${t('guide.step', { n: page.step + 1, all: g.pages.length })}</small><h1 tabindex="-1">${title}</h1><p>${say(lang, text)}</p>
        <div class="actions"><button class="side" data-do="turnpage" data-by="-1">${t('guide.back')}</button>${next}</div></div></section>`;
  }
  return `<section class="screen topic"><div class="scroll">${top}<div class="top"><h1 tabindex="-1">${g.title}</h1></div><div class="text">${BODY[page.topic](g, lang)}</div></div>
    <div class="actions"><button class="side" data-do="topics">${t('guide.all')}</button>${next}</div></section>`;
}
