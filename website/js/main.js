// Coral SRS landing page: theme toggle, the live demo card, scroll reveals and the deck settings card.
// Standalone: no build step, no dependency on the app. The FSRS-7 numbers it shows (the interval
// under each rating, the runs of intervals in the deck settings card) come from js/fsrs-data.js, which is
// generated from the app's own scheduler by scripts/landing-data.ts.
;(function () {
'use strict'

// ---------- Theme ----------
const root = document.documentElement
const THEME_KEY = 'coral-theme'
document.getElementById('themeToggle')?.addEventListener('click', () => {
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark'
  root.dataset.theme = next
  localStorage.setItem(THEME_KEY, next)
})

// ---------- Sticky nav (after the hero) ----------
const siteNav = document.getElementById('siteNav')
const navSlot = document.getElementById('navSlot')
const hero = document.querySelector('.hero')
if (siteNav && navSlot && hero && 'IntersectionObserver' in window) {
  let stuck = false
  const setStuck = next => {
    if (next === stuck) return
    stuck = next
    if (next) navSlot.style.height = `${siteNav.offsetHeight}px`
    siteNav.classList.toggle('is-stuck', next)
    if (!next) navSlot.style.height = ''
  }
  new IntersectionObserver(([entry]) => setStuck(!entry.isIntersecting)).observe(hero)
}

// ---------- Mobile menu ----------
const navToggle = document.getElementById('navToggle')
const navMenu = document.getElementById('navMenu')
if (siteNav && navToggle && navMenu) {
  const isOpen = () => navToggle.getAttribute('aria-expanded') === 'true'
  const setOpen = open => {
    navToggle.setAttribute('aria-expanded', String(open))
    navToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu')
    siteNav.classList.toggle('menu-open', open)
  }
  navToggle.addEventListener('click', () => setOpen(!isOpen()))
  navMenu.addEventListener('click', event => {
    if (event.target.closest('a')) setOpen(false)
  })
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && isOpen()) {
      setOpen(false)
      navToggle.focus()
    }
  })
  document.addEventListener('pointerdown', event => {
    if (isOpen() && !siteNav.contains(event.target)) setOpen(false)
  })
  matchMedia('(min-width: 721px)').addEventListener('change', event => {
    if (event.matches) setOpen(false)
  })
}

// ---------- Helpers ----------
const FSRS = window.FSRS_DATA
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches

/** How long until a memory comes back, as the label under a rating: "10m", "3d", "2mo" (as in the app). */
function formatWait(ms) {
  const units = [['y', 365 * 24 * 60], ['mo', 30 * 24 * 60], ['d', 24 * 60], ['h', 60], ['m', 1]]
  const minutes = Math.max(1, Math.round(ms / 60000))
  const [unit, size] = units.find(u => minutes >= u[1]) || units[units.length - 1]
  return Math.round(minutes / size) + unit
}

/** Days as a short label: "7h", "5d", "3mo", "1.2y". */
function formatDays(days) {
  if (days < 1) return Math.max(1, Math.round(days * 24)) + 'h'
  if (days < 45) return Math.round(days) + 'd'
  if (days < 548) return Math.round(days / 30) + 'mo'
  return (Math.round((days / 365) * 10) / 10) + 'y'
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
}

// ---------- Scroll reveals ----------
// The memory chart draws itself and the benchmark bars grow once they scroll into view.
document.querySelectorAll('#benchmark .bars li').forEach((row, n) => row.style.setProperty('--n', n))
const reveal = Array.from(document.querySelectorAll('.mc-card, .bench'))
if ('IntersectionObserver' in window && !reduceMotion) {
  const seen = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return
      entry.target.classList.add('in')
      // the longest draw-in (delays included) is about 2.5s; after that the chart goes back to plain static SVG
      if (entry.target.classList.contains('mc-card')) setTimeout(() => entry.target.classList.add('done'), 3200)
      seen.unobserve(entry.target)
    })
  }, { threshold: 0.25 })
  reveal.forEach(node => seen.observe(node))
} else {
  reveal.forEach(node => node.classList.add('in', 'done'))
}

