<script setup lang="ts">
import { Check } from 'lucide-vue-next';
import { serviceIllustration } from '~/utils/service-requests';

/**
 * Service types as large radio rows, shared by /agendar and /orcamento. A tap or click on a row also emits
 * `pick`, so the wizard moves on at once; arrow keys only change the choice, and "Continuar" moves on.
 */
defineProps<{ types: ServiceType[] | null; failed: boolean; error?: string; legend: string }>();
const emit = defineEmits<{ pick: []; retry: [] }>();
const selected = defineModel<string>({ required: true });

/**
 * A tap or click on the row moves on. The click a keyboard sends (no click count) and the copy the label
 * forwards to its radio only change the choice.
 */
function onRowClick(event: MouseEvent, id: number): void {
  if (event.detail === 0 || event.target instanceof HTMLInputElement) return;
  selected.value = String(id);
  emit('pick');
}
</script>

<template>
  <div>
    <ErrorState v-if="failed" kind="server" :heading-level="3" @retry="emit('retry')" />
    <div v-else-if="!types" class="flex flex-col gap-2" role="status">
      <span class="sr-only">Carregando serviços…</span>
      <BaseSkeleton v-for="n in 4" :key="n" class="h-18 w-full rounded-lg" />
    </div>
    <fieldset v-else>
      <legend class="sr-only">{{ legend }}</legend>
      <div class="grid gap-2 sm:grid-cols-2">
        <label
          v-for="type in types"
          :key="type.id"
          class="flex min-h-(--rc-row-min) cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 transition-[border-color,background-color,transform] duration-150 active:scale-[0.98] has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-focus"
          :class="
            selected === String(type.id)
              ? 'border-primary bg-info-soft'
              : 'border-border bg-surface hover:border-primary/60'
          "
          @click="onRowClick($event, type.id)"
        >
          <input
            v-model="selected"
            type="radio"
            name="serviceTypeId"
            :value="String(type.id)"
            class="sr-only"
            :aria-invalid="error ? 'true' : undefined"
          />
          <img :src="serviceIllustration(type.name)" alt="" width="48" height="48" class="size-12 shrink-0" />
          <span class="min-w-0 flex-1">
            <span class="block font-semibold text-text">{{ type.name }}</span>
            <span class="line-clamp-2 block text-sm text-text-muted">{{ type.description }}</span>
          </span>
          <Check v-if="selected === String(type.id)" class="size-5 shrink-0 text-link" aria-hidden="true" />
        </label>
      </div>
    </fieldset>
    <p v-if="error" class="mt-3 text-sm font-medium text-danger" role="alert">{{ error }}</p>
  </div>
</template>
