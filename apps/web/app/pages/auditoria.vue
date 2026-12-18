<script setup lang="ts">
import type { ApiSchemas } from '@rc/contracts';
import { ChevronDown, History } from 'lucide-vue-next';
import { formatDateTime } from '~/utils/masks';
import { auditActionLabel, auditResourceLabel, prettyJson } from '~/utils/staff';

/** UC Consultar Auditoria (RF-12, RNF-07): who changed what and when, with the record before and after. */
definePageMeta({ layout: 'area', permission: 'audit.read', title: 'Auditoria' });
useHead({ title: 'Auditoria | Refrigeração Castro' });

type AuditLog = ApiSchemas['AuditLog'];
const PAGE_SIZE = 20;

const api = useApi();
const filters = reactive({ from: '', to: '', resourceType: '', actorId: '' });
const team = ref<Map<number, string>>(new Map());

const filtered = computed(() => Object.values(filters).some(Boolean));
const activeFilters = computed(() => Object.values(filters).filter(Boolean).length);
const resourceOptions = computed<SelectOption[]>(() => [
  { value: '', label: 'Todos os tipos' },
  ...Object.entries(AUDIT_RESOURCES).map(([value, label]) => ({ value, label })),
]);
const authorOptions = computed<SelectOption[]>(() => [
  { value: '', label: 'Todas as pessoas' },
  ...[...team.value].map(([id, name]) => ({ value: String(id), label: name })),
]);

/** Names of the team, who are the authors of the audited actions. */
async function loadTeam(): Promise<void> {
  const names = new Map<number, string>();
  for (const role of ['MANAGER', 'EMPLOYEE'] as const) {
    try {
      const result = await unwrap(api.GET('/api/v1/users', { params: { query: { role, pageSize: 100 } } }));
      for (const user of result.data) names.set(user.id, user.name);
    } catch {
      // Without names the list still works; authors show by number.
    }
  }
  team.value = names;
}

/** Query of one page of the log with the filters on screen. */
function logsQuery(current: number) {
  return {
    page: current,
    pageSize: PAGE_SIZE,
    from: dayBoundary(filters.from, false),
    to: dayBoundary(filters.to, true),
    resourceType: filters.resourceType || undefined,
    actorId: filters.actorId ? Number(filters.actorId) : undefined,
  };
}

function fetchLogs(current: number) {
  return unwrap(api.GET('/api/v1/audit-logs', { params: { query: logsQuery(current) } }));
}

const { page, rows: logs, pages, loading, failed, load, restart } = usePagedList(fetchLogs, PAGE_SIZE);

watch(filters, restart);

function clearFilters(): void {
  Object.assign(filters, { from: '', to: '', resourceType: '', actorId: '' });
}

function authorOf(log: AuditLog): string {
  if (log.actorId === null) return 'Sistema';
  return team.value.get(log.actorId) ?? `Pessoa nº ${log.actorId}`;
}

onMounted(() => {
  void loadTeam();
  void load();
});
</script>

<template>
  <div class="mx-auto flex max-w-5xl flex-col gap-5">
    <BaseFilterBar
      :searchable="false"
      :active-count="activeFilters"
      sheet-title="Filtros da auditoria"
      @clear="clearFilters"
    >
      <template #filters>
        <div class="md:w-44"><BaseTextField v-model="filters.from" label="De" type="date" /></div>
        <div class="md:w-44"><BaseTextField v-model="filters.to" label="Até" type="date" /></div>
        <BaseSelect
          v-model="filters.resourceType"
          class="md:w-56"
          label="Tipo de registro"
          :options="resourceOptions"
        />
        <BaseSelect v-model="filters.actorId" class="md:w-56" label="Autor" :options="authorOptions" />
        <BaseButton v-if="filtered" variant="ghost" class="hidden md:inline-flex" @click="clearFilters">
          Limpar filtros
        </BaseButton>
      </template>
    </BaseFilterBar>

    <ErrorState v-if="failed" kind="server" :heading-level="2" @retry="load" />

    <div v-else-if="loading" role="status">
      <span class="sr-only">Carregando auditoria…</span>
      <BaseSkeleton preset="list" :rows="5" />
    </div>

    <BaseEmptyState
      v-else-if="logs.length === 0"
      :title="filtered ? 'Nenhum registro com esses filtros' : 'Nenhuma ação registrada ainda'"
      :text="
        filtered
          ? 'Amplie o período ou limpe os filtros para ver mais.'
          : 'Cada alteração feita pela equipe aparece aqui, com quem fez e quando.'
      "
      :icon="History"
    >
      <template v-if="filtered" #action>
        <BaseButton variant="secondary" @click="clearFilters">Limpar filtros</BaseButton>
      </template>
    </BaseEmptyState>

    <ul
      v-else
      role="list"
      class="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface"
      aria-label="Registros da auditoria"
    >
      <li v-for="log in logs" :key="log.id">
        <details class="group">
          <summary
            class="flex min-h-(--rc-row-min) cursor-pointer list-none items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-sunken [&::-webkit-details-marker]:hidden"
          >
            <span class="min-w-0 flex-1">
              <span class="font-semibold text-text">
                {{ auditActionLabel(log.action) }} em {{ auditResourceLabel(log.resourceType) }}
                <span v-if="log.resourceId" class="text-text-muted">nº {{ log.resourceId }}</span>
              </span>
              <span class="block text-sm text-text-muted">
                {{ authorOf(log) }} ·
                <time :datetime="log.createdAt">{{ formatDateTime(log.createdAt) }}</time>
              </span>
            </span>
            <span class="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-link">
              <span class="sr-only sm:not-sr-only">Ver antes e depois</span>
              <ChevronDown class="size-4.5 transition-transform group-open:rotate-180" aria-hidden="true" />
            </span>
          </summary>
          <div class="grid gap-3 border-t border-border bg-surface-sunken/40 p-4 md:grid-cols-2">
            <div>
              <p class="mb-1 text-sm font-semibold text-text-muted">Antes</p>
              <pre
                class="max-h-80 overflow-auto rounded-md bg-surface-sunken p-3 text-xs leading-relaxed text-text"
                >{{ prettyJson(log.before) }}</pre>
            </div>
            <div>
              <p class="mb-1 text-sm font-semibold text-text-muted">Depois</p>
              <pre
                class="max-h-80 overflow-auto rounded-md bg-surface-sunken p-3 text-xs leading-relaxed text-text"
                >{{ prettyJson(log.after) }}</pre>
            </div>
            <p class="text-xs text-text-muted md:col-span-2">IP {{ log.ip ?? 'não registrado' }}</p>
          </div>
        </details>
      </li>
    </ul>

    <BasePagination v-if="!failed" v-model:page="page" :total="pages" label="Páginas da auditoria" />
  </div>
</template>
