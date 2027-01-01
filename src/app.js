import { above, keepBack, level } from './back.js';
import { eventIcon } from './events.js';
import { closeCamera, frameOf, openCamera, toPhotoFile } from './camera.js';
import { colourName } from './colour.js';
import { compare, nextPairing } from './compare.js';
import { bar, comparedFaces, dial, isFlat } from './dial.js';
import { canFind, waysToLook } from './find.js';
import { findFirst, findInBackground, followInBackground } from './finder.js';
import { guideScreen, topicPage, turnPage } from './guide.js';
import { dateText, firstLanguage, outcomesText, pairText, translate } from './i18n.js';
import { labelSpots } from './labels.js';
import { needs, otherView, spotByColour, wayToMove } from './hint.js';
import { canCatch, sureEnough, tasksFor, watch } from './live.js';
import * as M from './marks.js';
import { canAdd, colourRow, layerNames, leftOf, nextPhoto, otherMeans, readMarks, summarise } from './result.js';
import { firstPuzzle } from './puzzles.js';
import { keepNew } from './renew.js';
import { RULES } from './rules.js';
import { sketch } from './sketch.js';
import { movesLeft, paired, settled } from './solved.js';
import { wayPicture } from './way.js';
import { lastResult, restAfter } from './slip.js';
import { startPicture } from './start-picture.js';
import { COLOURS as C } from './theme.js';
import { band } from './verdict.js';
import { RELEASE } from './version.js';
import { aim, aimedPose, circleIn, dragStep, fitView, frameView, fromAim, fromGuide, guideAt, moveAim, pan, reachable, refitView, toPhoto, toScreen, zoomAt } from './view.js';

const NAMES = { 222: '2x2', 333: '3x3', 444: '4x4', 555: '5x5', 666: '6x6', 777: '7x7', minx: 'Megaminx', pyram: 'Pyraminx', skewb: 'Skewb', sq1: 'Square-1', fto: 'FTO' };
const PICK = ['222', '333', '444', '555', '666', '777', 'minx', 'pyram', 'skewb', 'sq1', 'fto'];
const SLANT = 82, EDGE = 26, FOOT = 48, REACH = 40, LOUPE_ZOOM = 4, MARGIN = 22, ROOM = 34, LOOK = { aimed: 960, any: 1440 }, WAIT = 6000; // screen pixels; ROOM: between a circle and the next mark; loupe: times the zoom of the stage
const app = document.getElementById('app'), $ = (s) => app.querySelector(s), $$ = (s) => [...app.querySelectorAll(s)];

const recall = (key) => { try { return localStorage.getItem(`is-this-plus2-${key}`); } catch { return null; } }; // private window: just not remembered
const remember = (key, value) => { try { localStorage.setItem(`is-this-plus2-${key}`, value); } catch { /* not remembered */ } };
const state = { screen: 'start', lang: firstLanguage(recall('lang'), navigator.languages), puzzle: firstPuzzle(recall('puzzle')), photo: null, marks: null, view: null, camera: null, message: null, bad: null, gapAt: 0, held: null,
  shots: [],   // finished photos: { photo, marks, reading, other: 'off' or 'aligned' when a person was asked about another side, colours: what movesLeft says, tips: of a Pyraminx that are off as well, from secondSide, hand: 'none' or 'one' when a person has put the colours right }
  at: null,    // the finished photo being looked at
  slot: null,  // where a photo that is open for changes goes back to
  undo: null,  // that photo as it was in the result
  plan: null,  // what a photo to add has to show
  page: 'list', // the page of the guide that people read, see guide.js
  from: 'start', // the screen the guide was opened from
  note: null,  // the message that was there
  direct: false, // the page was opened by itself, not from the list
  guide: null, // the side chosen on the camera, as marks without points
  pick: null,  // pair of layers on the dial
  step: 0,     // measurement on the points screen
  search: null, // the app is looking for the corners: { done, stop }
  other: null, // it is looking for another side that is off: { done, stop, photo, found }
  labels: [],  // layer numbers on found points: [{ n, u, v }]
  pairs: null, // the circles to compare the colours of, see compare.js
  watch: null, // the camera is looking for the puzzle by itself: { stop }, see live.js
  live: null,  // what it sees: { mode, state, held }
  noCamera: false, // the live camera did not open, so there is nothing to catch
  choosing: false }; // the phone's own camera or photo list is open, and a photo may come back from it
const freePhoto = (photo) => URL.revokeObjectURL(photo.url);
const rest = restAfter({ changed: (on) => app.classList.toggle('rest', on) }); // the lower buttons, just after a screen change
const last = lastResult(freePhoto); // the result before this puzzle, until its first photo
const t = (key, values) => translate(state.lang, key, values);
const pairName = (k) => pairText(state.lang, k, M.pairNames(state.shots[0].marks) ?? layerNames(state.shots[0].marks));
/** Tips of a Pyraminx that are off as well; at most the number on one photo, as two photos can show the same one. */
const tipsOff = () => Math.max(0, ...state.shots.map((s) => s.tips?.dirs.length ?? 0));
const summary = () => summarise(state.shots.map((s) => s.reading), { other: tipsOff() || state.shots.some((s) => s.other === 'off'), left: leftOf(state.shots) });
/** The pieces to circle on the photo that shows: those that do not match, unless a person said that is wrong. */
const circled = () => (state.shots.some((s) => s.hand) ? [] : state.shots[state.at]?.colours?.spots ?? []);
/** Every measurement on every photo, to look back at: [{ at, pair }]. */
const measurements = () => state.shots.flatMap((s, at) => s.reading.pairs.filter((p) => p.seen && !p.byEye).map((pair) => ({ at, pair })));

