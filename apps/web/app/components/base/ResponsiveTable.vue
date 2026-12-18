<script setup lang="ts" generic="Row extends Record<string, unknown>">
import { ChevronRight } from 'lucide-vue-next';
import type { TableColumn } from '~/utils/types';
/**
 * Table on tablets and desktops, grouped list rows on phones. On a phone row the first column is the
 * title, the columns marked `phone: 'trailing'` sit on the right and the others share one meta line.
 * With `linked`, the first link of the title stretches over the whole row, which ends in a chevron.
 * Slot `#cell-<key>` customizes a cell in both views; `#empty` shows when there are no rows.
 */
const props = withDefaults(
  defineProps<{
    columns: TableColumn[];
    rows: Row[];
    rowKey: keyof Row & string;
    /** Describes the table for screen readers. */
    caption: string;
    loading?: boolean;
    skeletonRows?: number;
    linked?: boolean;
  }>(),
  { skeletonRows: 4 },
);

const titleColumn = computed(() => props.columns[0]!);
const metaColumns = computed(() =>
  props.columns.slice(1).filter((column) => (column.phone ?? 'meta') === 'meta'),
);
const trailingColumns = computed(() => props.columns.filter((column) => column.phone === 'trailing'));

/** The title link covers the row (stretched link), so the whole row is one touch target. */
const STRETCHED_LINK =
  '[&_a]:text-text [&_a]:no-underline [&_a]:after:absolute [&_a]:after:inset-0 [&_a]:after:content-[""]';

function cellText(row: Row, key: string): string {
  const value = row[key];
  return value === null || value === undefined ? '' : String(value);
}

function alignClass(column: TableColumn): string {
  return column.align === 'end' ? 'text-right tabular-nums' : 'text-left';
}

function priorityClass(column: TableColumn): string {
  return column.priority === 'low' ? 'hidden lg:table-cell' : '';
}
</script>

<template>
  <div :aria-busy="loading || undefined">
    <div v-if="loading" role="status" aria-label="Carregando">
      <BaseSkeleton preset="list" :rows="skeletonRows" />
    </div>

    <div v-else-if="rows.length === 0">
      <slot name="empty">
        <BaseEmptyState
          title="Nada por aqui ainda"
          text="Quando houver registros, eles aparecem nesta lista."
        />
      </slot>
    </div>

    <template v-else>
      <div class="hidden overflow-x-auto rounded-lg border border-border bg-surface md:block">
        <table class="w-full border-collapse text-sm">
          <caption class="sr-only">
            {{
              caption
            }}
          </caption>
          <thead class="bg-surface-sunken/70">
            <tr>
              <th
                v-for="column in columns"
                :key="column.key"
                scope="col"
                class="px-4 py-3 text-xs font-semibold tracking-wide text-text-muted uppercase first:pl-6 last:pr-6"
                :class="[alignClass(column), priorityClass(column)]"
              >
                {{ column.label }}
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-border">
            <tr
              v-for="row in rows"
              :key="String(row[rowKey])"
              class="transition-colors duration-150 hover:bg-info-soft/40"
            >
              <td
                v-for="column in columns"
                :key="column.key"
                class="px-4 py-3.5 text-text first:pl-6 first:font-semibold last:pr-6"
                :class="[alignClass(column), priorityClass(column)]"
              >
                <slot :name="`cell-${column.key}`" :row="row" :value="row[column.key]">
                  {{ cellText(row, column.key) }}
                </slot>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <ul
        role="list"
        class="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface md:hidden"
        :aria-label="caption"
      >
        <li
          v-for="row in rows"
          :key="String(row[rowKey])"
          class="relative flex min-h-(--rc-row-min) items-center gap-3 px-4 py-3"
          :class="linked ? 'transition-colors active:bg-surface-sunken' : ''"
        >
          <div class="flex min-w-0 flex-1 flex-col gap-0.5">
            <div class="min-w-0 font-medium break-words text-text" :class="linked ? STRETCHED_LINK : ''">
              <slot :name="`cell-${titleColumn.key}`" :row="row" :value="row[titleColumn.key]">
                {{ cellText(row, titleColumn.key) }}
              </slot>
            </div>
            <p v-if="metaColumns.length" class="truncate text-sm text-text-muted">
              <template v-for="(column, index) in metaColumns" :key="column.key">
                <span v-if="index > 0" aria-hidden="true"> · </span>
                <slot :name="`cell-${column.key}`" :row="row" :value="row[column.key]">
                  {{ cellText(row, column.key) }}
                </slot>
              </template>
            </p>
          </div>
          <div v-if="trailingColumns.length" class="flex shrink-0 flex-col items-end gap-1 text-sm text-text">
            <span v-for="column in trailingColumns" :key="column.key" class="rc-money font-semibold">
              <slot :name="`cell-${column.key}`" :row="row" :value="row[column.key]">
                {{ cellText(row, column.key) }}
              </slot>
            </span>
          </div>
          <ChevronRight v-if="linked" class="size-4.5 shrink-0 text-text-muted" aria-hidden="true" />
        </li>
      </ul>
    </template>
  </div>
</template>
