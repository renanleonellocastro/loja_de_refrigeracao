<script setup lang="ts">
import type { ApiSchemas } from '@rc/contracts';
import type { Component } from 'vue';
import {
  BadgeCheck,
  CalendarDays,
  Inbox,
  MessageCircle,
  Package,
  PackageCheck,
  ReceiptText,
  TriangleAlert,
} from 'lucide-vue-next';
import type { StatTone } from '~/components/base/StatTile.vue';
import { formatLongDay, formatTimeRange, storeDay } from '~/utils/agenda';
import { formatMoney } from '~/utils/masks';

/** UC Painel da Equipe (RF-38): the store at a glance for the management; technicians go to their day. */
definePageMeta({ layout: 'area', permission: 'dashboard.read', title: 'Painel' });

type Management = NonNullable<ApiSchemas['Dashboard']['management']>;

/** The indicators refresh on their own while the page stays open (issue #78). */
const REFRESH_MS = 60_000;

/** Indicators of the management, each one linking to the list it counts. */
const DASHBOARD_TILES: ReadonlyArray<{
  label: string;
  to: string;
  icon: Component;
  tone: StatTone;
  count: (management: Management) => number;
}> = [
  {
    label: 'Pedidos em análise',
    to: '/pedidos?estado=PENDING_REVIEW',
    icon: Package,
    tone: 'warning',
    count: (management) => management.ordersByStatus.PENDING_REVIEW,
  },
  {
    label: 'Prontos para retirada',
    to: '/pedidos?estado=READY_FOR_PICKUP',
    icon: PackageCheck,
    tone: 'success',
    count: (management) => management.ordersByStatus.READY_FOR_PICKUP,
  },
  {
    label: 'Solicitações novas',
    to: '/solicitacoes?estado=REQUESTED',
    icon: Inbox,
    tone: 'info',
    count: (management) => management.openServiceRequests.REQUESTED,
  },
  {
    label: 'Aguardando o cliente',
    to: '/solicitacoes?estado=AWAITING_CUSTOMER',
    icon: MessageCircle,
    tone: 'progress',
    count: (management) => management.openServiceRequests.AWAITING_CUSTOMER,
  },
  {
    label: 'Orçamentos a responder',
    to: '/orcamentos?estado=REQUESTED',
    icon: ReceiptText,
    tone: 'info',
    count: (management) => management.quotesAwaitingAnswer,
  },
  {
    label: 'Finalizações a aprovar',
    to: '/aprovacoes',
    icon: BadgeCheck,
    tone: 'warning',
    count: (management) => management.reportsAwaitingApproval,
  },
];

const api = useApi();
const auth = useAuthStore();

const management = ref<Management | null>(null);
const loading = ref(true);
const failed = ref(false);
let timer: ReturnType<typeof setInterval> | undefined;

async function load(): Promise<void> {
  failed.value = false;
  try {
    management.value = (await unwrap(api.GET('/api/v1/dashboard'))).management;
  } catch {
    // A failed refresh keeps the last numbers on screen.
    failed.value = management.value === null;
  } finally {
    loading.value = false;
  }
}

/** What needs attention comes first; the zeros keep their order at the end, muted. */
const tiles = computed(() => {
  const all = DASHBOARD_TILES.map(({ count, ...tile }) => ({ ...tile, value: count(management.value!) }));
  return [...all.filter((tile) => tile.value > 0), ...all.filter((tile) => tile.value === 0)];
});

const visitsToday = computed(() =>
  management.value!.agendaToday.reduce((sum, group) => sum + group.appointments.length, 0),
);

onMounted(() => {
  if (auth.actor === 'EMPLOYEE') {
    void navigateTo('/hoje', { replace: true });
    return;
  }
  void load();
  timer = setInterval(() => void load(), REFRESH_MS);
});

onBeforeUnmount(() => clearInterval(timer));
</script>