// ---------------------------------------------------------------- screens
const langButton = () => `<button class="lang" data-do="lang" aria-label="${t('lang.switch')}"><span class="${state.lang === 'th' ? 'on' : ''}">ไทย</span><span class="${state.lang === 'en' ? 'on' : ''}">EN</span></button>`;
const arrow = (d) => `<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const stage = (more = '') => `<div class="stage"><img class="photo" src="${state.photo.url}" alt=""><svg class="lines" aria-hidden="true"></svg><div class="points"></div><div class="loupe" hidden><img src="${state.photo.url}" alt=""></div>${more}</div>`;

/** The side chosen on the camera, or the first one for this puzzle and photo. */
function guide() {
  if (state.guide?.puzzle !== state.puzzle || state.guide.plan !== state.plan) {
    state.guide = M.newMarks(state.puzzle, state.plan);
    if (M.spins(state.guide) && state.shots.length) { const { hand, twist, end } = state.shots[0].marks; state.guide = M.setTurn(state.guide, { hand, twist, end }); } // still the same puzzle
  }
  return state.guide;
}
const sideText = (m) => { const list = M.sides(m); if (m.puzzle === 'sq1') return t(`side.${M.axisKind(m)}`); return t('layer.side', { n: list.indexOf(m.option) + 1, all: list.length }); };

const gapName = (g) => (M.slides(state.marks) ? t('side.slash') : t('layer.gap', g));
/** The camera catches the puzzle by itself; otherwise there is an outline or a circle, and a person takes the photo. */
const catches = () => !state.noCamera && canCatch(guide());
/** Whether a person chose the side that is off on the camera, or there is only one. */
const sideKnown = () => !catches() || M.sides(guide()).length === 1;
const LIVE = { look: 'fill', empty: 'aim', something: 'whole', like: 'tilt', near: 'which', flat: 'side', none: 'help', got: 'hold', blurred: 'sharp' }; // what the label says, and the line that goes with it; see watch in live.js
const liveMode = () => state.live?.mode ?? 'look';
const liveText = () => (!state.live ? t('shoot.opening') : t(`live.${state.live.says}`));
const liveNote = () => { const says = state.live?.says ?? 'look', early = ['look', 'empty', 'something'].includes(says); return early && state.plan ? wantedNote() : ['look', 'something'].includes(says) && guide().puzzle === 'skewb' ? t('shoot.circle') : t(`live.${LIVE[says] ?? 'help'}`); };
const wantedNote = () => t('add.show', { pairs: state.plan.wanted.map(pairName).join(', ') });
const againText = () => t(state.photo?.caught ? 'live.again' : 'layer.again');
const shootNote = (m) => (M.slides(m) ? t('shoot.halves') : M.spins(m) ? t('shoot.circle') : state.plan ? wantedNote() : t('shoot.hint'));

/** The puzzle with the app's points on it is checked in one go, colours too, when the app can name them. */
const allAtOnce = () => !!state.marks.auto && !!state.pairs?.agreed;
const letters = (pair) => `<span class="same">${pair.spots.map((q) => `<i style="background: rgb(${q.colour.map(Math.round).join()})">${q.letter}</i>`).join('')}<b>${t(`colour.${pair.name}`)}</b></span>`;
/** What the app says about every pair of layers, for the person to agree with. More than one aligned pair shares a line. */
function foundList() {
  const list = M.gapList(state.marks), line = (name, s, more = '') => `<li><span class="name">${name}</span><span class="is ${s}">${t(`layer.${s}`)}</span>${more}</li>`;
  return `<ul class="found">${['turned', 'aligned', 'hidden'].map((s) => { const mine = list.filter((g) => g.state === s); return s !== 'turned' && mine.length > 1 ? line(t('check.more', { n: mine.length }), s) : mine.map((g) => line(gapName(g), s, s === 'turned' && allAtOnce() ? letters(state.pairs.list.find((p) => p.gap === g.gap)) : '')).join(''); }).join('')}</ul>`;
}
/** The part of the check screen that follows the points. */
const checked = () => { const all = allAtOnce(); return `<h1 tabindex="-1">${t(all ? 'check.all' : 'check.title')}</h1><p>${t(!all ? 'check.tip' : state.pairs.list.length > 1 ? 'check.two' : 'check.one')}</p>${foundList()}`; };
const checkLinks = () => `${M.spins(state.marks) ? `<button class="link" data-do="turn">${t('mark.turn')}</button>` : `<button class="link" data-do="layer">${t('mark.layer')}</button>`}${allAtOnce() ? `<button class="link" data-do="wrong">${t('check.wrong')}</button>` : ''}`;
/** Why the app placed nothing, and how to do it by hand. */
const placedNothing = () => (/^none\./.test(state.message ?? '') ? `<button class="link" data-do="help" data-at="${topicPage(state.message === 'none.turn' ? 'turn' : 'place')}">${t(state.message === 'none.turn' ? 'guide.turn' : 'guide.place')}</button>` : '');
/** The first photo with its layer numbers, to number an added photo the same way. */
function firstPhoto() {
  const { photo, marks } = state.shots[0], px = (q) => [q.u * photo.long + photo.w / 2, q.v * photo.long + photo.h / 2], faces = M.layerOutlines(marks), all = faces.flatMap((f) => f.points.map(px));
  const [x0, x1, y0, y1] = [Math.min(...all.map((q) => q[0])), Math.max(...all.map((q) => q[0])), Math.min(...all.map((q) => q[1])), Math.max(...all.map((q) => q[1]))], size = Math.max(x1 - x0, y1 - y0) * 1.15, k = size / 112;
  return `<figure class="first"><svg viewBox="${(x0 + x1 - size) / 2} ${(y0 + y1 - size) / 2} ${size} ${size}" aria-hidden="true"><image href="${photo.url}" width="${photo.w}" height="${photo.h}"/>${faces.map((f) => `<path d="${path(f.points, px)}" fill="none" stroke="#fff" stroke-width="${1.2 * k}"/>`).join('')}${M.layerLabels(marks).map((l) => { const [x, y] = px(l); return `<text x="${x}" y="${y + 5 * k}" text-anchor="middle" font-size="${15 * k}" font-weight="800" fill="#fff" stroke="${C.ink}" stroke-width="${3.5 * k}" paint-order="stroke">${l.n}</text>`; }).join('')}</svg><figcaption>${t('layer.first')}</figcaption></figure>`;
}

const sideButtons = (text) => `<div class="sides"><button data-do="side" data-by="-1" aria-label="${t('layer.before')}">${arrow('M14 4L7 11L14 18')}</button><p role="status">${text}</p><button data-do="side" data-by="1" aria-label="${t('layer.after')}">${arrow('M8 4L15 11L8 18')}</button></div>`;

/** What the app read from the colours, with a link for when it is wrong. */
function coloursRow(left) {
  const { text, strong, link, is } = colourRow(left, { hand: state.shots.find((s) => s.hand)?.hand, part: state.shots.some((s) => s.colours?.part), circled: circled().length > 0 }), said = t(text);
  return `<li class="left">${strong ? `<strong>${said}</strong>` : `<span>${said}</span>`}${link ? `<button class="fix" data-do="moves" data-is="${is}">${t(link)}</button>` : ''}</li>`;
}

const SCREENS = {
  start: () => `<section class="screen start">${langButton()}<p class="version">${t('start.version', { n: RELEASE })}</p>
    <div class="top"><h1 tabindex="-1" lang="en">is this<br>puzzle +2?</h1></div>
    <div class="picture">${startPicture}</div>
    <div class="panel"><h2>${t('start.warning')}</h2><p>${t('start.detail')}</p>
      <div class="actions"><button class="side" data-do="topics">${t('guide.title')}</button><button class="main" data-do="begin">${t('start.go')}</button></div></div></section>`,

  read: () => guideScreen(state.page, state.lang, langButton(), { measuring: state.from !== 'start' }),

  pick: () => `<section class="screen pick">${langButton()}<div class="with-back"><button class="round" data-do="begin" aria-label="${t('pick.back')}">${arrow('M14 4L7 11L14 18')}</button><h1 tabindex="-1">${t('pick.title')}</h1></div>
    <ul class="events">${PICK.map((id) => `<li><button data-do="puzzle" data-id="${id}" aria-pressed="${id === state.puzzle}" lang="en">${eventIcon(id)}${NAMES[id]}</button></li>`).join('')}</ul></section>`,

  shoot: () => `<section class="screen shoot">${langButton()}
    <div class="top"><h1 tabindex="-1" lang="en" class="${NAMES[state.puzzle].length > 4 ? 'long' : ''}">${eventIcon(state.puzzle)}${NAMES[state.puzzle]}</h1>${state.plan ? `<button class="link" data-do="result">${t('add.back')}</button>` : `<button class="link" data-do="pick">${t('shoot.change')}</button>`}</div>
    <div class="live"><video playsinline muted autoplay hidden></video><svg class="guide" aria-hidden="true"></svg>
      ${last.kept ? `<button class="back" data-do="back" aria-label="${t('add.back')}">${arrow('M8 4L3 9L8 14M3 9H13a5 5 0 0 1 0 10H9')}<span>${t('add.back')}</span></button>` : ''}
      ${catches() ? `<div class="sides"><p class="seen" data-mode="${liveMode()}" role="status">${liveText()}</p></div>` : M.sides(guide()).length > 1 ? sideButtons(sideText(guide())) : ''}</div>
    <div class="panel"><div class="row tell"><p class="note">${catches() ? liveNote() : shootNote(guide())}</p><button class="link" data-do="topics">${t('guide.title')}</button></div>${state.plan ? `<p>${t('add.how')}</p>` : ''}<p class="warn" role="status" ${state.message ? '' : 'hidden'}>${state.message ? t(state.message) : ''}</p>
      <div class="actions"><button class="side" data-do="choose">${t('shoot.choose')}</button><button class="${catches() ? 'side self' : 'main'}" data-do="take">${t(catches() ? 'live.self' : 'shoot.take')}</button></div></div></section>`,

  find: () => `<section class="screen find">${stage()}
    <div class="panel"><h1 tabindex="-1">${t('find.title')}</h1><p>${t('find.detail')}</p><div class="busy" role="progressbar" aria-label="${t('find.title')}"><i></i></div>
      <div class="actions"><button class="side" data-do="self">${t(`find.${state.search.next}`)}</button></div></div></section>`,

  layer: () => {
    const added = !!state.marks.plan, enough = M.saysEnough(state.marks), marking = M.canMark(state.marks);
    const choice = (g, s) => `<button data-do="gap" data-gap="${g.gap}" data-state="${s}" aria-pressed="${g.state === s}">${t(`layer.${s}`)}</button>`;
    return `<section class="screen layer">${langButton()}${stage()}${added ? firstPhoto() : ''}
      <div class="panel"><h1 tabindex="-1">${t('layer.title')}</h1>${state.message ? `<div class="warn"><p role="status">${t(state.message)}</p>${placedNothing()}</div>` : `<p class="hint">${t(added ? 'layer.same' : 'layer.hint')}</p>`}
        <div class="stepper"><button data-do="side" data-by="-1" aria-label="${t('layer.before')}">${arrow('M14 4L7 11L14 18')}</button><p role="status">${sideText(state.marks)}</p><button data-do="side" data-by="1" aria-label="${t('layer.after')}">${arrow('M8 4L15 11L8 18')}</button></div>
        <div class="gaps">${M.gapList(state.marks).map((g) => `<div class="gap" role="group" aria-label="${gapName(g)}"><span class="name">${gapName(g)}</span><div class="choices">${['turned', 'aligned', 'hidden'].map((s) => choice(g, s)).join('')}</div></div>`).join('')}</div>
        ${added ? `<button class="link" data-do="swap">${t('layer.swap')}</button>` : ''}
        ${enough ? '' : `<p class="warn" role="status">${t('layer.none')}</p>`}
        <div class="actions"><button class="side" data-do="again">${againText()}</button><button class="main" data-do="${!marking ? 'finish' : M.spins(state.marks) ? 'turn' : 'mark'}" ${enough ? '' : 'disabled'}>${t(marking || !enough ? 'layer.next' : 'layer.result')}</button></div></div></section>`;
  },

  turn: () => `<section class="screen turn">${langButton()}${stage(`<div class="ring" role="slider" tabindex="0" aria-label="${t('turn.slider')}" aria-valuemin="-180" aria-valuemax="180"><svg viewBox="0 0 290 44" aria-hidden="true"><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M10 8Q145 56 280 8" stroke="${C.ink}" stroke-width="8"/><path d="M10 8Q145 56 280 8M13 24L10 8L26 6M277 24L280 8L264 6" stroke="#fff" stroke-width="4"/></g><circle r="12" fill="${C.within}" stroke="${C.ink}" stroke-width="3"/></svg></div>
      ${M.slides(state.marks) ? `<button class="over" data-do="over">${t('turn.over')}</button><div class="twist" role="slider" tabindex="0" aria-label="${t('turn.twist')}" aria-valuemin="-180" aria-valuemax="180"><b>${t('turn.twist')}</b><svg viewBox="0 0 290 36" aria-hidden="true"><path d="M20 18H270" stroke="${C.ink}" stroke-width="9" stroke-linecap="round"/><path d="M20 18H270M145 9V27" stroke="#fff" stroke-width="4" stroke-linecap="round"/><circle cy="18" r="14" fill="${C.within}" stroke="${C.ink}" stroke-width="3"/></svg></div>`
    : `<div class="hands" role="group">${[[-1, 'left'], [1, 'right']].map(([hand, name]) => `<button data-do="hand" data-hand="${hand}" aria-pressed="${state.marks.hand === hand}">${t(`turn.${name}`)}</button>`).join('')}</div>`}`)}
    <div class="panel"><h1 tabindex="-1">${t('turn.title')}</h1>${state.message ? `<div class="warn"><p role="status">${t(state.message)}</p>${placedNothing()}</div>` : ''}<p>${t(M.slides(state.marks) ? 'turn.slide' : 'turn.hint')}</p>
      <div class="actions">${M.sides(state.marks).length > 1 ? `<button class="side" data-do="layer">${t('mark.layer')}</button>` : `<button class="side" data-do="again">${againText()}</button>`}<button class="main" data-do="mark">${t('layer.next')}</button></div></div></section>`,

  mark: () => `<section class="screen mark ${state.marks.auto ? 'found-by-app' : ''}">${stage()}
    <div class="panel">${state.marks.auto ? `<div class="checked">${checked()}</div>` : `<h1 tabindex="-1">${t('mark.title')}</h1><p>${t('mark.tip')}</p><div class="row"><p class="counts" role="status"></p><button class="link" data-do="reset">${t('mark.reset')}</button></div>`}
      <div class="warn" ${state.message ? '' : 'hidden'}><p role="alert">${state.message ? t(state.message) : ''}</p>${placedNothing()}</div>
      ${state.marks.auto ? `<div class="row links">${checkLinks()}</div>` : ''}
      <div class="actions">${state.marks.auto ? `<button class="side" data-do="again">${againText()}</button>` : M.spins(state.marks) ? `<button class="side" data-do="turn">${t('mark.turn')}</button>` : `<button class="side" data-do="layer">${t('mark.layer')}</button>`}<button class="main" data-do="check"></button></div></div></section>`,

  colour: () => {
    const gaps = M.turnedGaps(state.marks), pair = M.colourPair(state.marks, gaps[state.gapAt], sample);
    const side = (rgb, label, letter) => { const dark = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2] < 140, name = colourName(rgb); return `<div style="background: rgb(${rgb.map(Math.round).join()}); color: ${dark ? '#fff' : C.ink}"><small><i class="letter">${letter}</i>${label}</small><b>${t(`colour.${name ?? 'unknown'}`)}</b></div>`; };
    return `<section class="screen colour">${stage()}
      <div class="colours">${pair ? `<div class="pair">${pair.map((rgb, i) => side(rgb, t(`colour.${M.partNames(state.marks)[i]}`), 'AB'[i])).join('')}</div>` : ''}
        <div class="below"><h1 tabindex="-1" class="ask">${t('colour.title')}</h1>${gaps.length > 1 ? `<p>${t('colour.gap', { n: state.gapAt + 1, all: gaps.length })}</p>` : ''}
          ${pair ? '' : `<p class="warn" role="status">${t('colour.unseen')}</p>`}
          <div class="row"><button class="link" data-do="mark">${t('colour.back')}</button>${pair ? '' : `<button class="link" data-do="again">${againText()}</button>`}</div>
          <div class="actions"><button class="side" data-do="rematch">${t('colour.wrong')}</button><button class="main" data-do="match" ${pair ? '' : 'disabled'}>${t(state.gapAt + 1 < gaps.length ? 'colour.next' : 'colour.right')}</button></div></div></div></section>`;
  },

  other: () => `<section class="screen other">${stage()}
    <div class="panel"><h1 tabindex="-1">${t('other.title')}</h1><p>${t('other.detail')}</p>
      <div class="row"><button class="link" data-do="mark">${t('colour.back')}</button></div>
      <div class="actions"><button class="side" data-do="answer" data-is="aligned">${t('other.aligned')}</button><button class="main" data-do="answer" data-is="off">${t('other.off')}</button></div></div></section>`,

  result: () => {
    const s = summary(), row = s.rows.find((r) => r.k === state.pick), split = s.kind === 'unsure', other = s.kind === 'other', tips = tipsOff(), side = state.shots.some((x) => x.other === 'off'), left = leftOf(state.shots), open = split || s.kind === 'unseen' || (other && canAdd(s));
    const others = s.rows.filter((r) => r.state === 'aligned'), text = (r) => t(`row.${r.state}`, { pair: pairName(r.k), limit: r.limit }), many = s.rows.filter((r) => r.band !== null).length > 1;
    const line = (r) => {
      if (r.band === null) return `<li>${text(r)}</li>`;
      const label = `${many ? `<b>${Math.round(r.angle)}°</b>` : ''}<span>${text(r)}</span>`;
      return many ? `<li><button data-do="pair" data-k="${r.k}" aria-pressed="${r.k === state.pick}">${label}</button></li>` : `<li><strong>${label}</strong></li>`;
    };
    const rows = [...s.rows.filter((r) => r.state !== 'aligned' || others.length === 1).map(line), ...(others.length > 1 ? [`<li>${t('row.others', { n: others.length })}</li>`] : []),
      ...(tips ? [`<li><strong>${t(state.shots[state.at].tips ? 'tip.row' : 'tip.row.away')}</strong></li>`] : side ? [`<li><strong>${t('other.row')}</strong></li>`] : s.kind !== 'dnf' && M.manySides(state.marks) ? [`<li><strong>${t('other.only')}</strong></li>`] : []), coloursRow(left)];
    const means = otherMeans(s), look = [...(tips ? [`tip.${means}`] : side ? [`other.${means}`] : []), ...(left === 'maybe' ? [`left.look.${means}`] : [])].map((k) => `<p>${t(k, { limit: s.rows[0].limit })}</p>`).join('');
    const wide = row && Math.round(row.angle) > 99 ? 'wide' : '';
    const head = `<div class="head ${wide}">${row ? `<p class="angle">${Math.round(row.angle)}°<small>± ${Math.ceil(row.band - 0.05)}°</small></p>` : ''}<h1 tabindex="-1">${t(`result.${s.kind}`)}</h1></div>`;
    const rules = `<p>${t('result.rules', { rules: s.rules.join(', '), date: dateText(state.lang, RULES.date).replaceAll(' ', '\u00a0') })}</p>`, note = `<p class="aid">${t('result.note')}</p>`;
    const actions = `${open ? `<div class="actions"><button class="main" data-do="more">${t('result.more')}</button></div>` : ''}<div class="actions"><button class="side" data-do="points">${t('result.points')}</button><button class="${open ? 'side next' : 'main'}" data-do="fresh">${t('result.new')}</button></div>`; // in the same place whatever the result is
    const may = `<p><strong>${t('result.may', { list: outcomesText(state.lang, s.possible) })}</strong></p>`;
    const word = (list) => (list.length === 1 && list[0] === 'ok' ? t('result.none') : outcomesText(state.lang, list));
    return `<section class="screen result ${s.kind} ${split ? `from-${s.possible[0]}` : ''}">${langButton()}${stage()}
      <div class="sheet">${head}<ul class="rows">${rows.join('')}</ul>
        ${split ? `<p>${t('result.cross')}</p>${rules}<p class="maybe">${word(s.possible.slice(0, 1))}</p></div><div class="sheet other ${s.possible.length > 2 ? 'long' : ''}"><p class="maybe">${word(s.possible.slice(1))}</p>${note}${actions}`
    : other ? `${may}${look}${rules}${note}${actions}`
    : s.kind === 'unseen' ? `<p>${t('result.missing')}</p>${may}${rules}${note}${actions}`
      : `${rules}${note}${actions}`}</div></section>`;
  },

  points: () => {
    const list = measurements(), { at, pair } = list[state.step];
    return `<section class="screen points-seen">${langButton()}${stage()}
      <div class="panel"><h1 tabindex="-1">${t('points.title')}</h1><p>${t(dialNow().flat ? 'points.scale' : 'points.how')}</p>
        ${list.length > 1 ? `<div class="stepper"><button data-do="step" data-by="-1" aria-label="${t('points.before')}">${arrow('M14 4L7 11L14 18')}</button><p role="status">${pairName(pair.k)} ${Math.round(pair.angle)}°${state.shots.length > 1 ? `<br>${t('points.photo', { n: at + 1, all: state.shots.length })}` : ''}</p><button data-do="step" data-by="1" aria-label="${t('points.after')}">${arrow('M8 4L15 11L8 18')}</button></div>` : `<p><strong>${pairName(pair.k)} ${Math.round(pair.angle)}°</strong></p>`}
        <div class="actions"><button class="side" data-do="edit">${t('points.edit')}</button><button class="main" data-do="result">${t('points.back')}</button></div></div></section>`;
  },
};

function show(screen = state.screen, { focus = screen !== state.screen, keep = false } = {}) {
  if (screen !== state.screen && !keep) state.message = null;
  if (screen !== state.screen && [screen, state.screen].some((x) => x === 'result' || x === 'points')) state.view = null;
  if (screen === 'result' || screen === 'points') openShot(screen);
  if (screen !== state.screen) rest.start();
  if (screen !== 'find') { state.search?.stop(); state.search = null; }
  if (state.screen === 'other' && screen !== 'other') state.view = null;
  if (!['colour', 'other'].includes(screen)) { state.other?.stop(); state.other = null; }
  state.screen = screen;
  if (screen === 'mark') comparePairs();
  document.documentElement.lang = state.lang;
  app.innerHTML = SCREENS[screen]();
  if (focus) $('h1')?.focus({ preventScroll: true });
  if (screen === 'shoot') startCamera(); else stopCamera();
  if ($('.stage')) { fitStage(); placeLabels(); drawStage(); }
  if (screen === 'mark' && allAtOnce()) lookForOther(); // after this screen comes the result
  back(level(facts()));
  renew();
}

// ---------------------------------------------------------------- the phone's Back button
const facts = () => ({ screen: state.screen, page: state.page, direct: state.direct, from: state.from, plan: !!state.plan, editing: !!state.undo, auto: !!state.marks?.auto, spins: !!state.marks && M.spins(state.marks), sides: state.marks ? M.sides(state.marks).length : 1 });
function goBack() {
  const { screen } = state, to = above(facts())?.screen;
  if (screen === 'read') { if (to === 'read') DO.topics(); else DO.leave(); } else if (to === 'start') DO.home();
  else if (to === 'result') { if (state.undo) DO.keep(); else DO.result(); } else if (to === 'shoot') { if (screen === 'result') DO.fresh(); else if (screen === 'pick') DO.begin(); else DO.again(); } else if (to) show(to);
}
const back = keepBack({ history, listen: (f) => addEventListener('popstate', f), up: goBack });

// ---------------------------------------------------------------- camera and photo
async function startCamera() {
  drawGuide();
  if (!state.camera) {
    const asked = (state.asking ??= openCamera(navigator.mediaDevices)), r = await asked;
    if (state.asking === asked) state.asking = null;
    if (state.screen !== 'shoot') { if (r.ok && r.stream !== state.camera) closeCamera(r.stream); return; }
    if (!r.ok) { if (state.message !== 'shoot.unreadable') state.message = `shoot.${r.reason}`; state.noCamera = true; app.innerHTML = SCREENS.shoot(); drawGuide(); return; }
    state.camera = r.stream;
    if (state.noCamera) { state.noCamera = false; app.innerHTML = SCREENS.shoot(); drawGuide(); }
  }
  const video = $('video');
  // the box gets the shape of the camera picture, so that what shows is what the photo will have
  video.onresize = () => { if (video.videoWidth && video.isConnected) { $('.live').style.aspectRatio = `${video.videoWidth} / ${video.videoHeight}`; drawGuide(); } };
  video.srcObject = state.camera; video.hidden = false;
  video.play().catch(() => {});
  startWatch(video);
}
function stopCamera() { stopWatch(); closeCamera(state.camera); state.camera = null; }
function stopWatch() { state.watch?.stop(); state.watch = null; state.live = null; }
/** The camera looks for the puzzle until it caught one or the screen changes. It rests while the phone's own photo list is open. */
function startWatch(video) {
  stopWatch();
  if (!catches()) return;
  const { puzzle, option, pose, plan } = guide(), ready = () => !state.choosing && video.videoWidth > 0 && video.readyState > 1;
  const aimed = () => { const { width: w, height: h } = $('.live').getBoundingClientRect(), whole = { w: video.videoWidth, h: video.videoHeight }; return { at: fromGuide({ w, h }, whole, EDGE, FOOT), circle: fromAim(circleIn(w, h - FOOT, EDGE), { w, h }, whole) }; };
  const mine = watch({
    puzzle,
    picture: () => (ready() ? smaller(video, video.videoWidth, video.videoHeight, LOOK.aimed) : null),
    still: () => { if (!ready()) return null; const photo = frameOf(video); return { photo, picture: smaller(photo, photo.width, photo.height, LOOK.aimed) }; },
    letGo: (photo) => { photo.width = 0; photo.height = 0; }, // a canvas of a full photo is large, and a phone is slow to clear it away
    fits: (found) => { const m = M.placed(guide(), found, () => [128, 128, 128]); return !!m && (puzzle !== 'skewb' || M.comparable(m)) && (!plan || M.numbered(m).why !== 'other'); }, // enough corners in view, one colour on both parts of a Skewb, and on an added photo layers that can be those of the first; the colours do not matter for that
    search: (picture, n) => findFirst(picture, tasksFor({ puzzle, option, pose, plan }, n, aimed()), { good: (found) => sureEnough(found, puzzle) }),
    advise: (found, picture) => wayToMove(found, picture, puzzle, aimed().circle),
    needs: (way, picture) => needs(way, picture, aimed().circle),
    sees: (picture) => !!spotByColour(picture, aimed().circle),
    otherView: (before, picture) => otherView(before, picture, aimed().circle),
    follower: () => { const line = followInBackground(); return { stop: line.stop, step: (picture, how) => line.step(picture, { puzzle, ...how }) }; },
    changed: (live) => { state.live = live; drawLive(); },
    async caught({ photo, state: caught }) {
      const file = await toPhotoFile(photo).catch(() => null), still = () => state.watch === mine && !state.choosing;
      if (file && still()) await usePhoto(file, { caught, still }); else if (state.watch === mine) startWatch(video);
    },
  });
  state.watch = mine;
}

/** aimed: just taken with the side chosen; place: where the circle on the camera was; guided: where the outline was; caught: where the live camera found the puzzle on it; still: whether it is wanted once it is open. */
async function usePhoto(blob, { aimed = false, place = null, guided = null, caught = null, still = () => true } = {}) {
  const url = URL.createObjectURL(blob), img = new Image();
  img.src = url;
  try { await img.decode(); if (!img.naturalWidth) throw new Error('empty'); } catch {
    URL.revokeObjectURL(url); if (state.screen === 'shoot') { state.message = 'shoot.unreadable'; show('shoot', { keep: true }); } return;
  }
  if (state.screen !== 'shoot' || !still()) { URL.revokeObjectURL(url); return; } // went back while it was being opened
  dropPhoto(); if (!caught) last.forget(); // nobody asked for a caught photo, so the result before it stays until this one is confirmed
  const w = img.naturalWidth, h = img.naturalHeight, long = Math.max(w, h), k = Math.min(1, 1200 / long), c = document.createElement('canvas');
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, c.width, c.height);
  state.photo = { url, w, h, long, small: g.getImageData(0, 0, c.width, c.height), caught: !!caught };
  state.marks = M.spins(guide()) ? M.setTurn(guide(), { place }) : M.clear(guide()); state.view = null; state.at = null;
  const marks = caught && M.placed(state.marks, { ...caught, sure: true }, sample);
  if (checkPlaced(marks)) return;
  const next = M.spins(state.marks) ? 'turn' : aimed && M.oneGap(state.marks) ? 'mark' : 'layer'; // taken with the outline in view: the side is known
  if (canFind(state.marks)) await lookForCorners(img, next, guided, place); else show(next);
}
/** Shows the points the app placed. On an added photo the layers get the numbers of the first; where that is not clear a person says so first. False: they are no use. */
function checkPlaced(marks) {
  if (marks) marks = paired(marks, sample);
  const n = marks && (marks.plan ? M.numbered(marks) : { marks });
  if (!n || n.why === 'other') return false;
  state.marks = n.marks ?? marks; state.view = null; show(n.marks ? 'mark' : 'layer'); return true;
}
/** The photo for the search, `size` pixels on its long side. */
function pictureOf(img, size) {
  return smaller(img, state.photo.w, state.photo.h, size);
}
const paper = document.createElement('canvas');
function smaller(img, w, h, size) {
  const c = paper, k = size / Math.max(w, h);
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height);
  const { data, width, height } = g.getImageData(0, 0, c.width, c.height);
  return { data, width, height };
}
/** While a person checks the colours, the app looks whether another side, or a tip, is off too. */
function lookForOther() {
  state.other?.stop(); state.other = null;
  const { photo, marks } = state;
  if (!(M.hasTips(marks) || (M.manySides(marks) && !state.shots.some((s) => s.other === 'off'))) || !M.canMark(marks)) return;
  const other = { photo, stop: () => {}, found: null };
  state.other = other;
  other.done = (async () => {
    const img = new Image(); img.src = photo.url; await img.decode();
    if (state.other !== other) return;
    const size = Math.min(LOOK.any, Math.max(LOOK.aimed, 650 / spanOf(M.outline(marks)))), search = findInBackground(pictureOf(img, size), { second: true, puzzle: marks.puzzle, option: marks.option, gaps: M.cuts(marks), pose: marks.pose }, { patience: WAIT });
    other.stop = search.stop; other.found = await search.done;
  })().catch(() => {}); // without an answer the result still says to look at the other sides
}
/** The app places the points first, and a person checks them. Not sure or no answer: on by hand, on the screen `next`. */
async function lookForCorners(img, next, guided, place) {
  const { puzzle, option, pose, plan } = state.marks, task = { puzzle, option, place: place ?? undefined, start: guided ? aimedPose(guide().pose, guided) : pose, aimed: !!guided };
  const search = { next, ...findFirst(pictureOf(img, guided ? LOOK.aimed : LOOK.any), waysToLook(puzzle, option, { known: !!plan }).map((way) => ({ ...task, ...way }))) };
  state.search = search; show('find');
  const found = await search.done, marks = found?.sure ? M.placed(state.marks, found, sample) : null;
  if (state.search !== search) return; // a person went on meanwhile
  if (!checkPlaced(marks)) { state.message = `none.${next}`; show(next, { keep: true }); }
}
/** The photo lives in memory only, and is let go as soon as it is not needed. */
function dropPhoto() {
  if (state.photo && !state.shots.some((s) => s.photo === state.photo)) URL.revokeObjectURL(state.photo.url);
  state.photo = null; state.marks = null; state.view = null;
}
/** Clears the table for the next puzzle; the result can still be brought back. */
function setAside() { const { shots, puzzle, pick } = state; dropPhoto(); last.keep({ shots, puzzle, pick }); Object.assign(state, { shots: [], at: null, slot: null, plan: null, guide: null, pick: null, step: 0 }); }
/** The person has confirmed the points and colours on this photo. Another side that seems off is asked about before any result; a tip is only pointed out on it. */
async function finish() {
  const { other, photo } = state;
  if (other?.photo === photo) {
    $$('.actions button').forEach((b) => { b.disabled = true; });
    await other.done;
    if (state.other !== other) return; // a person went back meanwhile
    if (other.found && !M.hasTips(state.marks)) { state.view = null; show('other'); return; }
  }
  complete(null, other?.photo === photo ? other.found : null);
}
function complete(answer = null, tips = null) {
  const reading = readMarks(state.marks, state.photo.w, state.photo.h);
  if (!reading.ok) { refuse(reading); return; }
  last.forget();
  const shot = { photo: state.photo, marks: state.marks, reading, other: answer, tips, colours: settled(movesLeft(state.marks, sample, { without: tips?.dirs })) };
  state.shots.splice(state.slot ?? state.shots.length, 0, shot);
  Object.assign(state, { slot: null, undo: null, plan: null, pick: null, other: null });
  show('result');
}
function refuse(r) { state.bad = r.worst ?? null; state.message = r.problem !== 'bad-fit' ? 'mark.few' : r.worst ? 'mark.bad' : 'mark.badall'; show('mark', { keep: true }); }
/** Without its reading a photo no longer counts, until it is confirmed again. */
function reopen() { const [shot] = state.shots.splice(state.at, 1); state.slot = state.at; state.undo = shot; state.at = null; state.photo = shot.photo; state.marks = shot.marks; }

function sample(u, v) {
  const { small, w, h, long } = state.photo, x = Math.round(((u * long + w / 2) / w) * small.width), y = Math.round(((v * long + h / 2) / h) * small.height), sum = [0, 0, 0];
  let n = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const a = x + i, b = y + j;
    if (a < 0 || b < 0 || a >= small.width || b >= small.height) continue;
    for (let c = 0; c < 3; c++) sum[c] += small.data[4 * (b * small.width + a) + c];
    n++;
  }
  return n ? sum.map((s) => s / n) : [128, 128, 128];
}

// ---------------------------------------------------------------- drawing
const path = (points, at) => points.map((q, i) => `${i ? 'L' : 'M'}${at(q).map((x) => x.toFixed(1)).join(' ')}`).join('') + 'Z';
const onStage = (q) => toScreen(state.view, q.u * state.photo.long + state.photo.w / 2, q.v * state.photo.long + state.photo.h / 2);

/** Corners with their place on the screen; one that waits at the edge is moved from there. */
const cornersOnStage = () => M.handles(state.marks).map((h) => {
  const at = onStage(h), [x, y] = h.pinned ? at : reachable(state.view, ...at);
  if (x === at[0] && y === at[1]) return { ...h, x, y };
  const [px, py] = toPhoto(state.view, x, y), { w, h: tall, long } = state.photo;
  return { ...h, x, y, u: (px - w / 2) / long, v: (py - tall / 2) / long };
});

/** Puts the photo and marks to look at in place, without closing the others. */
function openShot(screen) {
  if (screen === 'points') { const one = measurements()[state.step]; state.at = one.at; state.pick = one.pair.k; } else {
    const rows = summary().rows.filter((r) => r.band !== null);
    if (!rows.some((r) => r.k === state.pick)) state.pick = rows[0]?.k ?? null;
    const found = measurements().filter((x) => x.pair.k === state.pick).at(-1);
    state.at = found?.at ?? 0;
  }
  const { photo, marks } = state.shots[state.at];
  if (photo !== state.photo) state.view = null;
  state.photo = photo; state.marks = marks;
}
/** The dial for the pair being looked at, and whether a straight scale has to stand in for it: { d, flat, gap, angle, off, limit }, or null. */
function dialNow() {
  if (state.pick === null) return null;
  const row = state.screen === 'points' ? measurements()[state.step].pair : summary().rows.find((r) => r.k === state.pick);
  const { gap } = M.gapList(state.marks).find((g) => g.k === state.pick), d = dial(state.marks, gap);
  return { d, flat: isFlat(d), gap, angle: row.angle, off: row.band ?? band(row), limit: row.limit };
}
function drawDial({ d, angle, off, limit }) {
  const wide = d.outer - d.inner, at = (r, a) => onStage(d.at(r, a)), arc = (r, a, b, n = 60) => Array.from({ length: n + 1 }, (_, i) => at(r, a + ((b - a) * i) / n));
  const pts = (list) => list.map((q) => q.map((x) => x.toFixed(1)).join(',')).join(' '), size = Math.min(16, Math.max(9, 0.33 * Math.hypot(...at(d.inner, limit).map((x, i) => x - at(d.outer, limit)[i])))), [cx, cy] = at(0, 0);
  const text = (r, a, s, px, fill) => { const [x, y] = at(r, a); return `<text x="${x.toFixed(1)}" y="${(y + px * 0.34).toFixed(1)}" text-anchor="middle" font-size="${px}" font-weight="800" fill="${fill}">${s}</text>`; };
  const ray = (a, r) => { const [x, y] = at(r, a); return `<path d="M${cx} ${cy}L${x} ${y}" stroke="${C.ink}" stroke-opacity=".6" stroke-width="5" stroke-linecap="round"/><path d="M${cx} ${cy}L${x} ${y}" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`; };
  let o = `<polygon points="${pts([...arc(d.outer, 0, limit), ...arc(d.inner, limit, 0)])}" fill="${C.within}" fill-opacity=".93"/><polygon points="${pts([...arc(d.outer, limit, 180), ...arc(d.inner, 180, limit)])}" fill="${C.over}" fill-opacity=".9"/><polygon points="${pts([...arc(d.outer, 0, 180), ...arc(d.inner, 180, 0)])}" fill="none" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/>`;
  for (let a = 15; a < 180; a += 15) {
    if (a === limit) continue;
    const fill = a < limit ? C.ink : C.onOver, [x1, y1] = at(d.outer, a), [x2, y2] = at(d.outer - wide * (a % 30 ? 0.18 : 0.3), a);
    o += `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${fill}" stroke-width="2"/>`;
    if (a % 30 === 0 && Math.abs(a - limit) > 8) o += text(d.inner + wide * 0.36, a, a, size, fill);
  }
  o += ray(0, d.outer) + ray(limit, d.outer + wide * 0.18);
  o += `<polygon points="${pts([[cx, cy], ...arc(d.outer + wide * 0.1, angle - off, angle + off, 8)])}" fill="${C.ink}" stroke="#fff" stroke-width="2" stroke-linejoin="round"/><circle cx="${cx}" cy="${cy}" r="7" fill="${C.ink}" stroke="#fff" stroke-width="2.5"/>`;
  const [x, y] = at(d.outer + wide * 0.6, limit);
  return `${o}<text x="${x}" y="${y + 8}" text-anchor="middle" font-size="23" font-weight="800" fill="#fff" stroke="${C.ink}" stroke-width="4" paint-order="stroke">${limit}</text>`;
}
/** Where the straight scale stands: above the slanted edge of the sheet or panel. */
function barBox({ w, h }) { const low = h < 400, tall = low ? 26 : 34; return { x: 26, w: w - 52, y: h - (state.screen === 'result' ? SLANT : 48) - (low ? 8 : 14) - tall, h: tall, top: low ? 16 : 70 }; }
/** The scale, and on the photo the two faces of one colour that the angle is between. */
function drawBar({ d, gap, angle, off, limit }) {
  const { x, y, w, h } = barBox(state.view.stage), b = bar({ limit, angle, off }), at = (p) => (x + w * p).toFixed(1), all = M.outline(state.marks), order = [...new Set(all.map((f) => f.block))];
  const faces = comparedFaces(state.marks, gap, d.face).map((f, i) => {
    const cover = all.filter((g) => order.indexOf(g.block) > order.indexOf(f.block)).map((g) => `<path d="${path(g.points, onStage)}" fill="#000"/>`).join(''), line = path(f.points, onStage), colour = i ? C.within : '#fff';
    return `<mask id="c${i}" maskUnits="userSpaceOnUse" x="-5000" y="-5000" width="10000" height="10000"><path d="M-5000-5000H5000V5000H-5000Z" fill="#fff"/>${cover}</mask><g mask="url(#c${i})" stroke-linejoin="round"><path d="${line}" fill="${colour}" fill-opacity=".35" stroke="${C.ink}" stroke-width="7"/><path d="${line}" fill="none" stroke="${colour}" stroke-width="4"/></g>`;
  }).join('');
  const box = (from, to, more, grow = 0) => `<rect x="${at(from)}" y="${y - grow}" width="${(w * (to - from)).toFixed(1)}" height="${h + 2 * grow}" ${more}/>`;
  const number = (p, s) => `<text x="${at(p)}" y="${y + h / 2 + 5.5}" dx="${p === 0 ? 6 : p === 1 ? -6 : 0}" text-anchor="${p === 0 ? 'start' : p === 1 ? 'end' : 'middle'}" font-size="16" font-weight="800" fill="${p < b.limit ? C.ink : C.onOver}">${s}</text>`;
  return faces + box(0, b.limit, `fill="${C.within}"`) + box(b.limit, 1, `fill="${C.over}"`) + box(0, 1, 'fill="none" stroke="#fff" stroke-width="2"') + b.ticks.map((q) => number(q.x, q.n)).join('')
    + `<path d="M${at(b.limit)} ${y - 7}V${y + h + 7}" stroke="${C.ink}" stroke-width="6"/><path d="M${at(b.limit)} ${y - 6}V${y + h + 6}" stroke="#fff" stroke-width="3"/>${box(...b.needle, `fill="${C.ink}" stroke="#fff" stroke-width="2"`, 5)}`
    + `<text x="${at(b.limit)}" y="${y - 13}" text-anchor="middle" font-size="23" font-weight="800" fill="#fff" stroke="${C.ink}" stroke-width="4" paint-order="stroke">${limit}</text>`;
}
const drawMeasure = (now) => (now.flat ? drawBar(now) : drawDial(now));
/** Shows the dial as large as fits above the sheet. */
function frameDial(size) {
  const now = dialNow(), { photo, marks } = state, spots = [...M.outline(marks), ...(state.screen === 'result' ? state.shots[state.at].tips?.faces ?? [] : [])].flatMap((f) => f.points);
  if (now && !now.flat) for (let a = 0; a <= 180; a += 10) spots.push(now.d.at(now.d.outer * (Math.abs(a - now.limit) < 10 ? 1.22 : 1.03), a));
  const xs = spots.map((q) => q.u * photo.long + photo.w / 2), ys = spots.map((q) => q.v * photo.long + photo.h / 2);
  const free = now?.flat ? (({ y, top }) => ({ t: top, b: y - 40 }))(barBox(size)) : { t: 70, b: size.h - (state.screen === 'result' ? SLANT - 14 : 40) };
  return frameView(photo, size, { l: Math.min(...xs), r: Math.max(...xs), t: Math.min(...ys), b: Math.max(...ys) }, { l: 14, r: size.w - 14, ...free });
}

