<script setup>
import { computed, ref, useId, nextTick, onMounted, onUnmounted } from 'vue'
import { ChevronDown, Check } from 'lucide-vue-next'
const props = defineProps({ modelValue: [String, Number], options: { type: Array, default: () => [] }, label: String, caption: String, wide: Boolean })
const emit = defineEmits(['update:modelValue', 'change'])
const id = useId(), trigger = ref(null), panel = ref(null), open = ref(false), active = ref(0)
const selected = computed(() => props.options.find(option => option.value === props.modelValue))
let typed = '', typeTimer
async function revealActive() { await nextTick(); panel.value?.querySelector(`[data-index="${active.value}"]`)?.scrollIntoView({ block: 'nearest' }) }
function close() { if (panel.value?.matches(':popover-open')) panel.value.hidePopover(); open.value = false }
function show() {
  if (!props.options.length) return
  const rect = trigger.value.getBoundingClientRect(), padding = 12
  const width = Math.min(props.wide ? 390 : 238, window.innerWidth - padding * 2)
  const below = window.innerHeight - rect.bottom - padding - 8, above = rect.top - padding - 8
  const underneath = below >= Math.min(240, above)
  Object.assign(panel.value.style, {
    width: width + 'px', maxHeight: Math.max(80, Math.min(370, underneath ? below : above)) + 'px',
    left: Math.max(padding, Math.min(rect.left, window.innerWidth - width - padding)) + 'px',
    top: underneath ? rect.bottom + 8 + 'px' : 'auto', bottom: underneath ? 'auto' : window.innerHeight - rect.top + 8 + 'px'
  })
  active.value = Math.max(0, props.options.findIndex(option => option.value === props.modelValue))
  panel.value.showPopover(); open.value = true; revealActive()
}
function choose(option) { emit('update:modelValue', option.value); emit('change', option.value); close(); trigger.value.focus() }
function keydown(event) {
  if (['ArrowDown', 'ArrowUp', 'Home', 'End', 'PageDown', 'PageUp'].includes(event.key)) {
    event.preventDefault(); const wasOpen = open.value
    if (!wasOpen) show()
    if (event.key === 'Home') active.value = 0
    else if (event.key === 'End') active.value = props.options.length - 1
    else if (wasOpen) active.value = Math.max(0, Math.min(props.options.length - 1, active.value + ({ ArrowDown: 1, ArrowUp: -1, PageDown: 6, PageUp: -6 }[event.key] || 0)))
    revealActive()
  } else if (['Enter', ' '].includes(event.key)) {
    event.preventDefault(); if (open.value && props.options[active.value]) choose(props.options[active.value]); else show()
  } else if (event.key === 'Escape' && open.value) { event.preventDefault(); event.stopPropagation(); close() }
  else if (event.key === 'Tab') close()
  else if (/^[0-9]$/.test(event.key)) {
    event.preventDefault(); if (!open.value) show()
    clearTimeout(typeTimer); typed += event.key
    const index = props.options.findIndex(option => String(option.value).startsWith(typed))
    if (index >= 0) { active.value = index; revealActive() }
    typeTimer = setTimeout(() => { typed = '' }, 700)
  }
}
onMounted(() => { window.addEventListener('resize', close); window.addEventListener('scroll', close) })
onUnmounted(() => { clearTimeout(typeTimer); window.removeEventListener('resize', close); window.removeEventListener('scroll', close) })
</script>

<template>
  <div class="study-select">
    <button ref="trigger" class="study-select-trigger" role="combobox" type="button" :data-value="modelValue" :aria-label="label" aria-haspopup="listbox" :aria-expanded="open" :aria-controls="id + '-options'" :aria-activedescendant="open ? id + '-option-' + active : undefined" @click="open ? close() : show()" @keydown="keydown">
      <span class="study-select-text"><small>{{ caption }}</small><strong>{{ selected?.label || '请选择' }}</strong></span><ChevronDown :size="17" :class="{ rotated: open }"/>
    </button>
    <div ref="panel" :id="id + '-options'" class="study-select-panel" popover="auto" role="listbox" :aria-label="label" @toggle="open = $event.newState === 'open'">
      <button v-for="(option, index) in options" :id="id + '-option-' + index" :key="option.value" type="button" class="study-select-option" :class="{ selected: option.value === modelValue, highlighted: active === index }" role="option" :aria-selected="option.value === modelValue" :data-value="option.value" :data-index="index" tabindex="-1" @pointermove="active = index" @click="choose(option)"><span><strong>{{ option.label }}</strong><small v-if="option.description">{{ option.description }}</small></span><Check v-if="option.value === modelValue" :size="18"/><span v-else class="study-select-check"/></button>
    </div>
  </div>
</template>
