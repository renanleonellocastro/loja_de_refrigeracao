<script setup lang="ts">
/**
 * Rows grouped on one surface and split by hairlines (inset group), instead of one card per item.
 * Fill it with BaseListRow. The optional label titles the group for sighted and screen reader users.
 */
withDefaults(defineProps<{ label?: string; headingLevel?: 2 | 3 | 4 }>(), {
  label: undefined,
  headingLevel: 2,
});

const headingId = useId();
</script>

<template>
  <section class="flex flex-col gap-2" :aria-labelledby="label ? headingId : undefined">
    <component
      :is="`h${headingLevel}`"
      v-if="label"
      :id="headingId"
      class="px-1 font-sans text-sm font-semibold text-text-muted"
    >
      {{ label }}
    </component>
    <ul role="list" class="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
      <slot />
    </ul>
  </section>
</template>
