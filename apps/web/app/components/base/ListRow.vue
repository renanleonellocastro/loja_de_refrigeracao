<script setup lang="ts">
import { NuxtLink } from '#components';
import { ChevronRight } from 'lucide-vue-next';

/**
 * One row of a BaseListGroup: leading icon or thumbnail, title, one meta line and a trailing value or
 * badge. With a route the whole row is the link and ends in a chevron. Extra lines under the meta go in the
 * `body` slot; content in the `expanded` slot turns the row into a disclosure that opens it below.
 */
withDefaults(
  defineProps<{
    title: string;
    meta?: string;
    value?: string;
    to?: string;
    /**
     * Long text that must stay readable wraps instead of being cut: the title to two lines (products at the
     * counter) and the meta line in full (the visit date in "Meus agendamentos" on phones).
     */
    wrap?: boolean;
  }>(),
  { meta: undefined, value: undefined, to: undefined, wrap: false },
);

const slots = useSlots();
const expandable = computed(() => Boolean(slots.expanded));

const ROW = 'flex min-h-(--rc-row-min) w-full items-center gap-3 px-4 py-3 text-left';
const INTERACTIVE = 'transition-colors hover:bg-surface-sunken active:bg-surface-sunken';
const SUMMARY = 'cursor-pointer list-none [&::-webkit-details-marker]:hidden';

function rowTag(to: string | undefined) {
  if (to) return NuxtLink;
  return expandable.value ? 'summary' : 'div';
}

function rowClass(to: string | undefined): string[] {
  if (to) return [ROW, INTERACTIVE];
  return expandable.value ? [ROW, INTERACTIVE, SUMMARY] : [ROW];
}
</script>

<template>
  <li>
    <component :is="expandable ? 'details' : 'div'" :class="{ group: expandable }">
      <component :is="rowTag(to)" :to="to" :class="rowClass(to)">
        <span v-if="$slots.leading" class="flex shrink-0 items-center text-text-muted [&_svg]:size-5">
          <slot name="leading" />
        </span>
        <span class="flex min-w-0 flex-1 flex-col gap-0.5">
          <span class="font-medium text-text" :class="wrap ? 'line-clamp-2 break-words' : 'truncate'">{{
            title
          }}</span>
          <span
            v-if="meta || $slots.meta"
            class="text-sm text-text-muted"
            :class="wrap ? 'break-words' : 'truncate'"
          >
            <slot name="meta">{{ meta }}</slot>
          </span>
          <slot name="body" />
        </span>
        <span v-if="value || $slots.trailing" class="flex shrink-0 items-center gap-2 text-right">
          <slot name="trailing">
            <span class="rc-money font-semibold text-text">{{ value }}</span>
          </slot>
        </span>
        <ChevronRight v-if="to" class="size-4.5 shrink-0 text-text-muted" aria-hidden="true" />
      </component>
      <slot name="expanded" />
    </component>
  </li>
</template>
