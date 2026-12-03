<template>
  <div class="login-layout">
    <div class="login-content">
      <h1 class="login-heading">Signed out</h1>
      <p class="text-ink-muted text-sm mb-8">
        You have been signed out of your application successfully.
      </p>
      <NuxtLink to="/login" class="btn-primary !w-auto">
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
