<script setup lang="ts">
/** Stand in for a product without a photo: a sunken surface with the icon of its category. */
const props = defineProps<{ alt: string; categoryName?: string | null }>();

const icon = computed(() => placeholderIcon(props.categoryName));
</script>

<template>
  <span
    class="flex size-full items-center justify-center bg-surface-sunken text-text-muted"
    :role="alt ? 'img' : undefined"
    :aria-label="alt ? `${alt}, sem foto` : undefined"
    :aria-hidden="alt ? undefined : 'true'"
    data-testid="product-placeholder"
  >
    <component
      :is="icon"
      class="size-1/4 max-h-10 max-w-10 min-h-5 min-w-5"
      stroke-width="1.5"
      aria-hidden="true"
    />
  </span>
</template>
