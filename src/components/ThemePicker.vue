<script setup>
import { ref, watch, nextTick } from 'vue'
import { X, Check } from 'lucide-vue-next'
import themes from '../data/themes.json'
const props = defineProps({ open: Boolean, modelValue: String })
const emit = defineEmits(['update:open', 'update:modelValue'])
const dialog = ref(null)
watch(() => props.open, async open => {
  await nextTick()
  if (open && !dialog.value.open) dialog.value.showModal()
  if (!open && dialog.value.open) dialog.value.close()
})
const close = () => emit('update:open', false)
</script>

<template>
  <dialog ref="dialog" class="theme-dialog" aria-labelledby="theme-heading" @cancel.prevent="close" @close="close" @click="event => { if (event.target === dialog) { const rect=dialog.getBoundingClientRect(); if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom) close() } }">
    <div class="theme-dialog-head"><div><h2 id="theme-heading">选择主题</h2><p>换一种心情，继续学日语。</p></div><button class="theme-close" @click="close" aria-label="关闭主题选择"><X :size="20"/></button></div>
    <div class="theme-grid" role="group" aria-label="界面主题">
      <button v-for="theme in themes" :key="theme.id" class="theme-option" :class="{ chosen: modelValue === theme.id }" :aria-pressed="modelValue === theme.id" @click="emit('update:modelValue', theme.id)" :aria-label="theme.name">
        <div class="theme-preview" aria-hidden="true" :style="{ '--preview-bg': theme.colors.bg, '--preview-surface': theme.colors.surface, '--preview-text': theme.colors.text, '--preview-accent': theme.colors.primary, '--preview-line': theme.colors.line }"><span class="preview-sidebar"><i/><i/><i/></span><span class="preview-paper"><b>言葉</b><i/><i/></span><span class="preview-dot"/></div>
        <div class="theme-option-label"><strong>{{ theme.name }}</strong><Check v-if="modelValue === theme.id" :size="17"/><span v-else class="theme-empty-check"/></div><p>{{ theme.description }}</p>
      </button>
    </div>
    <p class="theme-footnote">即时生效，自动保存 · 学习页面与随机卡片同步</p>
  </dialog>
</template>