// The chart scrolls sideways on small screens; its "Swipe" cue goes away once it has been moved.
const mcWrap = document.getElementById('mc-wrap')
const mcScroll = mcWrap && mcWrap.querySelector('.mc-scroll')
if (mcScroll) {
  mcScroll.addEventListener('scroll', () => {
    if (mcScroll.scrollLeft > 12) mcWrap.classList.add('scrolled')
  }, { passive: true })
}

// ---------- Demo: Check yourself ----------
// Mirrors the app's review card: flip it, then rate it Not yet / Hard / Got it / Easy. Paper card =
// meaning, deep-water card = reading. The labels under the buttons are real FSRS-7 intervals for a
// new word (and for one just missed, when it comes back); the progress bar counts words.
const words = JSON.parse(document.getElementById('demo-words').textContent)
const el = id => document.getElementById(id)
const root_ = el('demo')
const ui = {
  segs: el('demo-segs'), count: el('demo-count'), flip: el('demo-flip'), flipper: el('demo-flipper'),
  front: el('demo-front'), back: el('demo-back'), reveal: el('demo-reveal'), listen: el('demo-listen'),
  say: el('demo-say'), answer: el('demo-answer'), rate: el('demo-rate'), pip: el('demo-pip'),
  summary: el('demo-summary'), summaryText: el('demo-summary-text'), tomorrow: el('demo-tomorrow'),
  buds: el('demo-buds'), again: el('demo-again'),
}
const KIND = {
  meaning: { label: 'Meaning', icon: '#dm-meaning', prompt: 'What does it mean?' },
  reading: { label: 'Reading', icon: '#dm-reading', prompt: 'How does it sound?' },
}
const PIP = {
  meaning: 'assets/pippy-curious.svg', reading: 'assets/pippy-listen.svg', // asking
  1: 'assets/pippy-anchor.svg', 2: 'assets/pippy-think.svg', 3: 'assets/pippy-happy.svg', 4: 'assets/pippy-wow.svg', // rated
  perfect: 'assets/pippy-wow.svg', done: 'assets/pippy-bud.svg', // summary
}
Object.values(PIP).forEach(src => { new Image().src = src }) // no flicker on the first swap
const RETURN_AFTER = 3 // other cards before a missed one comes back, like the app's few

let queue = []
let index = 0
let flipped = false
let wordState = {} // characters -> 'up' | 'miss' (counted by the first answer)
let tomorrowMs = []
let audio = null

function setPip(src) { if (!ui.pip.getAttribute('src').endsWith(src)) ui.pip.src = src }

function renderSegs() {
  const order = { up: 0, miss: 1 }
  const states = words.map(w => wordState[w.characters] || '').sort((a, b) => (order[a] ?? 2) - (order[b] ?? 2))
  ui.segs.innerHTML = states.map(st => (st ? `<i class="${st}"></i>` : '<i></i>')).join('')
  const up = states.filter(x => x === 'up').length
  const miss = states.filter(x => x === 'miss').length
  ui.segs.setAttribute('aria-label', `${up} words right, ${miss} not yet, ${words.length - up - miss} to go`)
}

function setRateLabels(returned) {
  const next = returned ? FSRS.afterMissMs : FSRS.firstReviewMs
  ui.rate.querySelectorAll('button').forEach(button => {
    const rating = button.dataset.rating
    const when = formatWait(next[rating])
    button.querySelector('.when').textContent = when
    button.setAttribute('aria-label', `${button.querySelector('span').textContent}, next review in ${when}`)
  })
}

function playAudio() {
  const word = queue[index]
  if (!word || !word.audio || !flipped) return
  if (audio) audio.pause()
  audio = new Audio(word.audio)
  audio.play().catch(() => {})
}

function paint(word) {
  const kind = KIND[word.question]
  ;[ui.front, ui.back].forEach(face => {
    face.className = face.className.replace(/\b(meaning|reading)\b/, word.question)
    face.querySelectorAll('[data-kind]').forEach(node => { node.textContent = kind.label })
    face.querySelectorAll('[data-word]').forEach(node => { node.textContent = word.characters })
    face.querySelectorAll('[data-kind-icon]').forEach(node => node.setAttribute('href', kind.icon))
  })
  ui.back.querySelectorAll('.dm-result .b use').forEach(node => node.setAttribute('href', kind.icon))
  ui.front.querySelector('[data-prompt]').textContent = kind.prompt
  const list = word.question === 'reading' ? word.readings : word.meanings
  ui.answer.textContent = list[0]
  ui.answer.classList.toggle('mono', word.question === 'reading')
  ui.say.textContent = 'Here it is'
  ui.listen.hidden = !word.audio
  setRateLabels(Boolean(word.returned))
}

