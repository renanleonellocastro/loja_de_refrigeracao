<script setup lang="ts">
import { CalendarPlus, MoreVertical, Pencil, Trash2 } from 'lucide-vue-next';
import { runOrToast } from '~/composables/useScreenAction';
import {
  holidayDay,
  holidayFormFrom,
  holidayFormToApi,
  holidayTitle,
  validateHolidayForm,
  type Holiday,
  type HolidayForm,
} from '~/utils/holidays';

/**
 * UC Manter Feriados (RF-42): the days the store is closed besides the weekly hours, from today on. Visit
 * dates leave them out, on the site and in the API. Managers and the super user keep the list.
 */
const api = useApi();
const toast = useToast();
const { confirm } = useConfirm();

const holidays = ref<Holiday[] | null>(null);
const failed = ref(false);
/** Holiday being added (null) or changed, or undefined while the dialog is closed. */
const editing = ref<Holiday | null | undefined>(undefined);
const dialogOpen = computed({
  get: () => editing.value !== undefined,
  // The dialog only writes false (closing); opening goes through startCreate and startEdit.
  set: () => {
    editing.value = undefined;
  },
});
const form = useForm<HolidayForm>(holidayFormFrom(null), { validate: validateHolidayForm });

async function load(): Promise<void> {
  failed.value = false;
  try {
    holidays.value = await unwrap(api.GET('/api/v1/holidays'));
  } catch {
    failed.value = true;
  }
}

function startEdit(holiday: Holiday | null): void {
  form.reset(holidayFormFrom(holiday));
  editing.value = holiday;
}

function sendHoliday(target: Holiday | null, values: HolidayForm) {
  const body = holidayFormToApi(values);
  if (!target) return unwrap(api.POST('/api/v1/holidays', { body }));
  return unwrap(api.PATCH('/api/v1/holidays/{id}', { params: { path: { id: target.id } }, body }));
}

async function save(): Promise<void> {
  const target = editing.value!;
  const done = await form.submit(async (values) => {
    const saved = await sendHoliday(target, values);
    toast.success({ title: `Pronto! ${holidayTitle(saved)} em ${holidayDay(saved)} está na lista.` });
  });
  if (!done) return;
  editing.value = undefined;
  await load();
}

async function deleteHoliday(holiday: Holiday): Promise<void> {
  await unwrap(api.DELETE('/api/v1/holidays/{id}', { params: { path: { id: holiday.id } } }));
  toast.success({ title: `${holidayTitle(holiday)} saiu da lista.` });
  await load();
}

async function startRemove(holiday: Holiday): Promise<void> {
  const confirmed = await confirm({
    title: `Excluir ${holidayTitle(holiday)}?`,
    description: `A loja volta a aceitar visitas em ${holidayDay(holiday)}, se for um dia de funcionamento.`,
    confirmLabel: 'Excluir feriado',
    danger: true,
  });
  if (confirmed) await runOrToast(() => deleteHoliday(holiday));
}

function actionsOf(holiday: Holiday): MenuAction[] {
  return [
    { label: 'Alterar', icon: Pencil, onSelect: () => startEdit(holiday) },
    { label: 'Excluir', icon: Trash2, danger: true, onSelect: () => void startRemove(holiday) },
  ];
}

onMounted(load);
</script>

<template>
  <BaseCard
    title="Feriados e dias fechados"
    description="Nesses dias a loja não abre e não aceita visitas. Inclua os feriados da cidade e as folgas."
  >
    <template #actions>
      <BaseButton variant="secondary" @click="startEdit(null)">
        <CalendarPlus class="size-5" aria-hidden="true" />
        Novo feriado
      </BaseButton>
    </template>

    <ErrorState v-if="failed" kind="server" :heading-level="3" @retry="load" />
    <div v-else-if="!holidays" role="status">
      <span class="sr-only">Carregando feriados…</span>
      <BaseSkeleton preset="list" :rows="3" />
    </div>
    <p v-else-if="holidays.length === 0" class="text-text-muted">Nenhum feriado daqui para frente.</p>
    <BaseListGroup v-else list-label="Feriados">
      <BaseListRow
        v-for="holiday in holidays"
        :key="holiday.id"
        :title="holidayTitle(holiday)"
        :meta="holidayDay(holiday)"
        wrap
      >
        <template #trailing>
          <BaseMenu :items="actionsOf(holiday)" :heading="holidayTitle(holiday)">
            <template #trigger>
              <BaseIconButton
                :label="`Ações de ${holidayTitle(holiday)} em ${holidayDay(holiday)}`"
                size="sm"
              >
                <MoreVertical class="size-5" aria-hidden="true" />
              </BaseIconButton>
            </template>
          </BaseMenu>
        </template>
      </BaseListRow>
    </BaseListGroup>

    <BaseDialog v-model:open="dialogOpen" :title="editing ? 'Alterar feriado' : 'Novo feriado'" size="sm">
      <form id="holiday-form" class="flex flex-col gap-4" novalidate @submit.prevent="save">
        <BaseTextField
          v-model="form.values.date"
          label="Dia"
          type="date"
          :error="form.error('date')"
          required
        />
        <BaseTextField
          v-model="form.values.name"
          label="Nome"
          hint="Opcional, como Natal ou Aniversário da cidade."
          :error="form.error('name')"
        />
      </form>
      <template #footer>
        <BaseButton variant="secondary" @click="dialogOpen = false">Cancelar</BaseButton>
        <BaseButton type="submit" form="holiday-form" :loading="form.pending.value"
          >Salvar feriado</BaseButton
        >
      </template>
    </BaseDialog>
  </BaseCard>
</template>
