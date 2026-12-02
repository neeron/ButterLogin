<template>
  <div class="login-layout">
    <div class="login-content">
      <h1 class="login-heading">Authentication Failed</h1>
      
      <div class="alert alert--error mt-4">
        <p>{{ route.query.error || 'An error occurred during authentication with the external provider.' }}</p>
      </div>

      <div class="mt-4 text-center">
        <button class="btn btn--primary" @click="goBackToLogin">Return to Login</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
const route = useRoute()

function goBackToLogin() {
  const query = { ...route.query }
  delete query.error
  delete query.id
  delete query.token
  navigateTo({ path: '/login', query })
}
</script>

<style scoped>
.mt-4 {
  margin-top: 1rem;
}
.text-center {
  text-align: center;
}
</style>
