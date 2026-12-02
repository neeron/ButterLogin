<template>
  <div class="login-layout">
    <div class="login-content">
      <h1 class="login-heading">Signed out</h1>
      <p style="color: var(--color-text-muted); font-size: var(--text-sm); margin-bottom: var(--space-8);">
        You have been signed out of your application successfully.
      </p>
      <NuxtLink to="/login" class="btn btn--primary" style="display: inline-flex; width: auto; padding: var(--space-3) var(--space-6);">
        Back
      </NuxtLink>
    </div>
  </div>
</template>

<script setup lang="ts">
useHead({
  title: 'Signed out — ButterLogin',
})
</script>
