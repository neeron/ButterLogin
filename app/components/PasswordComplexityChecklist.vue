<template>
  <ul v-if="evaluation.rules.length > 0" class="list-none flex flex-col gap-2 mt-3" aria-live="polite">
    <li
      v-for="rule in evaluation.rules"
      :key="rule.key"
      class="flex items-center gap-2 text-xs transition-colors duration-140"
      :class="rule.met ? 'text-success' : 'text-ink-muted'"
    >
      <span v-if="rule.met" class="i-lucide-check size-[14px]" aria-hidden="true" />
      <span v-else class="i-lucide-circle size-[14px]" aria-hidden="true" />
      <span>{{ rule.label }}</span>
    </li>
  </ul>
</template>

<script setup lang="ts">
import type { PasswordComplexitySettings } from '~/types/auth'
import { evaluatePasswordComplexity } from '~/utils/password'

const props = defineProps<{
  password: string
  settings: PasswordComplexitySettings | null
}>()

const evaluation = computed(() => evaluatePasswordComplexity(props.password, props.settings))
</script>
