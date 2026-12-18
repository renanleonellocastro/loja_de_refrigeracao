<script setup lang="ts">
import { ArrowLeft, ArrowRight, Send } from 'lucide-vue-next';

/**
 * Buttons of a wizard step, pinned above the bottom bar on phones so "Continuar" is always in reach:
 * "Voltar" on the left, the main action on the right. The last step sends; earlier steps submit to move on.
 */
defineProps<{ canGoBack: boolean; last: boolean; pending: boolean; sendLabel: string }>();
const emit = defineEmits<{ back: [] }>();
</script>

<template>
  <BaseStickyBar>
    <template #summary>
      <BaseButton v-if="canGoBack" variant="secondary" @click="emit('back')">
        <ArrowLeft class="size-5" aria-hidden="true" />
        Voltar
      </BaseButton>
    </template>
    <BaseButton v-if="!last" type="submit">
      Continuar
      <ArrowRight class="size-5" aria-hidden="true" />
    </BaseButton>
    <BaseButton v-else type="submit" :loading="pending">
      <Send class="size-5" aria-hidden="true" />
      {{ sendLabel }}
    </BaseButton>
  </BaseStickyBar>
</template>
