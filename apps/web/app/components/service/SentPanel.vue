<script setup lang="ts">
import { CircleCheck } from 'lucide-vue-next';

/**
 * Confirmation after /agendar or /orcamento: the number to quote, the photo upload progress, a warning when
 * the photos failed, the link to the new item and a way to start another one.
 */
defineProps<{
  title: string;
  text: string;
  number: number;
  numberTestId: string;
  progress: number | null;
  warning: string;
  link: string;
  linkLabel: string;
  againLabel: string;
}>();
const emit = defineEmits<{ again: [] }>();
</script>

<template>
  <div class="flex flex-col items-center gap-4 py-6 text-center">
    <span class="flex size-16 items-center justify-center rounded-full bg-success-soft text-on-success-soft">
      <CircleCheck class="size-9" aria-hidden="true" />
    </span>
    <h2 class="text-h1 font-display font-extrabold text-text">{{ title }}</h2>
    <p class="max-w-md text-text-muted">
      {{ text }}
      <strong class="text-text tabular-nums" :data-testid="numberTestId">{{ number }}</strong>.
    </p>
    <BaseProgressBar
      v-if="progress !== null"
      class="w-full max-w-sm"
      label="Enviando fotos"
      :value="progress"
      show-value
    />
    <BaseAlert v-if="warning" tone="warning" class="text-left">{{ warning }}</BaseAlert>
    <div class="flex flex-wrap justify-center gap-2">
      <BaseButton :to="link" :disabled="progress !== null">{{ linkLabel }}</BaseButton>
      <BaseButton variant="secondary" @click="emit('again')">{{ againLabel }}</BaseButton>
    </div>
  </div>
</template>