function show(i, { animate = true, focus = false } = {}) {
  index = i
  flipped = false
  const word = queue[i]
  // turn the card face-up again without animating the old answer back round
  ui.flipper.classList.add('no-anim')
  ui.flipper.classList.remove('is-flipped', 'enter')
  paint(word)
  ui.front.removeAttribute('aria-hidden')
  ui.back.setAttribute('aria-hidden', 'true')
  ui.back.inert = true
  ui.front.inert = false
  ui.rate.querySelectorAll('button').forEach(b => b.classList.remove('chosen'))
  ui.summary.classList.add('off'); ui.summary.setAttribute('aria-hidden', 'true')
  ui.flip.classList.remove('off')
  root_.dataset.state = 'ask'
  ui.count.innerHTML = `${i + 1} <small>/ ${queue.length}</small>`
  setPip(PIP[word.question])
  renderSegs()
  void ui.flipper.offsetWidth
  ui.flipper.classList.remove('no-anim')
  if (animate && !reduceMotion) ui.flipper.classList.add('enter')
  if (focus) ui.reveal.focus({ preventScroll: true })
}

function flip() {
  if (flipped || !queue[index]) return
  flipped = true
  ui.flipper.classList.remove('enter')
  ui.flipper.classList.add('is-flipped')
  ui.front.setAttribute('aria-hidden', 'true'); ui.front.inert = true
  ui.back.removeAttribute('aria-hidden'); ui.back.inert = false
  root_.dataset.state = 'shown'
  setPip('assets/pippy-think.svg')
  const word = queue[index]
  if (word.audio && word.question === 'reading') setTimeout(playAudio, reduceMotion ? 0 : 350) // the app plays after a reading answer
  const delay = reduceMotion ? 0 : 420
  setTimeout(() => { if (flipped) ui.rate.querySelector('.r3').focus({ preventScroll: true }) }, delay)
}

function rateCurrent(rating) {
  if (!flipped) return
  const word = queue[index]
  const recalled = rating !== 1
  if (!wordState[word.characters]) {
    wordState[word.characters] = recalled ? 'up' : 'miss'
    if (recalled) tomorrowMs.push(FSRS.firstReviewMs[rating])
  }
  if (!recalled) {
    // a miss comes back a few cards later, as a real review
    const back = Object.assign({}, word, { returned: true })
    queue.splice(Math.min(index + 1 + RETURN_AFTER, queue.length), 0, back)
  }
  ui.rate.querySelectorAll('button').forEach(b => b.classList.toggle('chosen', b.dataset.rating === String(rating)))
  setPip(PIP[rating])
  renderSegs()
  const next = () => (index < queue.length - 1 ? show(index + 1, { focus: true }) : finish())
  if (reduceMotion) next()
  else setTimeout(next, 380)
}

function finish() {
  root_.dataset.state = 'done'
  ui.flip.classList.add('off')
  ui.summary.classList.remove('off'); ui.summary.removeAttribute('aria-hidden')
  const grew = words.filter(w => wordState[w.characters] === 'up').length
  ui.buds.innerHTML = words.map(w => `<img src="assets/${wordState[w.characters] === 'up' ? 'coral-bud' : 'coral-bud-empty'}.svg" alt="" />`).join('')
  ui.buds.setAttribute('aria-label', `${grew} of ${words.length} coral buds grown`)
  ui.summaryText.textContent =
    grew === words.length
      ? `All ${words.length} words got stronger. They’ll wait longer before they come back.`
      : `${grew} of ${words.length} words got stronger. The rest will come back sooner. That’s how they stick.`
  ui.tomorrow.textContent = grew
    ? `Your next review waits ${formatWait(Math.min.apply(null, tomorrowMs))} at the soonest.`
    : ''
  ui.tomorrow.hidden = !grew
  setPip(grew === words.length ? PIP.perfect : PIP.done)
  ui.summary.querySelector('a').focus({ preventScroll: true })
}

