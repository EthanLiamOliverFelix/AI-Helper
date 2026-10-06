<script setup lang="ts">
import { computed } from 'vue'
import { researchTextParts } from '../utils/researchText'
const props = withDefaults(defineProps<{ text?: string }>(), { text:'' })
const parts = computed(() => researchTextParts(props.text))
</script>
<template><span class="research-text"><template v-for="(part, index) in parts" :key="index"><code v-if="part.code">{{ part.text }}</code><template v-else>{{ part.text }}</template></template></span></template>
<style scoped>
.research-text { white-space:pre-line; overflow-wrap:anywhere; }
code { font-family:var(--font-code); font-size:1em; padding:2px 5px; border-radius:4px; background:var(--color-bg-panel); color:var(--color-accent-text); box-decoration-break:clone; }
</style>
