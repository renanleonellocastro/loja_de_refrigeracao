<script setup lang="ts">
import type { TabItem } from '~/utils/types';
import { RadioGroupItem, RadioGroupRoot } from 'reka-ui';

/**
 * Segmented control: one choice among a few views of the same content ("Em análise · Para retirada ·
 * Todos", "Mês · Semana · Dia"). A radio group, so arrow keys move the choice. Scrolls sideways when
 * the options do not fit.
 */
const props = defineProps<{ options: TabItem[]; label: string }>();
const model = defineModel<string>();

if (model.value === undefined) model.value = props.options[0]?.value;
</script>

<template>
  <RadioGroupRoot
    v-model="model"
    :aria-label="label"
    orientation="horizontal"
    class="inline-flex max-w-full gap-1 overflow-x-auto rounded-md bg-surface-sunken p-1 [scrollbar-width:none]"
  >
    <RadioGroupItem
      v-for="option in options"
      :key="option.value"
      :value="option.value"
      class="relative inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-sm px-3.5 text-sm font-semibold whitespace-nowrap text-text-muted transition-colors duration-150 after:absolute after:inset-x-0 after:-inset-y-1 hover:text-text pointer-coarse:min-h-10 data-[state=checked]:bg-surface data-[state=checked]:text-text data-[state=checked]:shadow-sm"
    >
      {{ option.label }}
      <span
        v-if="option.count !== undefined"
        class="rounded-full bg-surface-sunken px-1.5 text-xs tabular-nums text-text-muted"
        >{{ option.count }}</span
      >
    </RadioGroupItem>
  </RadioGroupRoot>
</template>