function restart() {
  wordState = {}
  tomorrowMs = []
  queue = words.map(w => Object.assign({}, w))
  show(0, { focus: true })
}

ui.reveal.addEventListener('click', flip)
ui.rate.addEventListener('click', event => {
  const button = event.target.closest('button[data-rating]')
  if (button) rateCurrent(Number(button.dataset.rating))
})
ui.listen.addEventListener('click', playAudio)
ui.again.addEventListener('click', restart)
// The app's keys work anywhere on the page while the demo is on screen: Enter flips, 1-4 rate, P listens.
// They stay out of the way of typing, and of Enter on a link or button elsewhere. Space is left to the page, which scrolls with it.
function demoOnScreen() {
  const box = root_.getBoundingClientRect()
  return box.bottom > 0 && box.top < window.innerHeight
}
document.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
  const target = event.target
  if (target.closest && target.closest('input, textarea, select, [contenteditable]')) return
  const key = event.key.toLowerCase()
  if (key === 'enter' && !root_.contains(target) && target.closest && target.closest('a, button, summary')) return
  if (!demoOnScreen()) return
  if (!flipped) {
    if (key === 'enter' && queue[index] && root_.dataset.state === 'ask') { event.preventDefault(); flip() }
    return
  }
  if (key.length === 1 && '1234'.includes(key)) { event.preventDefault(); rateCurrent(Number(key)) }
  else if (key === 'p') playAudio()
})

queue = words.map(w => Object.assign({}, w))
show(0, { animate: false })

// ---------- What a deck can set (community decks) ----------
// The numbers come from the real FSRS-7 run of a word answered Got it on its due day (js/fsrs-data.js).
const REEF_AFTER_DAYS = 60
const DEFAULT_TARGET = 90

/** Reviews until a word reaches the reef at a given target recall: the first, then each wait up to the one that reaches it. */
function reefRun(percent) {
  const run = FSRS.gotItRuns[percent] || []
  const at = run.findIndex(days => days >= REEF_AFTER_DAYS)
  return at < 0 ? null : run.slice(0, at + 1)
}
// "3 reviews", "4 reviews", "7 reviews" on the three target-recall options
document.querySelectorAll('[data-reef-reviews]').forEach(node => {
  const run = reefRun(node.dataset.reefReviews)
  if (run) node.textContent = run.length + 1 + ' reviews'
})

const deckTrack = document.getElementById('deckcfg-track')
const deckRun = reefRun(DEFAULT_TARGET)
if (deckTrack && deckRun) {
  let elapsed = 0
  const stage = (n, last, gap, top, bottom) =>
    `<li class="${last ? 'reef' : ''}${n === 0 ? ' first' : ''}" style="--i:${n};--k:${n}">` +
    `<div class="stage"><img src="assets/${last ? 'pippy-bud' : 'coral-bud'}.svg" alt="" />${gap ? `<em class="gap">${gap}</em>` : ''}</div>` +
    `<b>${top}</b><span>${bottom}</span></li>`
  const cells = [stage(0, false, '', 'day 0', 'first review')]
  deckRun.forEach((days, n) => {
    elapsed += days
    const last = n === deckRun.length - 1
    cells.push(stage(n + 1, last, formatDays(days), last ? 'reef word' : formatDays(elapsed), last ? formatDays(elapsed) + ' in' : 'review ' + (n + 2)))
  })
  deckTrack.innerHTML = cells.join('')
  document.getElementById('deckcfg-sum').innerHTML = `Joins the reef after <b>${deckRun.length + 1} reviews</b>, about <b>${formatDays(elapsed)}</b> in.`
  // the buds grow in once, when the card scrolls into view
  const card = document.getElementById('deckcfg')
  if ('IntersectionObserver' in window && !reduceMotion) {
    const seenCard = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting) { card.classList.add('in'); seenCard.disconnect() }
    }, { threshold: 0.3 })
    seenCard.observe(card)
  }
}
})()
