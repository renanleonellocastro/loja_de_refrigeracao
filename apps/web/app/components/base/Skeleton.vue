<script setup lang="ts">
/**
 * Loading placeholder. Without a preset it is one block sized by the caller's classes; the presets draw a
 * whole list, detail screen or row of stat tiles. It fades in after 300 ms, so quick loads never flash.
 */
export type SkeletonPreset = 'list' | 'detail' | 'stats';

withDefaults(defineProps<{ preset?: SkeletonPreset; rows?: number }>(), { preset: undefined, rows: 3 });

const BLOCK =
  'block bg-surface-sunken bg-[linear-gradient(100deg,transparent_20%,rgb(255_255_255/0.55)_50%,transparent_80%)] bg-size-[200%_100%] animate-rc-skeleton dark:bg-[linear-gradient(100deg,transparent_20%,rgb(255_255_255/0.06)_50%,transparent_80%)]';
</script>

<template>
  <span v-if="!preset" :class="BLOCK" aria-hidden="true" />
  <div
    v-else-if="preset === 'list'"
    class="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface"
    aria-hidden="true"
    data-preset="list"
  >
    <div v-for="row in rows" :key="row" class="flex min-h-(--rc-row-min) items-center gap-3 px-4 py-3">
      <span :class="BLOCK" class="size-10 shrink-0 rounded-md" />
      <span class="flex flex-1 flex-col gap-2">
        <span :class="BLOCK" class="h-3.5 w-3/5 rounded" />
        <span :class="BLOCK" class="h-3 w-2/5 rounded" />
      </span>
      <span :class="BLOCK" class="h-4 w-14 rounded" />
    </div>
  </div>
  <div v-else-if="preset === 'detail'" class="flex flex-col gap-4" aria-hidden="true" data-preset="detail">
    <span :class="BLOCK" class="h-7 w-2/3 rounded-md" />
    <span :class="BLOCK" class="h-4 w-1/3 rounded" />
    <span v-for="row in rows" :key="row" :class="BLOCK" class="h-24 w-full rounded-lg" />
  </div>
  <div v-else class="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-hidden="true" data-preset="stats">
    <span v-for="tile in 4" :key="tile" :class="BLOCK" class="h-20 rounded-lg" />
  </div>
</template>
