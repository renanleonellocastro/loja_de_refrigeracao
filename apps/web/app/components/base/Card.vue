<script setup lang="ts">
withDefaults(
  defineProps<{
    title?: string;
    description?: string;
    /** Element for the title, to keep the page outline right. */
    headingLevel?: 2 | 3 | 4;
    padding?: 'none' | 'md' | 'lg';
    interactive?: boolean;
    /** Draws a rule under the header; off by default for a flatter card. */
    divided?: boolean;
  }>(),
  { title: undefined, description: undefined, headingLevel: 2, padding: 'md' },
);
</script>

<template>
  <section
    class="flex flex-col overflow-hidden rounded-lg border border-border bg-surface"
    :class="[
      interactive
        ? 'transition-[border-color,transform] duration-200 ease-brand hover:border-primary/50 active:scale-[0.99]'
        : '',
    ]"
  >
    <header
      v-if="title || $slots.actions"
      class="flex flex-wrap items-start justify-between gap-3 px-(--rc-card-p) pt-(--rc-card-p)"
      :class="divided || padding === 'none' ? 'border-b border-border pb-3' : ''"
    >
      <div class="min-w-0">
        <component :is="`h${headingLevel}`" v-if="title" class="font-sans text-h2 font-semibold text-text">{{
          title
        }}</component>
        <p v-if="description" class="mt-0.5 text-sm text-text-muted">{{ description }}</p>
      </div>
      <div v-if="$slots.actions" class="flex shrink-0 items-center gap-2"><slot name="actions" /></div>
    </header>
    <div :class="{ 'p-(--rc-card-p)': padding === 'md', 'p-6 sm:p-8': padding === 'lg' }" class="flex-1">
      <slot />
    </div>
    <footer v-if="$slots.footer" class="border-t border-border bg-surface-sunken/60 px-(--rc-card-p) py-3">
      <slot name="footer" />
    </footer>
  </section>
</template>