const ring = (c, w, colour, more = '') => `<circle cx="${c.x}" cy="${c.y}" r="${c.r}" fill="none" stroke="${colour}" stroke-width="${w}" ${more}/>`;
/** The circle to fill; once the puzzle is found its outline, and around it how long it was held still. Never an angle: nobody has checked it yet. */
function drawLive() {
  const svg = $('.guide'), video = $('video');
  if (!svg) return;
  const { width: w, height: h } = svg.getBoundingClientRect(), c = circleIn(w, h - FOOT, EDGE), { mode, way, says: said, state: found, held } = state.live ?? { mode: 'look' };
  if (mode === 'got') {
    const px = Math.max(w / video.videoWidth, h / video.videoHeight) * Math.max(video.videoWidth, video.videoHeight), all = 2 * Math.PI * c.r, part = `transform="rotate(-90 ${c.x} ${c.y})" stroke-linecap="round" stroke-dasharray="${all * held} ${all}"`;
    const m = M.setOption(M.newMarks(state.puzzle), found.option), seen = { ...m, gaps: m.gaps.map((_, i) => (found.gaps.includes(i) ? 'turned' : 'aligned')), pose: found.pose };
    svg.innerHTML = ring(c, 7, `${C.ink}88`) + ring(c, 4, '#ffffff88') + (held ? ring(c, 11, C.ink, part) + ring(c, 7, C.third, part) : '') + sketch(M.drawing(seen), (q) => [w / 2 + q.u * px, h / 2 + q.v * px], { id: 'g', tint: 0.32 });
    svg.dataset.at = '';
  } else {
    const at = `${way ?? (state.live ? 'busy' : 'still')} ${c.x} ${c.y} ${c.r}`, all = 2 * Math.PI * c.r, part = `stroke-linecap="round" stroke-dasharray="${all * 0.22} ${all}"`;
    // While it searches a part goes round, in white: yellow is for holding still. Drawn once, so that it does not jump back when the words change. It stops for an arrow: one thing moves at a time.
    if (svg.dataset.at !== at) svg.innerHTML = way ? ring(c, 7, `${C.ink}88`) + ring(c, 4, '#ffffff88') + wayPicture(way, c) : state.live ? `${ring(c, 7, `${C.ink}88`)}${ring(c, 4, '#ffffff88')}<g class="searching" style="transform-origin:${c.x}px ${c.y}px">${ring(c, 10, C.ink, part)}${ring(c, 6, '#fff', part)}</g>` : ring(c, 7, `${C.ink}88`) + ring(c, 4, '#fff');
    svg.dataset.at = at;
  }
  const says = $('.seen'), take = $('[data-do=take]');
  says.dataset.mode = mode;
  if (says.textContent !== liveText()) { says.textContent = liveText(); $('.note').textContent = liveNote(); }
  take.className = mode === 'none' || said === 'flat' ? 'main self' : 'side self';
}
function drawGuide() {
  const svg = $('.guide');
  if (!svg) return;
  if (catches()) { drawLive(); return; }
  const box = svg.getBoundingClientRect(), at = guideAt(box.width, box.height, EDGE, FOOT);
  if (M.spins(guide())) { const c = circleIn(box.width, box.height, EDGE); svg.innerHTML = ring(c, 7, `${C.ink}88`) + ring(c, 4, '#fff'); return; }
  svg.innerHTML = sketch(M.drawing(guide()), at, { id: 'g' });
}
/** Where the outline to turn stands on the stage: below the language button and above the ring and what is under it. */
const turnBox = ({ w, h }) => { const top = 40, foot = M.slides(state.marks) ? 184 : 164, r = Math.max(40, Math.min(w * 0.42, (h - top - foot) / 2)); return { x: w / 2, y: top + (h - top - foot) / 2, r }; };
function turn(change) { state.marks = M.setTurn(state.marks, change); fitStage(); drawStage(); }
const moveUnder = (by) => turn({ place: moveAim(state.view, state.marks.place, turnBox(state.view.stage), by) });
const spanOf = (faces) => { const { l, r, t: top, b } = boxOf(faces); return Math.max(r - l, b - top) / state.photo.long; };
/** The box around faces on the photo, in its pixels. */
function boxOf(faces) { const { w, h, long } = state.photo, xs = faces.flatMap((f) => f.points.map((q) => q.u * long + w / 2)), ys = faces.flatMap((f) => f.points.map((q) => q.v * long + h / 2)); return { l: Math.min(...xs), r: Math.max(...xs), t: Math.min(...ys), b: Math.max(...ys) }; }
/** The circles with their letters, as they are in the list below the photo. */
const circle = (q) => { const [x, y] = onStage(q); return `<g class="pair-mark"><circle cx="${x}" cy="${y}" r="14" fill="none" stroke="${C.ink}" stroke-width="7"/><circle cx="${x}" cy="${y}" r="14" fill="none" stroke="#fff" stroke-width="3.5"/><text x="${x}" y="${y + 6}" text-anchor="middle" font-size="17" font-weight="800" fill="#fff" stroke="${C.ink}" stroke-width="4" paint-order="stroke">${q.letter}</text></g>`; };
const comparePairs = () => { state.pairs = state.marks.auto && M.needsColours(state.marks) ? compare(state.marks, sample, { only: matching(), ...(state.view ? { apart: ROOM / (state.view.scale * state.photo.long) } : {}) }) : null; };
/** With a move left not all of a side has its colour: the places that do. Read once for marks that stay as they are. */
const matches = new WeakMap();
function matching() { if (!matches.has(state.marks)) { const read = movesLeft(state.marks, sample); matches.set(state.marks, read && !read.round ? read.match : {}); } return matches.get(state.marks); }
/** The numbers and circles stay at one place on the photo until a point is let go. */
function placeLabels() {
  state.labels = [];
  if (state.screen === 'mark') comparePairs();
  if (state.screen !== 'mark' || !state.marks.auto || M.pairNames(state.marks) === 'slash') return;
  const { w, h, long } = state.photo, faces = M.layerOutlines(state.marks).filter((f) => f.face !== null).map((f) => ({ layer: f.layer, points: f.points.map(onStage) }));
  const taken = [...cornersOnStage().map((c) => [c.x, c.y]), ...(allAtOnce() ? state.pairs.list.flatMap((c) => c.spots).map(onStage) : [])];
  state.labels = labelSpots(faces, taken).map(({ layer, x, y }) => { const [px, py] = toPhoto(state.view, x, y); return { n: M.layerNumber(state.marks, layer), u: (px - w / 2) / long, v: (py - h / 2) / long }; });
}
const number = ({ n, u, v }, size) => { const [x, y] = onStage({ u, v }); return `<text x="${x}" y="${y + 6}" text-anchor="middle" font-size="${size}" font-weight="800" fill="#fff" stroke="${C.ink}" stroke-width="${size / 4}" paint-order="stroke">${n}</text>`; };
function fitStage() {
  const box = $('.stage').getBoundingClientRect(), size = { w: box.width, h: box.height };
  if (state.screen === 'turn') { state.view = aim(state.photo, size, state.marks.place, turnBox(size)); return; }
  if (state.screen === 'mark' && state.marks.auto && !state.view) { state.view = frameView(state.photo, size, boxOf(M.outline(state.marks)), { l: MARGIN, r: size.w - MARGIN, t: MARGIN, b: size.h - 40 - MARGIN }); return; }
  if (state.screen === 'other' && !state.view) { state.view = frameView(state.photo, size, boxOf([...M.outline(state.marks), ...state.other.found.faces]), { l: EDGE, r: size.w - EDGE, t: EDGE, b: size.h - 48 - EDGE }); return; }
  if (state.screen === 'result' || state.screen === 'points') { if (!state.view || state.view.stage.w !== size.w || state.view.stage.h !== size.h) state.view = frameDial(size); return; }
  state.view = state.view ? refitView(state.view, size) : fitView(state.photo, size);
}
/** What is off as well and was not measured, in yellow. */
function drawOther({ faces, over }) {
  const all = faces.map((f) => path(f.points, onStage)).join('');
  return `<mask id="o" maskUnits="userSpaceOnUse" x="-5000" y="-5000" width="10000" height="10000"><path d="M-5000-5000H5000V5000H-5000Z" fill="#fff"/>${over.map((f) => `<path d="${path(f.points, onStage)}" fill="#000"/>`).join('')}</mask><g mask="url(#o)" stroke-linejoin="round"><path d="${all}" fill="${C.third}" fill-opacity=".22" stroke="${C.ink}" stroke-width="7.5"/><path d="${all}" fill="none" stroke="${C.third}" stroke-width="4"/></g>`;
}
/** A piece whose colour does not match the rest of its side. */
function wrongPiece(q) {
  const [x, y] = onStage(q), r = Math.max(5, Math.min(11, state.view.scale * state.photo.long * 0.016));
  return [[0.68, C.ink], [0.36, C.third]].map(([w, c]) => ring({ x, y, r }, r * w, c)).join('');
}
function drawStage() {
  const v = state.view, m = state.marks, lines = $('svg.lines');
  Object.assign($('img.photo').style, { width: `${state.photo.w}px`, height: `${state.photo.h}px`, transform: `translate(${v.x}px, ${v.y}px) scale(${v.scale})` });
  const double = (d, w, fill = 'none', op = 0) => `<path d="${d}" fill="${fill}" fill-opacity="${op}" stroke="${C.ink}" stroke-opacity=".7" stroke-width="${w + 2}" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#fff" stroke-width="${w}" stroke-linejoin="round"/>`;
  if (state.screen === 'layer') {
    lines.innerHTML = sketch(M.layerOutlines(m), onStage, { id: 'l', width: 1.6, tint: 0.6 })
      + M.layerLabels(m).map((l) => number(l, 17)).join('');
    return;
  }
  if (state.screen === 'turn') {
    lines.innerHTML = sketch(M.drawing(m), onStage, { id: 't' });
    const along = (m.spin + 180) / 360, knob = $('.ring circle');
    knob.setAttribute('cx', 10 + 270 * along); knob.setAttribute('cy', 8 + 96 * along * (1 - along)); $('.ring').setAttribute('aria-valuenow', Math.round(m.spin));
    if (M.slides(m)) { $('.twist circle').setAttribute('cx', 145 + (125 * m.twist) / 180); $('.twist').setAttribute('aria-valuenow', Math.round(m.twist)); }
    $$('[data-hand]').forEach((b) => b.setAttribute('aria-pressed', Number(b.dataset.hand) === m.hand));
    return;
  }
  if (state.screen === 'result') { const now = dialNow(), { tips } = state.shots[state.at]; lines.innerHTML = (tips ? drawOther(tips) : '') + (now ? drawMeasure(now) : '') + circled().map(wrongPiece).join(''); return; }
  if (state.screen === 'find') { lines.innerHTML = ''; return; }
  if (state.screen === 'other') {
    lines.innerHTML = drawOther(state.other.found);
    return;
  }
  // Lines of a part behind another one are cut off where the nearer part covers them.
  const faces = M.outline(m), order = [...new Set(faces.map((f) => f.block))];
  lines.innerHTML = order.map((block, i) => {
    const cover = faces.filter((f) => order.indexOf(f.block) > i).map((f) => `<path d="${path(f.points, onStage)}" fill="#000" stroke="#000"/>`).join('');
    return `<mask id="m${i}" maskUnits="userSpaceOnUse" x="-5000" y="-5000" width="10000" height="10000"><path d="M-5000-5000H5000V5000H-5000Z" fill="#fff"/>${cover}</mask><g mask="url(#m${i})">${faces.filter((f) => f.block === block && f.face !== null).map((f) => double(path(f.points, onStage), 1.4)).join('')}</g>`;
  }).join('');
  if (state.screen === 'colour') lines.innerHTML += compare(m, sample, { apart: ROOM / (v.scale * state.photo.long), gaps: [M.turnedGaps(m)[state.gapAt]], only: matching() }).list[0].spots.map(circle).join('');
  if (state.screen === 'points') {
    const order = [...new Set(m.pins.map((p) => p.block))].sort((a, b) => a - b), shape = ['<circle r="7"', '<rect x="-7" y="-7" width="14" height="14"', '<rect x="-6" y="-6" width="12" height="12" transform="rotate(45)"'], fill = ['#fff', C.within, C.third];
    lines.innerHTML += drawMeasure(dialNow()) + m.pins.map((p) => { const [x, y] = onStage(p), i = order.indexOf(p.block) % 3; return `<g transform="translate(${x} ${y})">${shape[i]} fill="${fill[i]}" stroke="${C.ink}" stroke-width="2"/></g>`; }).join('');
  }
  if (state.screen === 'mark') { lines.innerHTML += state.labels.map((l) => number(l, 19)).join('') + (allAtOnce() ? state.pairs.list.flatMap((c) => c.spots).map(circle).join('') : ''); drawPoints(); }
}
function drawPoints() {
  const list = cornersOnStage(), box = $('.points'), focused = document.activeElement?.dataset?.key, order = [...new Set(list.map((h) => h.block))], nth = {};
  box.innerHTML = list.map((h) => {
    const { x, y } = h, key = `${h.block} ${h.id}`, part = order.indexOf(h.block), n = (nth[part] = (nth[part] ?? 0) + 1), bad = state.bad && state.bad.block === h.block && state.bad.id === h.id;
    return `<button class="point p${part} ${h.pinned ? 'done' : ''} ${bad ? 'bad' : ''} ${state.held === key ? 'held' : ''}" style="left: ${x}px; top: ${y}px" data-key="${key}" aria-label="${t('mark.point', { part: part + 1, n })}, ${t(h.pinned ? 'mark.placed' : 'mark.free')}"><i></i></button>`;
  }).join('');
  if (focused) $$('.point').find((b) => b.dataset.key === focused)?.focus({ preventScroll: true });
  const p = M.progress(state.marks), main = $('[data-do=check]');
  if ($('.counts')) $('.counts').innerHTML = p.blocks.map((b, i) => `<span class="p${i}">${t('mark.part', { part: i + 1, done: b.done })}</span>`).join('');
  main.disabled = !p.ready;
  main.textContent = p.ready ? t(allAtOnce() ? 'colour.right' : M.needsColours(state.marks) ? 'mark.next' : 'mark.measure') : t('mark.left', { n: p.left });
}
function drawLoupe(h) {
  const box = $('.loupe');
  box.hidden = !h;
  if (!h) return;
  const { photo, view } = state, k = Math.min(view.scale * LOUPE_ZOOM, 1.5), x = h.u * photo.long + photo.w / 2, y = h.v * photo.long + photo.h / 2, r = box.clientWidth / 2, [sx, sy] = onStage(h);
  Object.assign(box.querySelector('img').style, { width: `${photo.w}px`, height: `${photo.h}px`, transform: `translate(${r - x * k}px, ${r - y * k}px) scale(${k})` });
  box.classList.toggle('right', sx < 190 && sy < 220);
}

