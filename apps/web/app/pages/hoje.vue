<script setup lang="ts">
import { CalendarCheck, CheckCheck, Navigation, Phone } from 'lucide-vue-next';
import {
  dayRange,
  formatLongDay,
  formatTimeRange,
  mapsUrl,
  nextVisit,
  storeDay,
  upcomingRange,
  REPORT_STATUS_LABELS,
} from '~/utils/agenda';
import { formatDateTime } from '~/utils/masks';
import { readDay, readOfflineDay, saveDay } from '~/utils/offline-day';

/** The technician's day: today's visits in order with call, route and finalize at thumb reach. */
definePageMeta({ layout: 'area', permission: 'appointments.complete', offlineCopy: true, title: 'Hoje' });

const api = useApi();
const auth = useAuthStore();

const today = storeDay();
const visits = ref<Appointment[]>([]);
const loading = ref(true);
const failed = ref(false);
/** On a day without visits, the next one still to be done, so "Dia livre" never hides a visit in two days. */
const upcoming = ref<Appointment | null>(null);
/** When the visits come from the copy saved on this phone, the time of that copy. */
const savedAt = ref<string | null>(null);
/**
 * Opened without signal and without a session (the auth middleware allows it only with a saved copy): the
 * saved day is shown read only, nothing that needs the API is offered.
 */
const readOnly = computed(() => auth.user === null);

function showSaved(saved: SavedDay): void {
  visits.value = saved.visits;
  savedAt.value = saved.savedAt;
}

/** Back online, a full reload restores the session and the live day. */
function reconnect(): void {
  reloadNuxtApp({ force: true });
}

function showSavedOrFail(saved: SavedDay | null): void {
  if (saved) showSaved(saved);
  else failed.value = true;
}

/** Opened read only: the copy saved for offline use is all there is. */
function showOfflineCopy(): void {
  showSavedOrFail(readOfflineDay(today));
  loading.value = false;
}

function showLive(result: Appointment[]): void {
  visits.value = result.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  savedAt.value = null;
  saveDay({ userId: auth.user!.id, day: today, savedAt: new Date().toISOString(), visits: visits.value });
}

/** Without the next visit the empty day still shows; it is only a hint. */
async function loadUpcoming(): Promise<void> {
  const query = upcomingRange(today);
  const result = await unwrap(api.GET('/api/v1/appointments', { params: { query } })).catch(() => []);
  upcoming.value = nextVisit(result);
}

/** Today's visits from the API; without signal, the copy saved on this phone. */
async function loadLive(): Promise<void> {
  loading.value = true;
  failed.value = false;
  upcoming.value = null;
  try {
    showLive(await unwrap(api.GET('/api/v1/appointments', { params: { query: dayRange(today) } })));
    if (visits.value.length === 0) await loadUpcoming();
  } catch {
    showSavedOrFail(readDay(auth.user!.id, today));
  } finally {
    loading.value = false;
  }
}

async function load(): Promise<void> {
  if (readOnly.value) return showOfflineCopy();
  await loadLive();
}

const pendingCount = computed(
  () => visits.value.filter((visit) => visit.request.status === 'SCHEDULED').length,
);

onMounted(load);
</script>

<template>
  <div class="mx-auto flex max-w-3xl flex-col gap-5">
    <div>
      <h2 class="text-2xl font-extrabold text-text first-letter:uppercase">{{ formatLongDay(today) }}</h2>
      <p v-if="!loading && !failed" class="text-text-muted" data-testid="today-summary">
        {{
          visits.length === 0
            ? 'Nenhuma visita hoje.'
            : `${visits.length} ${visits.length === 1 ? 'visita' : 'visitas'}, ${pendingCount} para finalizar.`
        }}
      </p>
    </div>

    <BaseAlert v-if="savedAt" tone="warning" title="Sem conexão com a loja" data-testid="offline-banner">
      Mostrando as visitas salvas neste aparelho em {{ formatDateTime(savedAt) }}.
      <template v-if="readOnly">
        Modo somente leitura: para finalizar serviços, conecte à internet.
        <button type="button" class="font-semibold underline" @click="reconnect">Conectar de novo</button>
      </template>
      <button v-else type="button" class="font-semibold underline" @click="load">Tentar de novo</button>
    </BaseAlert>
    <p class="sr-only" role="status">{{ loading ? 'Carregando as visitas de hoje…' : '' }}</p>
    <ErrorState
      v-if="failed"
      :kind="readOnly ? 'offline' : 'server'"
      :heading-level="2"
      @retry="readOnly ? reconnect() : load()"
    />
    <div v-else-if="loading" class="flex flex-col gap-4">
      <BaseSkeleton v-for="n in 2" :key="n" class="h-48 w-full rounded-xl" />
    </div>
    <BaseEmptyState
      v-else-if="visits.length === 0"
      :icon="CalendarCheck"
      :title="upcoming ? 'Hoje está livre' : 'Dia livre'"
      :text="
        upcoming
          ? 'Esta é a próxima visita marcada para você.'
          : 'Quando a loja marcar uma visita para você, ela aparece aqui e na agenda.'
      "
    >
      <template v-if="upcoming" #next><AgendaNextVisit :appointment="upcoming" /></template>
      <template v-if="!readOnly" #action>
        <BaseButton to="/agenda" variant="secondary">Ver agenda</BaseButton>
      </template>
    </BaseEmptyState>
    <ol v-else class="flex flex-col gap-4" aria-label="Visitas de hoje">
      <li
        v-for="visit in visits"
        :key="visit.id"
        class="flex flex-col gap-4 rounded-xl border border-border bg-surface p-4"
        data-testid="today-visit"
      >
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <p class="text-xl font-extrabold text-text">
              {{ formatTimeRange(visit.startsAt, visit.endsAt) }}
            </p>
            <h3 class="font-bold text-text">
              <span v-if="readOnly">{{ visit.request.serviceType }}: {{ visit.request.customer.name }}</span>
              <NuxtLink v-else :to="`/agenda/${visit.id}`" class="underline-offset-4 hover:underline">
                {{ visit.request.serviceType }}: {{ visit.request.customer.name }}
              </NuxtLink>
            </h3>
            <p class="text-sm text-text-muted">
              {{ visit.request.address.street }}, {{ visit.request.address.number }} ·
              {{ visit.request.address.district }}
            </p>
          </div>
          <BaseStatusBadge kind="serviceRequest" :status="visit.request.status" />
        </div>
        <p
          v-if="visit.report?.status === 'REWORK'"
          class="rounded-md bg-warning-soft p-3 text-sm text-on-warning-soft"
        >
          <strong>{{ REPORT_STATUS_LABELS.REWORK }}:</strong> {{ visit.report.reworkComment }}
        </p>
        <div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <BaseButton
            v-if="visit.request.customer.phone"
            :to="`tel:${visit.request.customer.phone}`"
            variant="secondary"
            size="lg"
          >
            <Phone class="size-5" aria-hidden="true" />
            Ligar
          </BaseButton>
          <BaseButton :to="mapsUrl(visit.request.address)" variant="secondary" size="lg">
            <Navigation class="size-5" aria-hidden="true" />
            Rota
          </BaseButton>
          <BaseButton
            v-if="visit.request.status === 'SCHEDULED' && !readOnly"
            :to="`/agenda/${visit.id}#finalizar`"
            size="lg"
            class="col-span-2 sm:col-span-1"
          >
            <CheckCheck class="size-5" aria-hidden="true" />
            Finalizar serviço
          </BaseButton>
        </div>
      </li>
    </ol>
  </div>
</template>
