<script setup lang="ts">
import type { ApiSchemas } from '@rc/contracts';
import { ChevronDown, History } from 'lucide-vue-next';
import { formatDateTime } from '~/utils/masks';
import { auditChanges, auditReference } from '~/utils/audit-details';
import { auditActionLabel, auditResourceLabel, prettyJson } from '~/utils/staff';

/**
 * UC Consultar Auditoria (RF-12, RNF-07): who changed what and when. Each entry opens to the fields that
 * changed, in plain words, and keeps the raw record before and after under "Ver detalhes técnicos".
 */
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

/** "Alteração em Pedidos RC-000001": the action, the kind of record and which one. */
function titleOf(log: AuditLog): string {
  const title = `${auditActionLabel(log.action)} em ${auditResourceLabel(log.resourceType)}`;
  const reference = auditReference(log);
  return reference ? `${title} ${reference}` : title;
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

    <BaseListGroup v-else list-label="Registros da auditoria">
      <BaseListRow v-for="log in logs" :key="log.id" :title="titleOf(log)" wrap>
        <template #meta>
          {{ authorOf(log) }} ·
          <time :datetime="log.createdAt">{{ formatDateTime(log.createdAt) }}</time>
        </template>
        <template #trailing>
          <span class="inline-flex items-center gap-1 text-sm font-semibold text-link">
            <span class="sr-only sm:not-sr-only">Ver antes e depois</span>
            <ChevronDown class="size-4.5 transition-transform group-open:rotate-180" aria-hidden="true" />
          </span>
        </template>
        <template #expanded>
          <div class="flex flex-col gap-3 border-t border-border bg-surface-sunken/40 p-4">
            <AuditChanges :changes="auditChanges(log)" />
            <details>
              <summary class="w-fit cursor-pointer text-sm font-semibold text-link">
                Ver detalhes técnicos
              </summary>
              <div class="mt-3 grid gap-3 md:grid-cols-2">
                <div>
                  <p class="mb-1 text-sm font-semibold text-text-muted">Antes</p>
                  <pre
                    tabindex="0"
                    role="region"
                    aria-label="Registro técnico antes"
                    class="max-h-80 overflow-auto rounded-md bg-surface-sunken p-3 text-xs leading-relaxed text-text"
                    >{{ prettyJson(log.before) }}</pre>
                </div>
                <div>
                  <p class="mb-1 text-sm font-semibold text-text-muted">Depois</p>
                  <pre
                    tabindex="0"
                    role="region"
                    aria-label="Registro técnico depois"
                    class="max-h-80 overflow-auto rounded-md bg-surface-sunken p-3 text-xs leading-relaxed text-text"
                    >{{ prettyJson(log.after) }}</pre>
                </div>
                <p class="text-xs text-text-muted md:col-span-2">
                  Ação {{ log.action }} · IP {{ log.ip ?? 'não registrado' }}
                </p>
              </div>
            </details>
          </div>
        </template>
      </BaseListRow>
    </BaseListGroup>

    <BasePagination v-if="!failed" v-model:page="page" :total="pages" label="Páginas da auditoria" />
  </div>
</template>
