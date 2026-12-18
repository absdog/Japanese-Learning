<script setup>
import { computed, ref, reactive, watch, onMounted, onUnmounted, h, defineComponent } from 'vue'
import { BookOpen, Languages, Search, ChevronLeft, ChevronRight, Volume2, Square, ArrowRight, Shuffle, X, Palette } from 'lucide-vue-next'
import bundled from './data/curriculum.json'
import { cleanText as clean, findWords, wordKey } from './text.mjs'
import { indexWordExamples, reviewExamples, shuffledDeck } from './review.mjs'
import themes from './data/themes.json'
import FontSizePicker from './components/FontSizePicker.vue'
import ThemePicker from './components/ThemePicker.vue'
import StudySelect from './components/StudySelect.vue'
const desktop = !!window.kotoba, curriculum = ref(bundled)
// Preserve existing local records while only exposing learning preferences.
const state = reactive({ version: 1, learned: [], saved: [], knownWords: [], answers: {}, level: 'upper', kana: true, theme: 'blue', fontSize: 'small' })
const themesOpen = ref(false)
const ready = ref(false), page = ref('grammar'), search = ref(''), selected = ref('desu'), selectedWord = ref('私')
const error = ref(''), toast = ref(''), speaking = ref(''), searchInput = ref(null)
const chapter = ref(1), showSources = ref(false)
const reviewing = ref(false), reviewDeck = ref([]), reviewPosition = ref(0), reviewScope = ref('')
const reviewExamplesPanel = ref(null)
const reviewInterval = 30 * 60 * 1000
let reviewTimer
function scheduleReview() {
  clearTimeout(reviewTimer)
  if (reviewing.value) reviewTimer = setTimeout(nextReview, reviewInterval)
}
let toastTimer, saveSerial = 0, speechSerial = 0, player = null, audioUrl = ''
const levels = computed(() => curriculum.value.levels), lessons = computed(() => curriculum.value.lessons), words = computed(() => curriculum.value.words)
const chapters = computed(() => (curriculum.value.chapters || []).filter(c => !c.level || c.level === state.level))
const currentBook = computed(() => levels.value.find(level => level.id === state.level) || levels.value[0])
const bookOptions = computed(() => levels.value.map(book => {
  const rows=(curriculum.value.chapters || []).filter(c=>!c.level || c.level === book.id)
  return { value: book.id, label: book.name, description: rows.length ? `第 ${rows[0].number}～${rows.at(-1).number} 课` : book.range }
}))
const chapterOptions = computed(() => [{ value: 0, label: '全部课次', description: `第 ${chapters.value[0]?.number}～${chapters.value.at(-1)?.number} 课` }, ...chapters.value.map(c=>({ value:c.number, label:`第 ${c.number} 课`, description:c.title }))])
const bookWordKeys = computed(() => new Set(chapters.value.flatMap(c => c.wordKeys)))
const bookWords = computed(() => words.value.filter(w => bookWordKeys.value.has(wordKey(w))))
const chapterTitle = computed(() => chapters.value.find(c => c.number === chapter.value)?.title || '按课本顺序学习')
const matches = values => values.some(s => s.toLowerCase().includes(search.value.trim().toLowerCase()))
const visibleLessons = computed(() => lessons.value.filter(l => l.level === state.level && (search.value.trim() ? matches([l.title, l.meaning, l.explanation, ...l.examples.flat().map(clean), ...findWords(l.examples.map(e => e[0]).join(''), words.value).flat()]) : !chapter.value || l.chapter === chapter.value)))
const lesson = computed(() => visibleLessons.value.find(l => l.id === selected.value) || visibleLessons.value[0])
const lessonIndex = computed(() => visibleLessons.value.findIndex(l => l.id === lesson.value?.id))
const wordsByKey = computed(() => new Map(words.value.map(w => [wordKey(w), w])))
const displayedWords = computed(() => {
  if (search.value.trim()) return bookWords.value.filter(w => matches(w))
  if (!chapter.value) return bookWords.value
  return (chapters.value.find(c => c.number === chapter.value)?.wordKeys || []).map(key => wordsByKey.value.get(key)).filter(Boolean)
})
const word = computed(() => displayedWords.value.find(w => wordKey(w) === selectedWord.value) || displayedWords.value[0])
const wordChapters = computed(() => (curriculum.value.wordIndex?.[word.value && wordKey(word.value)]?.chapters || []).filter(number => chapters.value.some(c => c.number === number)))
const wordIndex = computed(() => displayedWords.value.findIndex(w => word.value && wordKey(w) === wordKey(word.value)))
const currentChapter = computed(() => {
  if (page.value === 'grammar') return lesson.value?.chapter
  const info = curriculum.value.wordIndex?.[word.value && wordKey(word.value)]
  return info?.chapters.includes(chapter.value) ? chapter.value : wordChapters.value[0]
})
const sourcePages = computed(() => (curriculum.value.sourcePages || []).filter(p => p.chapter === currentChapter.value))
const sourceUrl = source => new URL('./' + source.path, window.location.href).href
const examplesByWord = computed(() => indexWordExamples(lessons.value.filter(l => l.level === state.level), words.value))
const wordExamples = computed(() => word.value ? (examplesByWord.value.get(wordKey(word.value)) || []).slice(0, 8) : [])
const reviewPool = computed(() => {
  const candidates = page.value === 'vocabulary' ? displayedWords.value : chapter.value ? (chapters.value.find(c => c.number === chapter.value)?.wordKeys || []).map(key => wordsByKey.value.get(key)).filter(Boolean) : bookWords.value
  return candidates.filter(item => examplesByWord.value.has(wordKey(item)))
})
const reviewWord = computed(() => reviewDeck.value[reviewPosition.value])
const cardExamples = computed(() => reviewWord.value ? reviewExamples(examplesByWord.value.get(wordKey(reviewWord.value)) || [], 1) : [])
async function startReview() {
  if (!reviewPool.value.length) return notify('当前范围没有配套例句的单词，请选择其他课次或清空搜索。')
  stopSpeech(); reviewDeck.value = shuffledDeck(reviewPool.value); reviewPosition.value = 0
  reviewScope.value = currentBook.value.name + ' · ' + (chapter.value ? '第' + chapter.value + '课' : '整册') + (page.value === 'vocabulary' && search.value.trim() ? ' · 搜索结果' : '')
  reviewing.value = true; scheduleReview(); window.scrollTo(0, 0)
  if (desktop) { try { const result = await window.kotoba.setCardMode(true); if (!result.ok) notify(result.error) } catch { notify('窗口大小调整失败，卡片仍可正常学习。') } }
}
async function exitReview() {
  clearTimeout(reviewTimer); stopSpeech(); reviewing.value = false; window.scrollTo(0, 0)
  if (desktop) { try { const result = await window.kotoba.setCardMode(false); if (!result.ok) notify(result.error) } catch { notify('窗口大小恢复失败，可手动调整窗口。') } }
}
function nextReview() {
  if (!reviewing.value) return
  stopSpeech()
  if (reviewPosition.value < reviewDeck.value.length - 1) reviewPosition.value++
  else { reviewDeck.value = shuffledDeck(reviewPool.value, wordKey(reviewWord.value)); reviewPosition.value = 0 }
  reviewExamplesPanel.value?.scrollTo(0, 0)
  window.scrollTo(0, 0)
  scheduleReview()
}
function previousReview() { if (reviewPosition.value > 0) { stopSpeech(); reviewPosition.value--; reviewExamplesPanel.value?.scrollTo(0, 0); window.scrollTo(0, 0); scheduleReview() } }
function sentenceWords(text) { return findWords(text, words.value).slice(0, 4) }
function notify(message) { toast.value = message; clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.value = '', 3500) }
function navigate(id) { stopSpeech(); page.value = id; search.value = ''; window.scrollTo(0, 0) }
function chooseLevel(id) { stopSpeech(); state.level = id; search.value = ''; selected.value = lessons.value.find(l => l.level === id)?.id; window.scrollTo(0, 0) }
function chooseBook() { chapter.value = chapters.value[0]?.number || 0; chooseChapter() }
function chooseChapter() { stopSpeech(); search.value = ''; selected.value = ''; selectedWord.value = ''; showSources.value = false; window.scrollTo(0, 0) }
function chooseLesson(id) { stopSpeech(); selected.value = id; window.scrollTo(0, 0) }
function chooseWord(value) { stopSpeech(); selectedWord.value = value; window.scrollTo(0, 0) }
function openWord(item) {
  navigate('vocabulary')
  const numbers=curriculum.value.wordIndex?.[wordKey(item)]?.chapters || []
  if (!bookWordKeys.value.has(wordKey(item))) {
    const target=curriculum.value.chapters.find(c=>numbers.includes(c.number))
    if(target){state.level=target.level || 'upper';chapter.value=target.number}
  } else if (chapter.value && !numbers.includes(chapter.value)) chapter.value=chapters.value.find(c=>numbers.includes(c.number))?.number || 0
  selectedWord.value=wordKey(item)
}
function openLesson(item) { navigate('grammar'); state.level = item.level; chapter.value = item.chapter || 0; selected.value = item.id }
function step(direction) {
  if (page.value === 'grammar') { const item = visibleLessons.value[lessonIndex.value + direction]; if (item) chooseLesson(item.id) }
  else { const item = displayedWords.value[wordIndex.value + direction]; if (item) chooseWord(wordKey(item)) }
}
function releaseAudio() {
  if (player) { player.onended = null; player.onerror = null; player.pause(); player.removeAttribute('src'); player.load(); player = null }
  if (audioUrl) { URL.revokeObjectURL(audioUrl); audioUrl = '' }
}
function stopSpeech() { speechSerial++; releaseAudio(); speaking.value = ''; if (desktop) window.kotoba.cancelSpeech().catch(() => {}) }
async function speak(text) {
  if (!desktop) return notify('请在桌面应用中使用离线朗读')
  if (speaking.value === text) return stopSpeech()
  releaseAudio(); const serial = ++speechSerial; speaking.value = text
  try {
    const result = await window.kotoba.synthesize(clean(text))
    if (serial !== speechSerial) return
    if (!result.ok) throw new Error(result.error)
    audioUrl = URL.createObjectURL(new Blob([result.audio], { type: 'audio/wav' })); player = new Audio(audioUrl)
    player.onended = () => { if (serial === speechSerial) { releaseAudio(); speaking.value = '' } }
    player.onerror = () => { if (serial === speechSerial) { releaseAudio(); speaking.value = ''; notify('播放失败，请检查电脑音量和输出设备') } }
    await player.play()
  } catch (e) { if (serial === speechSerial) { releaseAudio(); speaking.value = ''; notify(e.message || '朗读失败，请重试') } }
}
async function persist() {
  const serial = ++saveSerial
  try {
    const snapshot = JSON.parse(JSON.stringify(state))
    if (desktop) { const result = await window.kotoba.save(snapshot); if (!result.ok) throw new Error(result.error) }
    else localStorage.setItem('kotoba-preview-progress', JSON.stringify(snapshot))
    if (serial === saveSerial) error.value = ''
  } catch { if (serial === saveSerial) error.value = '学习偏好保存失败，请检查数据文件夹的写入权限。' }
}
function applyState(value) {
  if (!value || !['upper', 'middle', 'lower'].includes(value.level) || ['learned', 'saved', 'knownWords'].some(k => !Array.isArray(value[k]))) throw new Error('本地记录格式不正确')
  for (const key of Object.keys(state)) if (Object.hasOwn(value, key)) state[key] = value[key]
  if (!themes.some(theme => theme.id === state.theme)) state.theme = 'blue'
  if (!['small', 'medium', 'large'].includes(state.fontSize)) state.fontSize = 'small'
}
function shortcut(event) {
  if (themesOpen.value) return
  if (reviewing.value) {
    if (event.key === 'Escape') { event.preventDefault(); exitReview() }
    if (!['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
      if (event.key === 'ArrowRight') { event.preventDefault(); nextReview() }
      if (event.key === 'ArrowLeft') { event.preventDefault(); previousReview() }
    }
  } else if (event.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) { event.preventDefault(); searchInput.value?.focus() }
}
watch(state, () => { if (ready.value) persist() }, { deep: true })
watch(() => state.fontSize, size => { document.documentElement.dataset.fontSize = size }, { immediate: true })
watch(() => state.theme, id => {
  const theme = themes.find(theme => theme.id === id) || themes[0]
  document.documentElement.dataset.theme = theme.id
  document.documentElement.style.colorScheme = theme.dark ? 'dark' : 'light'
  for (const [key, value] of Object.entries(theme.colors)) document.documentElement.style.setProperty('--' + key, value)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.colors.bg)
  if (desktop) window.kotoba.setTheme(theme.id).then(result => { if (!result.ok) notify('窗口主题同步失败：' + result.error) }).catch(() => notify('窗口主题同步失败，请重新打开应用。'))
}, { immediate: true })
watch([page, selected, selectedWord, chapter], () => { showSources.value = false })
onMounted(async () => {
  document.addEventListener('keydown', shortcut)
  try {
    if (desktop) {
      const result = await window.kotoba.load(); if (!result.ok) throw new Error(result.error)
      applyState(result.state)
      if (result.curriculum?.lessons?.length && result.curriculum?.levels?.length && Array.isArray(result.curriculum?.words)) curriculum.value = result.curriculum
      if (result.warning) notify(result.warning)
    } else { const raw = localStorage.getItem('kotoba-preview-progress'); if (raw) applyState(JSON.parse(raw)) }
  } catch (e) { error.value = '读取本地内容失败：' + e.message }
  if (!levels.value.some(l => l.id === state.level)) state.level = levels.value[0].id
  chapter.value = chapters.value[0]?.number || 0
  selected.value = lessons.value.find(l => l.level === state.level)?.id; ready.value = true
})
onUnmounted(() => { clearTimeout(reviewTimer); clearTimeout(toastTimer); document.removeEventListener('keydown', shortcut); stopSpeech() })
function rubyNodes(text) {
  const nodes = []; const regex = /([一-龯々]+)\[([^\]]+)\]/g; let last = 0
  for (const match of text.matchAll(regex)) { if (match.index > last) nodes.push(text.slice(last, match.index)); nodes.push(h('ruby', [match[1], h('rt', match[2])])); last = match.index + match[0].length }
  if (last < text.length) nodes.push(text.slice(last)); return nodes
}
const Japanese = defineComponent({ props: { text: String }, setup: props => () => {
  const nodes = []; const regex = /\{([^}]+)\}/g; let last = 0
  for (const match of props.text.matchAll(regex)) { nodes.push(...rubyNodes(props.text.slice(last, match.index))); nodes.push(h('mark', rubyNodes(match[1]))); last = match.index + match[0].length }
  nodes.push(...rubyNodes(props.text.slice(last))); return h('span', { class: 'japanese' }, nodes)
} })
</script>

