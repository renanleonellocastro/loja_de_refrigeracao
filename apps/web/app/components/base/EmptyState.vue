<script setup lang="ts">
import type { Component } from 'vue';

/**
 * Empty list or screen: why it is empty and the next useful thing to do. Pass an icon that matches the
 * content (a package for orders, a calendar for the agenda); without one the shared illustration shows.
 * The "next" slot points at the next item, such as "Próxima visita: domingo, 20/12".
 */
withDefaults(defineProps<{ title: string; text?: string; headingLevel?: 2 | 3 | 4; icon?: Component }>(), {
  text: undefined,
  headingLevel: 2,
  icon: undefined,
});
</script>

<template>
  <div class="flex flex-col items-center px-6 py-10 text-center">
    <div aria-hidden="true" class="mb-4">
      <span
        v-if="icon"
        class="flex size-14 items-center justify-center rounded-full bg-info-soft text-on-info-soft"
        data-testid="empty-icon"
      >
        <component :is="icon" class="size-7" stroke-width="1.75" />
      </span>
      <span v-else class="block text-castro-500 dark:text-castro-300">
        <slot name="illustration">
          <IllustrationEmptyBox class="h-24 w-auto" />
        </slot>
      </span>
    </div>
    <component :is="`h${headingLevel}`" class="font-sans text-h2 font-semibold text-text">{{
      title
    }}</component>
    <p v-if="text" class="mt-1.5 max-w-md text-text-muted">{{ text }}</p>
    <div v-if="$slots.next" class="mt-4 w-full max-w-sm"><slot name="next" /></div>
    <div v-if="$slots.action" class="mt-6 flex flex-wrap justify-center gap-3"><slot name="action" /></div>
  </div>
</template>