<template>
  <div class="flex flex-col gap-(--rc-section-gap)">
    <p class="text-text-muted first-letter:uppercase">{{ formatLongDay(storeDay()) }}</p>

    <p class="sr-only" role="status">{{ loading ? 'Carregando o painel…' : '' }}</p>
    <ErrorState v-if="failed" kind="server" :heading-level="2" @retry="load" />
    <BaseSkeleton v-else-if="loading" preset="stats" />

    <template v-else-if="management">
      <section aria-labelledby="indicadores-titulo" class="flex flex-col gap-3">
        <h2 id="indicadores-titulo" class="font-sans text-h2 font-semibold text-text">A fazer agora</h2>
        <ul class="grid grid-cols-2 gap-3 lg:grid-cols-3">
          <li v-for="tile in tiles" :key="tile.label" class="flex">
            <BaseStatTile
              class="w-full"
              :label="tile.label"
              :value="tile.value"
              :tone="tile.tone"
              :icon="tile.icon"
              :to="tile.to"
              data-testid="kpi"
            />
          </li>
        </ul>
        <p class="text-sm text-text-muted" data-testid="revenue">
          Serviços aprovados no mês:
          <strong class="rc-money font-semibold text-text">{{
            formatMoney(management.serviceRevenueMonthCents)
          }}</strong>
        </p>
      </section>

      <div class="grid gap-(--rc-section-gap) lg:grid-cols-[3fr_2fr]">
        <BaseCard
          title="Agenda de hoje"
          :description="`${visitsToday} ${visitsToday === 1 ? 'visita' : 'visitas'}`"
        >
          <template #actions>
            <BaseButton to="/agenda" variant="ghost" size="sm">
              <CalendarDays class="size-4" aria-hidden="true" />
              Ver agenda
            </BaseButton>
          </template>
          <div v-if="management.agendaToday.length === 0" class="flex flex-col gap-3">
            <p class="text-text-muted">Nenhuma visita marcada para hoje.</p>
            <AgendaNextVisit
              v-if="management.nextVisit"
              :appointment="management.nextVisit"
              show-technician
            />
          </div>
          <div v-else class="flex flex-col gap-5">
            <section
              v-for="group in management.agendaToday"
              :key="group.employee.id"
              :aria-label="group.employee.name"
              data-testid="agenda-group"
            >
              <h3 class="font-sans text-sm font-semibold text-text-muted">{{ group.employee.name }}</h3>
              <ul class="mt-2 flex flex-col divide-y divide-border">
                <li v-for="visit in group.appointments" :key="visit.id">
                  <NuxtLink
                    :to="`/agenda/${visit.id}`"
                    class="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2 hover:underline"
                  >
                    <span class="font-semibold whitespace-nowrap text-text tabular-nums">
                      {{ formatTimeRange(visit.startsAt, visit.endsAt) }}
                    </span>
                    <span class="min-w-0 flex-1 text-text-muted">
                      {{ visit.request.serviceType }}: {{ visit.request.customer.name }}
                    </span>
                    <BaseStatusBadge kind="serviceRequest" :status="visit.request.status" />
                  </NuxtLink>
                </li>
              </ul>
            </section>
          </div>
        </BaseCard>

        <BaseCard title="Estoque baixo" :description="`${management.lowStock.total} abaixo do mínimo`">
          <p v-if="management.lowStock.total === 0" class="text-text-muted">
            Tudo certo: nenhum produto abaixo do mínimo.
          </p>
          <ul v-else class="flex flex-col divide-y divide-border" data-testid="low-stock">
            <li v-for="product in management.lowStock.items" :key="product.id">
              <NuxtLink
                :to="`/produtos/gerenciar/${product.id}`"
                class="flex min-h-11 items-center justify-between gap-3 py-2 hover:underline"
              >
                <span class="min-w-0 text-text">{{ product.name }}</span>
                <span
                  class="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-on-warning-soft tabular-nums"
                >
                  <TriangleAlert class="size-4" aria-hidden="true" />
                  {{ product.stockAvailable }} de {{ product.stockMin }}
                </span>
              </NuxtLink>
            </li>
          </ul>
          <p
            v-if="management.lowStock.total > management.lowStock.items.length"
            class="mt-3 text-sm text-text-muted"
          >
            E mais {{ management.lowStock.total - management.lowStock.items.length }} produtos.
            <NuxtLink to="/produtos/gerenciar" class="font-semibold text-link">Ver produtos</NuxtLink>
          </p>
        </BaseCard>
      </div>
    </template>
  </div>
</template>
