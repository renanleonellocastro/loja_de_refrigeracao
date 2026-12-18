<script setup lang="ts">
import { NuxtLink } from '#components';
import type { Component } from 'vue';

export type StatTone = 'info' | 'progress' | 'warning' | 'success' | 'danger';

/**
 * Compact KPI: a 24 px value over a 13 px label. A zero renders muted, so the eye goes to what needs
 * attention; a value above zero takes the tone color. With a route the tile links to the filtered list.
 */
const props = withDefaults(
  defineProps<{ label: string; value: number | string; tone?: StatTone; icon?: Component; to?: string }>(),
  { tone: 'info', icon: undefined, to: undefined },
);

const TONES: Record<StatTone, string> = {
  info: 'bg-info-soft text-on-info-soft',
  progress: 'bg-accent-soft text-on-accent-soft',
  warning: 'bg-warning-soft text-on-warning-soft',
  success: 'bg-success-soft text-on-success-soft',
  danger: 'bg-danger-soft text-on-danger-soft',
};

const empty = computed(() => props.value === 0 || props.value === '0');
</script>

<template>
  <component
    :is="to ? NuxtLink : 'div'"
    :to="to"
    class="flex min-h-20 items-center gap-3 rounded-lg border border-border bg-surface p-3.5"
    :class="
      to ? 'transition-[border-color,transform] duration-150 hover:border-primary/50 active:scale-[0.98]' : ''
    "
    :data-empty="empty || undefined"
  >
    <span
      v-if="icon"
      class="flex size-10 shrink-0 items-center justify-center rounded-md [&_svg]:size-5"
      :class="empty ? 'bg-surface-sunken text-text-muted' : TONES[tone]"
      aria-hidden="true"
    >
      <component :is="icon" />
    </span>
    <span class="flex min-w-0 flex-col">
      <span
        class="text-2xl leading-tight font-bold tabular-nums"
        :class="empty ? 'text-text-muted' : 'text-text'"
        >{{ value }}</span
      >
      <span class="text-[0.8125rem] leading-snug text-text-muted">{{ label }}</span>
    </span>
  </component>
</template>
