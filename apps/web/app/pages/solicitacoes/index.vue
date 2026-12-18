<script setup lang="ts">
import { CalendarPlus, Inbox } from 'lucide-vue-next';
import { formatDateTime } from '~/utils/masks';
import { OPEN_REQUEST_STATUSES, openRequestCount, REQUESTS_PAGE_SIZE } from '~/utils/service-requests';

/**
 * UC Fila de Solicitações (RF-26, RF-32): opens on the open requests, then one tab per status with its
 * count, plus every request, searched by customer or number. Counts come from GET /service-requests/facets.
 */
definePageMeta({ layout: 'area', permission: 'serviceRequests.manage', title: 'Solicitações' });
useHead({ title: 'Solicitações | Refrigeração Castro' });

const api = useApi();
const route = useRoute();
const router = useRouter();

const ALL = 'TODOS';
const OPEN = 'ABERTAS';
const fromQuery = route.query.estado;
const status = ref<string>(
  fromQuery === ALL || SERVICE_REQUEST_STATUSES.some((value) => value === fromQuery)
    ? (fromQuery as string)
    : OPEN,
);
const query = ref('');
const searched = ref('');
const facets = ref<ServiceRequestFacets | null>(null);

const tabs = computed<TabItem[]>(() => [
  { value: OPEN, label: 'Abertas', count: openRequestCount(facets.value) },
  ...SERVICE_REQUEST_STATUSES.map((value) => ({
    value,
    label: STATUS_META.serviceRequest[value].label,
    count: facets.value?.statuses.find((item) => item.status === value)?.count,
  })),
  { value: ALL, label: 'Todas', count: facets.value?.total },
]);

const columns: TableColumn[] = [
  { key: 'id', label: 'Número' },
  { key: 'customer', label: 'Cliente' },
  { key: 'serviceType', label: 'Serviço' },
  { key: 'status', label: 'Estado', phone: 'trailing' },
  { key: 'createdAt', label: 'Pedida em', priority: 'low', phone: 'hidden' },
];

/** The status filter of the API: a list for "Abertas", none for "Todas". */
function statusFilter(): string | undefined {
  if (status.value === OPEN) return OPEN_REQUEST_STATUSES.join(',');
  return status.value === ALL ? undefined : status.value;
}

function requestsQuery(current: number, search: string) {
  return {
    status: statusFilter() as ServiceRequest['status'] | undefined,
    q: search || undefined,
    page: current,
    pageSize: REQUESTS_PAGE_SIZE,
  };
}

/** The counts are a bonus: when they fail the tabs simply show no numbers. */
async function refreshCounts(search: string) {
  const params = { query: { q: search || undefined } };
  const { data } = await api.GET('/api/v1/service-requests/facets', { params });
  facets.value = data ?? null;
}

/** One page of the queue; the search shown above the results is the one this answer is for. */
async function fetchRequests(current: number) {
  const search = query.value.trim();
  const params = { query: requestsQuery(current, search) };
  void refreshCounts(search);
  const result = await unwrap(api.GET('/api/v1/service-requests', { params }));
  searched.value = search;
  return result;
}

const { page, rows, pages, loading, failed, load, restart } = usePagedList(fetchRequests, REQUESTS_PAGE_SIZE);

let timer: ReturnType<typeof setTimeout> | undefined;
watch(query, () => {
  clearTimeout(timer);
  timer = setTimeout(restart, SEARCH_DEBOUNCE_MS);
});
watch(status, (value) => {
  void router.replace({ query: { ...route.query, estado: value } });
  restart();
});
onBeforeUnmount(() => clearTimeout(timer));
onMounted(load);

const emptyTitle = computed(() => {
  if (status.value === OPEN) return 'Nenhuma solicitação aberta';
  if (status.value === ALL) return 'Nenhuma solicitação';
  const label = STATUS_META.serviceRequest[status.value as ServiceRequest['status']].label;
  return `Nenhuma solicitação: ${label.toLowerCase()}`;
});
</script>

<template>
  <div class="mx-auto flex max-w-6xl flex-col gap-5">
    <BaseFilterBar
      v-model:search="query"
      search-label="Buscar solicitações"
      placeholder="Número ou nome do cliente"
    >
      <template #action>
        <BaseButton to="/agendar" aria-label="Nova solicitação">
          <CalendarPlus class="size-5" aria-hidden="true" />
          <span class="hidden sm:inline">Nova solicitação</span>
        </BaseButton>
      </template>
    </BaseFilterBar>

    <BaseTabs v-model="status" :tabs="tabs" label="Solicitações por estado">
      <template v-for="tab in tabs" :key="tab.value" #[tab.value]>
        <p class="sr-only" role="status">{{ loading ? 'Carregando solicitações…' : '' }}</p>
        <ErrorState v-if="failed" kind="server" :heading-level="2" @retry="load" />
        <BaseResponsiveTable
          v-else
          :columns="columns"
          :rows="rows"
          row-key="id"
          :caption="`Solicitações de visita: ${tab.label}`"
          :loading="loading"
          linked
        >
          <template #cell-id="{ row }">
            <NuxtLink
              :to="`/solicitacoes/${row.id}`"
              class="font-semibold text-link tabular-nums underline-offset-4 hover:underline"
              >Solicitação {{ row.id }}</NuxtLink
            >
          </template>
          <template #cell-customer="{ row }">{{ row.customer.name }}</template>
          <template #cell-serviceType="{ row }">
            {{ row.serviceType }}
            <span class="hidden text-sm text-text-muted md:block">{{ row.productKind }}</span>
          </template>
          <template #cell-status="{ row }">
            <BaseStatusBadge kind="serviceRequest" :status="row.status" size="sm" />
          </template>
          <template #cell-createdAt="{ row }">{{ formatDateTime(row.createdAt) }}</template>
          <template #empty>
            <BaseEmptyState
              v-if="searched"
              :title="`Nada encontrado para “${searched}”`"
              text="Busque pelo número da solicitação ou pelo nome do cliente."
              :icon="Inbox"
            />
            <BaseEmptyState
              v-else
              :title="emptyTitle"
              text="Quando um cliente pedir uma visita, ela aparece aqui."
              :icon="Inbox"
            />
          </template>
        </BaseResponsiveTable>
        <div class="mt-5">
          <BasePagination v-if="!failed" v-model:page="page" :total="pages" label="Páginas de solicitações" />
        </div>
      </template>
    </BaseTabs>
  </div>
</template>
