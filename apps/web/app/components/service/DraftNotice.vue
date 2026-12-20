<script setup lang="ts">
/** Says a half filled form came back after a reload and offers to start over, dropping the draft and its photos. */
const emit = defineEmits<{ discard: [] }>();
</script>

<template>
  <BaseAlert data-testid="draft-restored">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <p>Continuamos de onde você parou.</p>
      <BaseButton variant="ghost" size="sm" @click="emit('discard')">Descartar rascunho</BaseButton>
    </div>
  </BaseAlert>
</template>
