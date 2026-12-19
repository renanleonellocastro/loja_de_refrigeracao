<script setup lang="ts">
/**
 * A real photo of the store as AVIF and WebP with a JPEG fallback, responsive widths and a fixed size,
 * so nothing shifts while it loads. A plain <picture> instead of <NuxtPicture>, which renders an inline
 * onerror handler that the CSP blocks.
 */
const props = defineProps<{
  src: string;
  alt: string;
  caption: string;
  width: number;
  height: number;
  widths: number[];
  sizes: string;
}>();

const image = useImage();

function srcset(format: string): string {
  return props.widths.map((width) => `${image(props.src, { format, width })} ${width}w`).join(', ');
}
</script>

<template>
  <figure class="flex flex-col gap-3">
    <picture class="block overflow-hidden rounded-lg border border-border bg-surface-sunken">
      <source type="image/avif" :srcset="srcset('avif')" :sizes="sizes" />
      <source type="image/webp" :srcset="srcset('webp')" :sizes="sizes" />
      <img
        :src="image(src, { format: 'jpeg', width: Math.min(width, 1280) })"
        :srcset="srcset('jpeg')"
        :sizes="sizes"
        :width="width"
        :height="height"
        loading="lazy"
        decoding="async"
        :alt="alt"
        class="block h-auto w-full"
      />
    </picture>
    <figcaption class="text-sm text-text-muted">{{ caption }}</figcaption>
  </figure>
</template>
