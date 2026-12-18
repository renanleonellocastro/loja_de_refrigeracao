<script setup lang="ts">
import type { ApiSchemas } from '@rc/contracts';

/**
 * Product photo with the API variants in srcset (AVIF first, WebP as the fallback) and its real size, so the
 * browser picks the lightest file and the layout does not jump. Without a photo, or when it fails to load,
 * shows the category placeholder.
 */
const props = withDefaults(
  defineProps<{
    image: ApiSchemas['Image'] | null;
    alt: string;
    /** Rendered width hint for the browser, for example "(min-width: 1024px) 25vw, 50vw". */
    sizes?: string;
    /** Above the fold images load right away; the rest wait until they are near the screen. */
    eager?: boolean;
    /** cover fills the box (cards, thumbnails); contain shows the whole photo (zoom viewer). */
    fit?: 'cover' | 'contain';
    /** Picks the icon of the placeholder shown when there is no photo. */
    categoryName?: string | null;
  }>(),
  {
    sizes: '(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw',
    fit: 'cover',
    categoryName: undefined,
  },
);

const FITS = { cover: 'object-cover', contain: 'object-contain' } as const;

const config = useRuntimeConfig();
const failed = ref(false);
watch(
  () => props.image?.url,
  () => {
    failed.value = false;
  },
);

const source = computed(() =>
  props.image && !failed.value
    ? {
        src: mediaUrl(config.public.apiBase, props.image.url),
        srcset: mediaSrcset(config.public.apiBase, props.image.srcset),
        // Carts saved in the browser before AVIF existed have no avifSrcset.
        avifSrcset: props.image.avifSrcset
          ? mediaSrcset(config.public.apiBase, props.image.avifSrcset)
          : null,
        width: props.image.width,
        height: props.image.height,
      }
    : null,
);
</script>

<template>
  <picture v-if="source" class="contents">
    <source v-if="source.avifSrcset" type="image/avif" :srcset="source.avifSrcset" :sizes="sizes" />
    <img
      :src="source.src"
      :srcset="source.srcset"
      :sizes="sizes"
      :width="source.width"
      :height="source.height"
      :alt="alt"
      :loading="eager ? 'eager' : 'lazy'"
      :fetchpriority="eager ? 'high' : undefined"
      decoding="async"
      class="size-full"
      :class="FITS[fit]"
      @error="failed = true"
    />
  </picture>
  <ProductsPlaceholder v-else :alt="alt" :category-name="categoryName" />
</template>