<template>
  <div class="app-shell" :class="{ 'no-kana': !state.kana, 'review-mode': reviewing }">
    <main v-if="reviewing && reviewWord" class="review-stage">
      <article class="review-card" aria-label="随机单词卡片">
        <div class="review-top"><span>{{ reviewScope }} · 随机模式</span><div class="review-top-actions"><FontSizePicker v-model="state.fontSize"/><button class="review-exit" @click="themesOpen = true" aria-label="选择主题" title="选择主题"><Palette :size="18"/></button><button class="review-exit" @click="exitReview" aria-label="退出随机模式" title="退出随机模式（Esc）"><X :size="21"/></button></div></div>
        <div ref="reviewExamplesPanel" class="review-content">
        <div class="review-word">
          <div class="word-title"><h1>{{ reviewWord[0] }}</h1><button class="audio-btn word-audio" :class="{ speaking: speaking === reviewWord[1] }" @click="speak(reviewWord[1])" :aria-label="'朗读：' + reviewWord[0]"><Square v-if="speaking === reviewWord[1]" :size="20"/><Volume2 v-else :size="25"/></button></div>
          <p class="reading">{{ reviewWord[1] }}</p><p class="word-meaning">{{ reviewWord[2] }}</p>
        </div>
        <div class="review-examples" role="region" aria-label="相关例句" tabindex="0">
          <article v-for="(example, i) in cardExamples" :key="example.text" class="review-example">
            <div class="example-top"><span class="example-number">{{ String(i + 1).padStart(2, '0') }}</span><Japanese :text="example.text"/><button class="audio-btn" :class="{ speaking: speaking === example.text }" @click="speak(example.text)" :aria-label="'朗读：' + clean(example.text)"><Square v-if="speaking === example.text" :size="17"/><Volume2 v-else :size="21"/></button></div>
            <p class="translation">{{ example.translation }}</p>
          </article>
        </div>
        </div>
        <div class="review-controls"><button @click="previousReview" :disabled="reviewPosition === 0" aria-label="上一张"><ChevronLeft :size="20"/>上一张</button><span>{{ reviewPosition + 1 }} / {{ reviewDeck.length }}</span><button class="review-next" @click="nextReview">下一张<ChevronRight :size="20"/></button></div>
      </article>
    </main>
    <template v-else>
    <header class="app-header"><a class="brand" href="#" @click.prevent="navigate('grammar')"><img class="brand-symbol brand-icon" src="/kotoba-icon.svg" alt=""/><span>言葉 <b>Kotoba</b></span></a><nav aria-label="主导航"><button :class="{ active: page === 'grammar' }" @click="navigate('grammar')"><BookOpen :size="21"/>语法学习</button><button :class="{ active: page === 'vocabulary' }" @click="navigate('vocabulary')"><Languages :size="21"/>单词学习</button></nav><FontSizePicker class="header-font-size" v-model="state.fontSize"/><button class="theme-trigger" @click="themesOpen = true" aria-label="选择主题"><Palette :size="20"/><span>主题</span></button></header>
    <main>
      <div v-if="error" class="error-banner" role="alert">{{ error }}<button @click="persist">重试</button></div>
      <div class="toolbar">
        <div class="book-order study-selectors"><StudySelect v-model="state.level" :options="bookOptions" label="选择册次" caption="教材" @change="chooseBook"/><StudySelect v-model="chapter" :options="chapterOptions" label="选择课次" caption="学习范围" wide @change="chooseChapter"/></div>
        <div class="toolbar-actions"><label class="search-box"><Search :size="19"/><input ref="searchInput" v-model="search" type="search" :placeholder="page === 'grammar' ? '搜索整册语法、释义或例句' : '搜索整册单词、假名或释义'" :aria-label="page === 'grammar' ? '搜索语法' : '搜索单词'"></label><button class="review-start" @click="startReview" :disabled="!ready" title="随机抽取当前范围内有配套例句的单词"><Shuffle :size="19"/>随机模式</button></div>
      </div>
      <p class="chapter-title">{{ search.trim() ? '整册搜索结果' : chapter ? '第' + chapter + '课 · ' + chapterTitle : chapterTitle }}</p>
      <div class="learning-layout">
        <aside class="directory"><div class="directory-heading"><h2>{{ page === 'grammar' ? '语法目录' : '单词目录' }}</h2><span>{{ page === 'grammar' ? visibleLessons.length + ' 个语法' : displayedWords.length + ' 个单词' }}</span></div><div v-if="page === 'grammar'" class="directory-list"><button v-for="(item, i) in visibleLessons" :key="item.id" class="grammar-item" :class="{ selected: lesson?.id === item.id }" @click="chooseLesson(item.id)" :aria-current="lesson?.id === item.id ? 'true' : undefined"><span class="item-index">{{ String(i + 1).padStart(2, '0') }}</span><span class="item-text"><strong>{{ item.title }}</strong><small>{{ search.trim() || !chapter ? item.category + ' · ' : '' }}{{ item.meaning }}</small></span><ChevronRight :size="17"/></button></div><div v-else class="directory-list"><button v-for="item in displayedWords" :key="wordKey(item)" class="word-item" :class="{ selected: word && wordKey(word) === wordKey(item) }" @click="chooseWord(wordKey(item))" :aria-current="word && wordKey(word) === wordKey(item) ? 'true' : undefined"><span class="item-text"><strong>{{ item[0] }}</strong><small>{{ item[1] }}</small></span><span class="word-list-meaning">{{ item[2] }}</span></button></div><p v-if="page === 'grammar' ? !visibleLessons.length : !displayedWords.length" class="empty-directory">没有找到匹配的内容</p></aside>
        <section v-if="page === 'grammar' && lesson" class="lesson study-panel">
          <div class="lesson-head"><span class="category">{{ lesson.category }}</span><h1>{{ lesson.title }}</h1><p class="meaning">{{ lesson.meaning }}</p><div class="formula-box"><span>接续</span><p>{{ lesson.form }}</p></div><p class="explanation">{{ lesson.explanation }}</p></div>
          <div class="examples-heading"><h2>例句</h2><label class="kana-control"><input v-model="state.kana" type="checkbox">显示假名</label></div>
          <div class="examples"><article v-for="(example, i) in lesson.examples" :key="lesson.id + i" class="example"><div class="example-top"><span class="example-number">{{ String(i + 1).padStart(2, '0') }}</span><Japanese :text="example[0]"/><button class="audio-btn" :class="{ speaking: speaking === example[0] }" @click="speak(example[0])" :aria-label="'朗读：' + clean(example[0])" title="朗读，重复点击停止"><Square v-if="speaking === example[0]" :size="17"/><Volume2 v-else :size="21"/></button></div><p class="translation">{{ example[1] }}</p><div class="word-pills"><button v-for="item in sentenceWords(example[0])" :key="wordKey(item)" @click="openWord(item)"><strong>{{ item[0] }}</strong><span>{{ item[2] }}</span></button></div></article></div>
          <div v-if="lesson.tip" class="lesson-note">{{ lesson.tip }}</div><div class="pager"><button @click="step(-1)" :disabled="lessonIndex <= 0"><ChevronLeft :size="19"/>上一个语法</button><span>{{ lessonIndex + 1 }} / {{ visibleLessons.length }}</span><button @click="step(1)" :disabled="lessonIndex >= visibleLessons.length - 1">下一个语法<ChevronRight :size="19"/></button></div>
        </section>
        <section v-else-if="page === 'vocabulary' && word" class="word-detail study-panel">
          <div class="word-head"><span class="category">第{{ wordChapters.join('、') || '—' }}课 · {{ word[3] }}</span><div class="word-title"><h1>{{ word[0] }}</h1><button class="audio-btn word-audio" :class="{ speaking: speaking === word[1] }" @click="speak(word[1])" :aria-label="'朗读：' + word[0]"><Square v-if="speaking === word[1]" :size="20"/><Volume2 v-else :size="25"/></button></div><p class="reading">{{ word[1] }}</p><p class="word-meaning">{{ word[2] }}</p></div>
          <div class="examples-heading"><h2>在例句中学习</h2><label class="kana-control"><input v-model="state.kana" type="checkbox">显示假名</label></div>
          <div class="examples"><article v-for="(example, i) in wordExamples" :key="example.text" class="example"><div class="example-top"><span class="example-number">{{ String(i + 1).padStart(2, '0') }}</span><Japanese :text="example.text"/><button class="audio-btn" :class="{ speaking: speaking === example.text }" @click="speak(example.text)" :aria-label="'朗读：' + clean(example.text)"><Square v-if="speaking === example.text" :size="17"/><Volume2 v-else :size="21"/></button></div><p class="translation">{{ example.translation }}</p><button class="grammar-link" @click="openLesson(example.lesson)">{{ example.lesson.title }}<ArrowRight :size="15"/></button></article><p v-if="!wordExamples.length" class="no-examples">这个单词暂时没有配套例句。</p></div>
          <div class="pager"><button @click="step(-1)" :disabled="wordIndex <= 0"><ChevronLeft :size="19"/>上一个单词</button><span>{{ wordIndex + 1 }} / {{ displayedWords.length }}</span><button @click="step(1)" :disabled="wordIndex >= displayedWords.length - 1">下一个单词<ChevronRight :size="19"/></button></div>
        </section>
        <section v-else class="study-panel empty-state"><Search :size="32"/><h2>没有找到匹配的内容</h2><p>试试其他关键词，或清空搜索。</p><button @click="search = ''">显示全部</button></section>
      </div>
      <details v-if="sourcePages.length" class="source-reference" :open="showSources" @toggle="showSources = $event.target.open"><summary>查看第{{ currentChapter }}课教材原页（{{ sourcePages.length }}页）</summary><div v-if="showSources" class="source-pages"><figure v-for="source in sourcePages" :key="source.id"><img :src="sourceUrl(source)" :alt="'第' + source.chapter + '课教材原页' + (source.bookPage ? '，书页' + source.bookPage : '')" loading="lazy"><figcaption>{{ source.bookPage ? '书页 ' + source.bookPage : '第' + source.chapter + '课资料' }}{{ source.pdfPage ? ' · PDF 第' + source.pdfPage + '页' : '' }}</figcaption></figure></div></details>
    </main>
    </template>
    <ThemePicker v-model:open="themesOpen" v-model="state.theme"/>
    <div v-if="!ready" class="loading-cover">正在打开学习内容…</div><div v-if="toast" class="toast-message" role="status">{{ toast }}</div>
  </div>
</template>
