<script setup lang="ts">
import { NuxtLink } from '#components';
import { ChevronRight } from 'lucide-vue-next';

/**
 * One row of a BaseListGroup: leading icon or thumbnail, title, one meta line and a trailing value or
 * badge. With a route the whole row is the link and ends in a chevron.
 */
withDefaults(
  defineProps<{
    title: string;
    meta?: string;
    value?: string;
    to?: string;
    /** Long names that must stay readable (products at the counter) wrap to two lines instead of one. */
    wrap?: boolean;
  }>(),
  { meta: undefined, value: undefined, to: undefined, wrap: false },
);

const ROW = 'flex min-h-(--rc-row-min) w-full items-center gap-3 px-4 py-3 text-left';
</script>

<template>
  <li>
    <component
      :is="to ? NuxtLink : 'div'"
      :to="to"
      :class="[ROW, to ? 'transition-colors hover:bg-surface-sunken active:bg-surface-sunken' : '']"
    >
      <span v-if="$slots.leading" class="flex shrink-0 items-center text-text-muted [&_svg]:size-5">
        <slot name="leading" />
      </span>
      <span class="flex min-w-0 flex-1 flex-col gap-0.5">
        <span class="font-medium text-text" :class="wrap ? 'line-clamp-2 break-words' : 'truncate'">{{
          title
        }}</span>
        <span v-if="meta || $slots.meta" class="truncate text-sm text-text-muted">
          <slot name="meta">{{ meta }}</slot>
        </span>
      </span>
      <span v-if="value || $slots.trailing" class="flex shrink-0 items-center gap-2 text-right">
        <slot name="trailing">
          <span class="rc-money font-semibold text-text">{{ value }}</span>
        </slot>
      </span>
      <ChevronRight v-if="to" class="size-4.5 shrink-0 text-text-muted" aria-hidden="true" />
    </component>
  </li>
</template>
