<script setup lang="ts">
defineProps<{ open: boolean; label: string }>();
const go = () => {};
</script>

<template>
  <section>
    <div @click="go">Open</div>
    <div v-on:click="go" @keydown.enter="go" tabindex="0">Press</div>
    <button v-if="open">Save</button>
    <template v-else><span v-for="n in 2" :key="n">{{ n }}</span></template>
    <input type="text" :aria-label="label" />
    <input type="text" />
  </section>
</template>
