<script setup lang="ts">
import { Search, SlidersHorizontal } from 'lucide-vue-next';
import { CONTROL_INPUT_CLASSES, controlFrameClasses } from '~/utils/ui';

/**
 * Search across the full width plus the list filters. On phones the filters (and the sort) live in a
 * bottom sheet behind a "Filtros" button that shows how many are active; from tablets up they sit in a
 * row under the search. The filters slot is rendered in one place only, so its fields never repeat.
 * A list without text search (searchable false) keeps only the "Filtros" button on phones. The action
 * slot holds the main action of the list (such as "Novo pedido"), at the end of the search row.
 */
withDefaults(
  defineProps<{
    searchLabel?: string;
    placeholder?: string;
    activeCount?: number;
    sheetTitle?: string;
    searchable?: boolean;
  }>(),
  { searchLabel: 'Buscar', placeholder: undefined, activeCount: 0, sheetTitle: 'Filtros', searchable: true },
);
const emit = defineEmits<{ search: [term: string]; clear: [] }>();
const term = defineModel<string>('search', { default: '' });
const sheetOpen = ref(false);
const phone = ref(false);
const inputId = useId();

const WIDE_QUERY = '(min-width: 48rem)';
let wide: MediaQueryList | undefined;
const update = (query: MediaQueryList | MediaQueryListEvent) => {
  phone.value = !query.matches;
};
onMounted(() => {
  wide = window.matchMedia(WIDE_QUERY);
  update(wide);
  wide.addEventListener('change', update);
});
onBeforeUnmount(() => wide?.removeEventListener('change', update));
</script>

<template>
  <div class="flex flex-col gap-3" data-testid="filter-bar">
    <div class="flex items-center gap-2" :class="searchable || $slots.action ? '' : 'md:hidden'">
      <form v-if="searchable" role="search" class="min-w-0 flex-1" @submit.prevent="emit('search', term)">
        <label :for="inputId" :class="controlFrameClasses(false)">
          <span class="sr-only">{{ searchLabel }}</span>
          <Search class="size-5 shrink-0 text-text-muted" aria-hidden="true" />
          <input
            :id="inputId"
            v-model="term"
            type="search"
            inputmode="search"
            autocomplete="off"
            :placeholder="placeholder"
            :class="CONTROL_INPUT_CLASSES"
          />
        </label>
      </form>
      <BaseButton
        v-if="$slots.filters"
        variant="secondary"
        class="md:hidden"
        :class="searchable ? '' : 'flex-1'"
        @click="sheetOpen = true"
      >
        <template #icon><SlidersHorizontal /></template>
        <span :class="searchable ? 'max-sm:sr-only' : ''">Filtros</span>
        <template v-if="activeCount">
          <span
            class="flex size-5 items-center justify-center rounded-full bg-primary text-xs text-on-primary"
            aria-hidden="true"
            >{{ activeCount }}</span
          >
          <span class="sr-only">, {{ activeCount }} {{ activeCount === 1 ? 'ativo' : 'ativos' }}</span>
        </template>
      </BaseButton>
      <slot name="action" />
    </div>
    <div v-if="$slots.filters && !phone" class="hidden flex-wrap items-end gap-3 md:flex">
      <slot name="filters" />
    </div>
    <BaseDialog v-if="$slots.filters && phone" v-model:open="sheetOpen" :title="sheetTitle">
      <div class="flex flex-col gap-4"><slot name="filters" /></div>
      <template #footer>
        <BaseButton variant="ghost" @click="emit('clear')">Limpar filtros</BaseButton>
        <BaseButton @click="sheetOpen = false">Ver resultados</BaseButton>
      </template>
    </BaseDialog>
  </div>
</template>