// ---------------------------------------------------------------- dragging
const fingers = new Map();
let holding = null;
const find = (key) => cornersOnStage().find((h) => `${h.block} ${h.id}` === key);
function place(key, u, v) {
  const h = find(key), max = (side) => side / state.photo.long / 2, into = (x, m) => Math.min(Math.max(x, -m), m);
  state.marks = M.drag(state.marks, h.block, h.id, into(u, max(state.photo.w)), into(v, max(state.photo.h)));
  if (state.bad) { state.bad = null; state.message = null; $('.warn').hidden = true; }
}
const local = (e) => { const b = $('.stage').getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };

app.addEventListener('pointerdown', () => { state.choosing = false; }, true); // the page can be touched, so no list is open
app.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('.stage') || e.target.closest('.hands, .over') || state.screen === 'result') return; // the result keeps its frame
  const [x, y] = local(e);
  e.target.closest('.stage').setPointerCapture?.(e.pointerId);
  const slider = !!e.target.closest('.twist');
  fingers.set(e.pointerId, { x, y, at: e.timeStamp, slider });
  if (fingers.size > 1) { release(false); return; }
  if (slider) twistTo(e.clientX);
  if (state.screen !== 'mark') return;
  const near = M.grab(cornersOnStage(), x, y, REACH);
  if (near) { holding = { id: e.pointerId, key: `${near.block} ${near.id}`, before: state.marks, u: near.u, v: near.v }; state.held = holding.key; drawPoints(); drawLoupe(near); }
});
app.addEventListener('pointermove', (e) => {
  const f = fingers.get(e.pointerId);
  if (!f) return;
  const [x, y] = local(e), dx = x - f.x, dy = y - f.y, ms = e.timeStamp - f.at;
  if (holding?.id === e.pointerId) {
    const [px, py] = dragStep(state.view, dx, dy, ms);
    holding.u += px / state.photo.long; holding.v += py / state.photo.long;
    place(holding.key, holding.u, holding.v);
    const h = find(holding.key); holding.u = h.u; holding.v = h.v;
    drawStage(); drawLoupe(h);
  } else if (f.slider) { if (fingers.size === 1) twistTo(e.clientX); } else if (state.screen === 'turn' && fingers.size === 1) turn({ spin: state.marks.spin + (dx * 360) / ($('.ring').clientWidth * (270 / 290)) }); // the knob stays with the finger
  else if (fingers.size === 1) { state.view = pan(state.view, dx, dy); drawStage(); } else {
    const other = [...fingers].find(([id]) => id !== e.pointerId)[1], was = Math.hypot(f.x - other.x, f.y - other.y), now = Math.hypot(x - other.x, y - other.y);
    const mid = [(x + other.x) / 2, (y + other.y) / 2], by = now / Math.max(was, 1);
    if (state.screen === 'turn') moveUnder({ x: mid[0], y: mid[1], dx: dx / 2, dy: dy / 2, by }); else { state.view = pan(zoomAt(state.view, ...mid, by), dx / 2, dy / 2); drawStage(); }
  }
  fingers.set(e.pointerId, { ...f, x, y, at: e.timeStamp });
});
/** The knob goes where the finger is. */
function twistTo(x) { const b = $('.twist svg').getBoundingClientRect(); turn({ twist: Math.round(((x - b.left) / b.width - 0.5) * (290 / 250) * 360) }); }
const settle = () => { state.marks = M.settle(state.marks, state.photo.w, state.photo.h); };
/** A second finger means zooming, so the corner goes back to where it was. */
function release(keep) {
  if (!holding) return;
  if (keep) { place(holding.key, holding.u, holding.v); settle(); } else state.marks = holding.before;
  holding = null; state.held = null; placeLabels();
  if (state.marks.auto) { $('.checked').innerHTML = checked(); $('.links').innerHTML = checkLinks(); if (keep && allAtOnce()) lookForOther(); }
  drawStage(); drawLoupe(null);
}
for (const type of ['pointerup', 'pointercancel']) app.addEventListener(type, (e) => { if (!fingers.delete(e.pointerId)) return; if (holding?.id === e.pointerId) release(type === 'pointerup'); });
app.addEventListener('wheel', (e) => { if (!e.target.closest('.stage') || state.screen === 'result') return; e.preventDefault(); const by = Math.exp(-e.deltaY / 400), [x, y] = local(e); if (state.screen === 'turn') { moveUnder({ x, y, dx: 0, dy: 0, by }); return; } state.view = zoomAt(state.view, x, y, by); drawStage(); }, { passive: false });
app.addEventListener('keydown', (e) => {
  const way = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5 }[e.key];
  if (way && e.target.closest('.twist')) { e.preventDefault(); turn({ twist: state.marks.twist + way }); return; }
  if (way && e.target.closest('.ring')) { e.preventDefault(); turn({ spin: state.marks.spin + way }); return; }
  const key = e.target.dataset?.key, by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], Enter: [0, 0], ' ': [0, 0] }[e.key];
  if (!key || !by) return;
  e.preventDefault();
  const h = find(key), step = (e.shiftKey ? 25 : 2) / state.photo.long;
  place(key, h.u + by[0] * step, h.v + by[1] * step); drawStage(); drawLoupe(find(key));
});
app.addEventListener('focusin', (e) => { if (e.target.dataset?.key && e.target.matches(':focus-visible')) drawLoupe(find(e.target.dataset.key)); });
app.addEventListener('focusout', (e) => { if (e.target.dataset?.key && !holding) drawLoupe(null); });

