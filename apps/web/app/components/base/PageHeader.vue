<script setup lang="ts">
import { ChevronLeft, EllipsisVertical } from 'lucide-vue-next';
import type { MenuAction } from '~/utils/types';

/**
 * Top of a screen: back link, the one title of the page, its status and description, one primary
 * action and an overflow menu for the rest. Detail pages use it instead of ad hoc header blocks.
 */
withDefaults(
  defineProps<{
    title: string;
    description?: string;
    backTo?: string;
    backLabel?: string;
    /** Secondary actions, shown in the overflow menu. */
    menu?: MenuAction[];
    menuLabel?: string;
    /** 1 on real pages; the living guide shows it at a lower level to keep one h1 per page. */
    headingLevel?: 1 | 2 | 3 | 4;
  }>(),
  {
    description: undefined,
    backTo: undefined,
    backLabel: 'Voltar',
    menu: () => [],
    menuLabel: 'Mais ações',
    headingLevel: 1,
  },
);
</script>

<template>
  <header class="flex flex-col gap-2" data-testid="page-header">
    <NuxtLink
      v-if="backTo"
      :to="backTo"
      class="-ml-1 inline-flex min-h-11 items-center gap-1 self-start rounded-md pr-2 text-sm font-semibold text-link hover:underline"
    >
      <ChevronLeft class="size-4.5" aria-hidden="true" />
      {{ backLabel }}
    </NuxtLink>
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div class="flex min-w-0 flex-1 flex-col gap-1.5">
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <component :is="`h${headingLevel}`" class="font-display text-h1 font-extrabold text-text">{{
            title
          }}</component>
          <slot name="status" />
        </div>
        <p v-if="description || $slots.description" class="text-sm text-text-muted">
          <slot name="description">{{ description }}</slot>
        </p>
      </div>
      <div v-if="$slots.action || menu.length" class="flex shrink-0 items-center gap-2">
        <slot name="action" />
        <BaseMenu v-if="menu.length" :items="menu">
          <template #trigger>
            <BaseIconButton :label="menuLabel" variant="secondary">
              <EllipsisVertical />
            </BaseIconButton>
          </template>
        </BaseMenu>
      </div>
    </div>
  </header>
</template>
