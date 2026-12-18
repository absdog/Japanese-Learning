<script setup>
defineProps({ modelValue: String })
defineEmits(['update:modelValue'])
</script>

<template>
  <label class="font-size-picker">字号
    <select aria-label="字号" :value="modelValue" @change="$emit('update:modelValue', $event.target.value)">
      <option value="small">小</option>
      <option value="medium">中</option>
      <option value="large">大</option>
    </select>
  </label>
</template>

<style scoped>
.font-size-picker { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; font-size: 0.9375rem; color: var(--text-secondary); }
select { font: inherit; color: var(--text); background: var(--surface); border: 1px solid var(--line); border-radius: 6px; padding: 5px; }
</style>
