// Coral SRS landing page: theme toggle + the live demo card.
// Standalone: no build step, no dependency on the app.
//
// The grader below is a small port of the app's rules (shared/domain/grading.ts):
// answers are lowercased and stripped of punctuation, small typos pass
// (>= 80% similar by edit distance), and English stopwords are optional.
;(function () {
'use strict'

const SIM_THRESHOLD = 0.8
const STOPWORDS = new Set(['a', 'an', 'the', 'to', 'of', 'in', 'on', 'at', 'be', 'do', 'is', 'and', 'or'])

function normalize(value) {
  return String(value || '').toLowerCase().replace(/[\s\-'’".,;:!?()\[\]{}]/g, '')
}

function levenshtein(a, b) {
  if (!a.length) return b.length
  if (!b.length) return a.length
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(row[j - 1] + 1, prev[j] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    prev = row
  }
  return prev[b.length]
}

function similar(accepted, typed) {
  if (!accepted || !typed) return false
  if (accepted === typed) return true
  if (Math.min(accepted.length, typed.length) < 2) return false
  return 1 - levenshtein(accepted, typed) / Math.max(accepted.length, typed.length) >= SIM_THRESHOLD
}

function contentWords(value) {
  return String(value || '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(w => w && !STOPWORDS.has(w))
}

function isMeaningMatch(meaning, answer) {
  const meaningKey = contentWords(meaning).join(' ')
  const answerKey = contentWords(answer).join(' ')
  if (!meaningKey) return similar(normalize(meaning), normalize(answer))
  return Boolean(answerKey) && similar(meaningKey, answerKey)
}

function gradeQuestion(item, input, questionType) {
  if (questionType === 'meaning') {
    return { correct: item.meanings.some(m => isMeaningMatch(m, input)), expectedDisplay: item.meanings.join(', ') }
  }
  const answer = normalize(input)
  return {
    correct: Boolean(answer) && item.readings.map(normalize).some(r => similar(r, answer)),
    expectedDisplay: item.readings.join(', '),
  }
}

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

// ---------- Demo ----------
// Mirrors the app's new review card: paper card = meaning, deep-water card = reading,
// answer-as-headline result strip, word-segmented progress, Listen only when audio exists.
const words = JSON.parse(document.getElementById('demo-words').textContent)
const el = id => document.getElementById(id)
const card = el('demo')
const ui = {
  segs: el('demo-segs'), count: el('demo-count'), card: el('demo-card'),
  tagIcon: el('demo-tag-icon'), glyphIcon: el('demo-glyph-icon'), kind: el('demo-kind'),
  word: el('demo-word'), prompt: el('demo-prompt'), listen: el('demo-listen'),
  form: el('demo-form'), field: el('demo-field'), input: el('demo-input'), check: el('demo-check'),
  mark: el('demo-mark'), result: el('demo-result'), show: el('demo-show'), next: el('demo-next'),
  hint: el('demo-hint'), pip: el('demo-pip'), play: el('demo-play'),
  summary: el('demo-summary'), summaryText: el('demo-summary-text'), buds: el('demo-buds'), again: el('demo-again'),
}
const TYPE = {
  meaning: { label: 'Meaning', icon: '#dm-meaning', prompt: 'What does it mean?', placeholder: 'in English…', hint: 'Small typos still count.' },
  reading: { label: 'Reading', icon: '#dm-reading', prompt: 'How does it sound?', placeholder: 'in letters…', hint: 'Type the sound in Latin letters, like “bada”.' },
}
const PIP = {
  meaning: 'assets/pippy-curious.svg', reading: 'assets/pippy-listen.svg', // asking
  ok: 'assets/pippy-happy.svg', notYet: 'assets/pippy-anchor.svg', shown: 'assets/pippy-think.svg', // answered
  perfect: 'assets/pippy-wow.svg', done: 'assets/pippy-bud.svg', // summary
}
Object.values(PIP).forEach(src => { new Image().src = src }) // no flicker on the first swap
const icon = (id, cls = 'dm-ic') => `<svg class="${cls}"><use href="#dm-${id}"/></svg>`

let index = 0
let answered = false
let results = [] // 'up' | 'miss' per word
let audio = null

function setPip(src) { if (!ui.pip.getAttribute('src').endsWith(src)) ui.pip.src = src }

function renderSegs() {
  const order = { up: 0, miss: 1 }
  const states = words.map((_, i) => results[i] || '').sort((a, b) => (order[a] ?? 2) - (order[b] ?? 2))
  ui.segs.innerHTML = states.map(st => (st ? `<i class="${st}"></i>` : '<i></i>')).join('')
  const up = results.filter(r => r === 'up').length
  const miss = results.filter(r => r === 'miss').length
  ui.segs.setAttribute('aria-label', `${up} words right, ${miss} not yet, ${words.length - up - miss} to go`)
}

function playAudio() {
  const word = words[index]
  if (!word?.audio || !answered) return
  audio?.pause()
  audio = new Audio(word.audio)
  audio.play().catch(() => {})
}

function show(i) {
  index = i
  answered = false
  const word = words[i]
  const t = TYPE[word.question]
  card.dataset.state = 'ask'
  ui.summary.classList.add('off'); ui.summary.setAttribute('aria-hidden', 'true')
  ui.card.classList.remove('off'); ui.card.removeAttribute('aria-hidden')
  ui.card.className = `dm-card ${word.question}`
  ui.tagIcon.setAttribute('href', t.icon)
  ui.glyphIcon.setAttribute('href', t.icon)
  ui.kind.textContent = t.label
  ui.word.textContent = word.characters
  ui.prompt.textContent = t.prompt
  ui.listen.hidden = true
  ui.input.value = ''
  ui.input.placeholder = t.placeholder
  ui.input.disabled = false
  ui.field.classList.remove('done')
  ui.check.hidden = false
  ui.mark.hidden = true
  ui.result.hidden = true
  ui.show.hidden = false
  ui.next.hidden = true
  ui.hint.textContent = t.hint
  ui.hint.classList.remove('off')
  ui.count.innerHTML = `${i + 1} <small>/ ${words.length}</small>`
  setPip(PIP[word.question])
  renderSegs()
}

function answer(revealOnly) {
  const word = words[index]
  const isReading = word.question === 'reading'
  const result = revealOnly
    ? { correct: false, expectedDisplay: (isReading ? word.readings : word.meanings).join(', ') }
    : gradeQuestion(word, ui.input.value, word.question)
  answered = true
  results[index] = result.correct ? 'up' : 'miss'
  card.dataset.state = result.correct ? 'ok' : 'not-yet'

  // the answer is the headline: the matched meaning (or the first one), plus "+N more"
  const list = isReading ? word.readings : word.meanings
  const typed = ui.input.value
  const hit = result.correct ? list.find(m => gradeQuestion({ ...word, meanings: [m], readings: [m] }, typed, word.question).correct) : null
  const head = hit || list[0]
  const more = list.length > 1 ? ` <small style="font:700 12px var(--font-body);opacity:.8">+${list.length - 1} more</small>` : ''
  const cls = revealOnly ? 'shown' : result.correct ? 'ok' : 'no'
  const say = revealOnly ? 'Here it is · it’ll come back' : result.correct ? 'Another layer.' : 'Not yet. Let’s anchor it.'
  const badge = revealOnly ? icon(word.question) : result.correct ? icon('check') : icon('retry')
  ui.result.className = `dm-result ${cls}`
  ui.result.innerHTML = `<span class="b">${badge}</span><div><div class="say">${say}</div><div class="ans${isReading ? ' mono' : ''}">${escape(head)}${more}</div></div>`
  ui.result.hidden = false

  if (!revealOnly) {
    ui.mark.className = `dm-mark ${result.correct ? 'ok' : 'no'}`
    ui.mark.innerHTML = result.correct ? icon('check', 'dm-ic') : icon('x', 'dm-ic')
    ui.mark.hidden = false
    ui.field.classList.add('done')
  } else {
    ui.field.classList.add('done')
  }
  ui.input.disabled = true
  ui.check.hidden = true
  ui.show.hidden = true
  ui.hint.classList.add('off')
  ui.listen.hidden = !word.audio
  ui.next.innerHTML = `${index === words.length - 1 ? 'See my reef' : 'Continue'} <kbd>Enter</kbd>`
  ui.next.hidden = false
  setPip(revealOnly ? PIP.shown : result.correct ? PIP.ok : PIP.notYet)
  renderSegs()
  if (word.audio && isReading) playAudio() // like the app: auto-play after reading answers
  ui.next.focus()
}

function finish() {
  card.dataset.state = 'done'
  ui.card.classList.add('off'); ui.card.setAttribute('aria-hidden', 'true')
  ui.summary.classList.remove('off'); ui.summary.removeAttribute('aria-hidden')
  const landed = results.filter(r => r === 'up').length
  ui.buds.innerHTML = words.map((_, i) => `<img src="assets/${results[i] === 'up' ? 'coral-bud' : 'coral-bud-empty'}.svg" alt="" />`).join('')
  ui.buds.setAttribute('aria-label', `${landed} of ${words.length} coral buds grown`)
  ui.summaryText.textContent =
    landed === words.length
      ? `All ${words.length} words landed. Your reef grew a little more colorful.`
      : `${landed} of ${words.length} landed. The rest will come back. That’s how they stick.`
  setPip(landed === words.length ? PIP.perfect : PIP.done)
  ui.summary.querySelector('a')?.focus()
}

function escape(value) {
  return String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
}

ui.form.addEventListener('submit', event => {
  event.preventDefault()
  if (!answered) {
    if (!ui.input.value.trim()) return ui.input.focus()
    return answer(false)
  }
  if (index < words.length - 1) {
    show(index + 1)
    ui.input.focus()
  } else {
    finish()
  }
})
ui.show.addEventListener('click', () => answered || answer(true))
ui.listen.addEventListener('click', playAudio)
ui.again.addEventListener('click', () => {
  results = []
  show(0)
  ui.input.focus()
})
// Same audio shortcut as the app (P), once the card is answered and you're not typing.
document.addEventListener('keydown', event => {
  const key = (ui.play && ui.play.dataset.key || 'p').toLowerCase()
  if (event.key.toLowerCase() === key && document.activeElement !== ui.input && card.contains(document.activeElement)) playAudio()
})

show(0)
})()
