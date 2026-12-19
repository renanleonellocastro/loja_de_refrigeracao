<script setup lang="ts">
/**
 * Rows grouped on one surface and split by hairlines (inset group), instead of one card per item.
 * Fill it with BaseListRow. The optional label titles the group for sighted and screen reader users;
 * `listLabel` names the list for screen readers only. `ordered` makes it a numbered list (an `ol`), for
 * lists whose order means something, like the categories.
 */
withDefaults(
  defineProps<{ label?: string; headingLevel?: 2 | 3 | 4; listLabel?: string; ordered?: boolean }>(),
  { label: undefined, headingLevel: 2, listLabel: undefined, ordered: false },
);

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
    <component
      :is="ordered ? 'ol' : 'ul'"
      role="list"
      :aria-label="listLabel"
      class="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface"
    >
      <slot />
    </component>
  </section>
</template>
