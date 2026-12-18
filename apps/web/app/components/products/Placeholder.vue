<script setup lang="ts">
/**
 * Stand in for a product without a photo: a soft tinted surface with the icon of its category in a disc and,
 * when the box is large enough (container query), a short note that the photo is missing. It never pretends to
 * be a photo; the real one replaces it as soon as staff upload it on the product page.
 */
const props = defineProps<{ alt: string; categoryName?: string | null }>();

const icon = computed(() => placeholderIcon(props.categoryName));
</script>

<template>
  <span
    class="@container flex size-full flex-col items-center justify-center gap-2 bg-linear-to-br from-surface-sunken to-info-soft/50 text-on-info-soft"
    :role="alt ? 'img' : undefined"
    :aria-label="alt ? `${alt}, sem foto` : undefined"
    :aria-hidden="alt ? undefined : 'true'"
    data-testid="product-placeholder"
  >
    <span
      class="flex aspect-square w-2/5 max-w-28 items-center justify-center rounded-full bg-surface/80 ring-1 ring-border @max-[6rem]:w-3/5 @max-[6rem]:bg-transparent @max-[6rem]:ring-0"
    >
      <component :is="icon" class="size-1/2" stroke-width="1.5" aria-hidden="true" />
    </span>
    <span class="hidden text-xs font-medium text-text-muted @[10rem]:block">Sem foto ainda</span>
  </span>
</template>
