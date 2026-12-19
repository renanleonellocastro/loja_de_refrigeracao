<script setup lang="ts">
import { can } from '@rc/contracts';
import { CalendarClock, ChevronDown, MapPin, Navigation, Phone, Trash2, UserRound } from 'lucide-vue-next';
import {
  REPORT_STATUS_LABELS,
  appliance,
  appointmentAddress,
  formatLongDay,
  formatTimeRange,
  isMovable,
  mapsUrl,
  storeDay,
  technicianName,
} from '~/utils/agenda';
import type { ConfirmOptions } from '~/composables/useConfirm';
import { holdWhile, runOrToast } from '~/composables/useScreenAction';
import { formatDateTime, formatMoney, formatPhone } from '~/utils/masks';

/**
 * A visit of the agenda: customer, phone, address with the route, the problem with its photos, the status and
 * the report. Management reschedules (If-Match with the ETag) and the super user deletes; the technician
 * finalizes the service here (UC Finalizar Serviço).
 */
definePageMeta({ layout: 'area', permission: 'appointments.read', title: 'Atendimento' });

const REMOVAL_QUESTION: ConfirmOptions = {
  title: 'Excluir este atendimento da agenda?',
  description: 'A solicitação volta a esperar agendamento e o cliente e o técnico são avisados.',
  confirmLabel: 'Excluir atendimento',
  danger: true,
};

const api = useApi();
const route = useRoute();
const toast = useToast();
const actor = useCurrentActor();
const { confirm } = useConfirm();
const { colorOf } = useTechnicianColors();

const appointment = ref<Appointment | null>(null);
const etag = ref('');
const request = ref<ServiceRequest | null>(null);
const failed = ref(false);
const notFound = ref(false);
const editing = ref(false);
const deleting = ref(false);

const id = computed(() => Number(route.params.id));
useHead({ title: computed(() => `Atendimento ${id.value} | Refrigeração Castro`) });

const canManage = computed(() => can(actor.value, 'appointments.manage'));
const canDelete = computed(() => can(actor.value, 'appointments.delete'));
const canFinish = computed(
  () => can(actor.value, 'appointments.complete') && appointment.value?.request.status === 'SCHEDULED',
);
/** An approved report is history: it starts folded so the visit itself stays on top. */
const reportFolded = computed(() => appointment.value?.report?.status === 'APPROVED');
const when = computed(() => {
  const visit = appointment.value!;
  return `${formatLongDay(storeDay(visit.startsAt))}, ${formatTimeRange(visit.startsAt, visit.endsAt)}`;
});

/** The photos of the problem come with the request; without them the visit still shows. */
async function loadRequest(requestId: number): Promise<void> {
  request.value = await unwrap(
    api.GET('/api/v1/service-requests/{id}', { params: { path: { id: requestId } } }),
  ).catch(() => null);
}

async function load(): Promise<void> {
  failed.value = false;
  const result = await api
    .GET('/api/v1/appointments/{id}', { params: { path: { id: id.value } } })
    .catch(() => null);
  if (!result?.data) {
    notFound.value = result?.response.status === 404;
    failed.value = true;
    return;
  }
  appointment.value = result.data;
  etag.value = result.response.headers.get('etag') ?? '';
  await loadRequest(result.data.request.id);
}

function saved(next: Appointment): void {
  editing.value = false;
  toast.success({ title: 'Atendimento alterado. O cliente e o técnico foram avisados.' });
  appointment.value = next;
  void load();
}

function stale(): void {
  void load();
}

function finished(next: Appointment): void {
  appointment.value = next;
  void load();
}

async function deleteAppointment(): Promise<void> {
  await unwrap(api.DELETE('/api/v1/appointments/{id}', { params: { path: { id: id.value } } }));
  toast.success({ title: 'Atendimento excluído da agenda.' });
  await navigateTo('/agenda');
}

