<template>
  <ul v-if="evaluation.rules.length > 0" class="password-rules" aria-live="polite">
    <li
      v-for="rule in evaluation.rules"
      :key="rule.key"
      class="password-rule"
      :class="{ 'password-rule--met': rule.met }"
    >
      <svg
        v-if="rule.met"
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2.5"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="M20 6 9 17l-5-5" />
      </svg>
      <svg
        v-else
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <circle cx="12" cy="12" r="8" />
      </svg>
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