// ---------------------------------------------------------------- buttons
const openColour = (at) => { state.gapAt = at; if (!state.marks.auto) state.marks = M.propose(state.marks, M.turnedGaps(state.marks)[at], sample); state.screen = 'mark'; show('colour'); };
const openGuide = () => { if (state.screen !== 'read') { state.from = state.screen; state.note = state.message; } };
const ask = (id) => { state.choosing = true; document.getElementById(id).click(); };
const DO = {
  lang() { state.lang = state.lang === 'th' ? 'en' : 'th'; remember('lang', state.lang); show(); $('.lang').focus(); },
  begin: () => show('shoot'),
  home: () => show('start'),
  topics() { openGuide(); state.page = 'list'; state.direct = false; show('read', { focus: true }); },
  help({ at }) { openGuide(); state.page = +at; state.direct = true; show('read', { focus: true }); },
  leave() { state.message = state.note; show(state.from, { keep: true, focus: true }); },
  topic({ at }) { state.page = +at; show('read', { focus: true }); },
  turnpage({ by }) { const to = turnPage(state.page, +by); if (to === 'start') { DO.leave(); return; } state.page = to; show('read', { focus: true }); },
  pick: () => show('pick'),
  puzzle({ id }) { state.puzzle = id; remember('puzzle', id); show('shoot'); },
  choose: () => ask('file-choose'),
  async take() {
    const video = $('video');
    if (!state.camera || !video.videoWidth) { ask('file-camera'); return; }
    const { width: w, height: h } = $('.live').getBoundingClientRect(), picture = { w: video.videoWidth, h: video.videoHeight }, chosen = sideKnown(), foot = catches() ? FOOT : 0, photo = frameOf(video);
    stopWatch();
    await usePhoto(await toPhotoFile(photo), { aimed: chosen, place: fromAim(circleIn(w, h - foot, EDGE), { w, h }, picture), guided: fromGuide({ w, h }, picture, EDGE, FOOT) });
  },
  again() {
    if (state.marks && !state.marks.plan === !state.plan) state.guide = M.slides(state.marks) && !state.plan && !state.noCamera ? null : M.setOption(state.marks, state.marks.option); // the side chosen since; the live camera looks for a slash as well
    dropPhoto(); state.slot = null; state.undo = null;
    if (state.shots.length) state.plan ??= nextPhoto(summary(), state.shots[0].marks);
    show('shoot');
  },
  fresh() { setAside(); show('shoot'); },
  back() { Object.assign(state, last.take(), { guide: null }); show('result'); },
  side({ by }) {
    const aiming = state.screen === 'shoot', m = aiming ? guide() : state.marks, list = M.sides(m), n = list.length, next = M.setOption(m, list[(list.indexOf(m.option) + Number(by) + n) % n]);
    if (aiming) { state.guide = next; $('.sides p').textContent = sideText(next); $('.note').textContent = shootNote(next); drawGuide(); return; } // the camera keeps running
    state.marks = next; show(); $(`[data-by="${by}"]`).focus();
  },
  gap({ gap, state: s }) { const top = $('.gaps').scrollTop; state.marks = M.setGap(state.marks, Number(gap), s); show(); $('.gaps').scrollTop = top; $(`[data-gap="${gap}"][data-state="${s}"]`).focus(); },
  self: () => show(state.search.next),
  layer: () => show('layer'),
  turn: () => show('turn'),
  hand: ({ hand }) => turn({ hand: Number(hand) }),
  over: () => turn({ end: -state.marks.end }),
  mark: () => show('mark'),
  reset() { state.marks = M.clear(state.marks); state.bad = null; state.message = null; show(); },
  check() {
    settle();
    const r = M.solveMarks(state.marks, state.photo.w, state.photo.h);
    if (!r.ok) { refuse(r); return; }
    if (!M.needsColours(state.marks) || allAtOnce()) finish(); else { openColour(0); lookForOther(); }
  },
  /** Colours that are not a pair: with one gap off that says enough for the next pairing. */
  wrong() { const off = M.turnedGaps(state.marks); if (off.length === 1) state.marks = nextPairing(state.marks, off[0]); openColour(0); lookForOther(); },
  rematch() { state.marks = nextPairing(state.marks, M.turnedGaps(state.marks)[state.gapAt]); show(); $('[data-do=rematch]').focus(); },
  match() { if (state.gapAt + 1 < M.turnedGaps(state.marks).length) openColour(state.gapAt + 1); else finish(); },
  finish,
  answer: ({ is }) => complete(is),
  /** A person puts right what the app read from the colours; an empty answer takes that back. */
  moves({ is }) { for (const s of state.shots) s.hand = null; state.shots[0].hand = is || null; show(); $('[data-do=moves]').focus({ preventScroll: true }); },
  swap() { state.marks = M.swapNumbers(state.marks); show(); $('[data-do=swap]').focus(); },
  result() { state.plan = null; dropPhoto(); show('result'); },
  pair({ k }) { state.pick = Number(k); state.view = null; show(); $(`[data-k="${k}"]`).focus(); },
  points() { state.step = Math.max(0, measurements().findLastIndex((x) => x.pair.k === state.pick)); show('points'); },
  step({ by }) { const n = measurements().length; state.step = (state.step + Number(by) + n) % n; state.view = null; show(); $(`[data-by="${by}"]`).focus(); },
  more() { state.plan = nextPhoto(summary(), state.shots[0].marks); dropPhoto(); show('shoot'); },
  edit() { reopen(); show('mark'); },
  /** Nothing is changed after all: the photo goes back into the result as it was. */
  keep() { state.shots.splice(state.slot, 0, state.undo); state.slot = null; state.undo = null; show('result'); },
};
app.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b && !b.disabled && !(rest.on && b.closest('.actions, .row'))) DO[b.dataset.do](b.dataset); });
for (const id of ['file-choose', 'file-camera']) document.getElementById(id).addEventListener('cancel', () => { state.choosing = false; });
for (const id of ['file-choose', 'file-camera']) document.getElementById(id).addEventListener('change', async (e) => { state.choosing = false; const [file] = e.target.files; e.target.value = ''; if (file) await usePhoto(file, { aimed: id === 'file-camera' && sideKnown() }); });
addEventListener('beforeunload', (e) => { if (state.shots.length) e.preventDefault(); }); // a result is only in memory
addEventListener('resize', () => { if ($('.stage')) { fitStage(); drawStage(); } else drawGuide(); });
document.addEventListener('visibilitychange', () => { if (state.screen !== 'shoot') return; if (document.hidden) stopCamera(); else startCamera(); });

/** Loading again is harmless while nothing is measured. On the camera only when coming back to it, not while aiming. */
const free = (back) => !state.photo && !state.shots.length && !state.choosing && (back ? ['start', 'pick', 'shoot'].includes(state.screen) : state.screen !== 'shoot' && !last.kept);
const renew = keepNew({ sw: navigator.serviceWorker, page: document, idle: free, reload: () => location.reload() });
show('start', { focus: false });