async function remove(): Promise<void> {
  if (!(await confirm(REMOVAL_QUESTION))) return;
  await holdWhile(deleting, true, false, () => runOrToast(deleteAppointment));
}

onMounted(load);
</script>

<template>
  <!-- On phones the finalize button is pinned above the bottom bar: leave room for it. -->
  <div class="mx-auto flex max-w-5xl flex-col gap-5" :class="{ 'pb-20 md:pb-0': canFinish }">
    <ErrorState v-if="failed" :kind="notFound ? 'not-found' : 'server'" :heading-level="2" @retry="load" />

    <div v-else-if="!appointment" class="grid gap-5 lg:grid-cols-[1fr_20rem]" role="status">
      <span class="sr-only">Carregando o atendimento…</span>
      <BaseSkeleton class="h-72 w-full rounded-xl" />
      <BaseSkeleton class="h-56 w-full rounded-xl" />
    </div>

    <template v-else>
      <BasePageHeader
        :title="appointment.request.serviceType"
        back-to="/agenda"
        back-label="Agenda"
        :heading-level="2"
      >
        <template #status>
          <BaseStatusBadge
            kind="serviceRequest"
            :status="appointment.request.status"
            :data-status="appointment.request.status"
          />
        </template>
        <template #description>
          <span class="flex items-center gap-2 text-base font-semibold text-text first-letter:uppercase">
            <CalendarClock class="size-4 shrink-0" aria-hidden="true" />
            {{ when }}
          </span>
        </template>
        <template v-if="canManage || canDelete" #action>
          <BaseButton v-if="canManage && isMovable(appointment)" variant="secondary" @click="editing = true">
            <CalendarClock class="size-5" aria-hidden="true" />
            Remarcar
          </BaseButton>
          <BaseButton v-if="canDelete" variant="danger" :loading="deleting" @click="remove">
            <Trash2 class="size-5" aria-hidden="true" />
            Excluir
          </BaseButton>
        </template>
      </BasePageHeader>

      <section
        class="flex flex-col gap-4 rounded-lg border border-border bg-surface p-(--rc-card-p)"
        aria-label="Cliente e endereço"
        data-testid="visit-contact"
      >
        <div class="flex flex-col gap-2 text-text">
          <p class="flex items-center gap-2 text-lg font-semibold">
            <UserRound class="size-5 shrink-0 text-text-muted" aria-hidden="true" />
            {{ appointment.request.customer.name }}
          </p>
          <p class="flex items-start gap-2">
            <MapPin class="mt-0.5 size-5 shrink-0 text-text-muted" aria-hidden="true" />
            {{ appointmentAddress(appointment.request.address) }}
          </p>
          <p class="flex items-center gap-2 text-sm text-text-muted">
            <span class="flex size-5 shrink-0 items-center justify-center" aria-hidden="true">
              <span
                v-dynamic-style="{ 'background-color': colorOf(appointment.employee.id) }"
                class="size-3 rounded-full"
              />
            </span>
            Técnico: {{ technicianName(appointment) }}
          </p>
        </div>
        <div class="grid gap-2" :class="{ 'grid-cols-2': appointment.request.customer.phone }">
          <BaseButton
            v-if="appointment.request.customer.phone"
            :to="`tel:${appointment.request.customer.phone}`"
            variant="secondary"
            size="lg"
          >
            <Phone class="size-5 shrink-0" aria-hidden="true" />
            <span class="flex flex-col items-start leading-tight">
              Ligar
              <span class="text-xs font-normal text-text-muted">{{
                formatPhone(appointment.request.customer.phone)
              }}</span>
            </span>
          </BaseButton>
          <BaseButton :to="mapsUrl(appointment.request.address)" size="lg">
            <Navigation class="size-5 shrink-0" aria-hidden="true" />
            <span>Abrir rota<span class="sr-only"> no mapa</span></span>
          </BaseButton>
        </div>
      </section>

      <BaseAlert
        v-if="canManage && appointment.needsReassignment"
        tone="warning"
        title="O técnico deste atendimento foi excluído"
        data-testid="needs-reassignment"
      >
        Escolha outro técnico em Remarcar. O cliente e o novo técnico são avisados.
      </BaseAlert>

      <BaseAlert
        v-if="appointment.report?.status === 'REWORK'"
        tone="warning"
        title="A gerência pediu um ajuste no relatório"
        data-testid="rework-comment"
      >
        {{ appointment.report.reworkComment }}
      </BaseAlert>

      <div class="grid items-start gap-5" :class="{ 'lg:grid-cols-[1fr_20rem]': canManage }">
        <div class="flex min-w-0 flex-col gap-5">
          <BaseCard title="Problema" :heading-level="3">
            <p class="text-sm font-semibold text-text-muted">{{ appliance(appointment.request) }}</p>
            <p class="mt-2 whitespace-pre-line text-text" data-testid="appointment-problem">
              {{ appointment.request.problem }}
            </p>
            <div v-if="request" class="mt-4">
              <ServicePhotos :photos="request.photos" />
            </div>
          </BaseCard>

          <details
            v-if="appointment.report"
            class="group rounded-lg border border-border bg-surface"
            :open="!reportFolded"
          >
            <summary
              class="grid min-h-14 cursor-pointer list-none grid-cols-[1fr_auto] items-center gap-x-3 gap-y-0.5 p-(--rc-card-p) [&::-webkit-details-marker]:hidden"
            >
              <h3 class="font-sans text-h2 font-semibold text-text">Relatório do serviço</h3>
              <ChevronDown
                class="row-span-2 size-5 text-text-muted transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
              <span class="text-sm font-semibold text-text-muted" data-testid="report-status">
                {{ REPORT_STATUS_LABELS[appointment.report.status] }} · enviado em
                {{ formatDateTime(appointment.report.submittedAt) }}
              </span>
            </summary>
            <div class="px-(--rc-card-p) pb-(--rc-card-p)">
              <dl class="flex flex-col gap-3 text-sm">
                <div>
                  <dt class="font-semibold text-text-muted">Defeito encontrado</dt>
                  <dd class="whitespace-pre-line text-text">
                    {{ appointment.report.defectFound ? appointment.report.defectDescription : 'Não' }}
                  </dd>
                </div>
                <div>
                  <dt class="font-semibold text-text-muted">Reparo realizado</dt>
                  <dd class="whitespace-pre-line text-text">{{ appointment.report.repairDescription }}</dd>
                </div>
                <div v-if="appointment.report.amountCents !== null">
                  <dt class="font-semibold text-text-muted">Valor do serviço</dt>
                  <dd class="rc-money text-text" data-testid="report-amount">
                    {{ formatMoney(appointment.report.amountCents) }}
                  </dd>
                </div>
              </dl>
              <div class="mt-4">
                <ServicePhotos :photos="appointment.report.photos" subject="do serviço" />
              </div>
            </div>
          </details>

          <BaseCard v-if="canFinish" id="finalizar" title="Finalizar serviço" :heading-level="3">
            <AgendaReportForm :key="appointment.version" :appointment="appointment" @done="finished" />
          </BaseCard>
        </div>

        <BaseCard v-if="canManage" title="Solicitação" :heading-level="3">
          <NuxtLink :to="`/solicitacoes/${appointment.request.id}`" class="font-semibold text-link">
            Solicitação {{ appointment.request.id }}
          </NuxtLink>
        </BaseCard>
      </div>

      <BaseDialog
        v-model:open="editing"
        title="Remarcar atendimento"
        :description="appointment.request.customer.name"
      >
        <AgendaScheduleForm
          :appointment="appointment"
          :etag="etag"
          @saved="saved"
          @stale="stale"
          @cancel="editing = false"
        />
      </BaseDialog>
    </template>
  </div>
</template>
