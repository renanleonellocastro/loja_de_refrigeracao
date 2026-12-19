<script setup lang="ts">
import { CalendarDays, CalendarPlus } from 'lucide-vue-next';
import { formatDateTime, formatShortDate } from '~/utils/masks';
import { REQUESTS_PAGE_SIZE } from '~/utils/service-requests';

/** UC Consultar Meus Agendamentos: the visit requests of the signed in customer, newest first. */
definePageMeta({ layout: 'area', permission: 'serviceRequests.cancel', title: 'Meus agendamentos' });
useHead({ title: 'Meus agendamentos | Refrigeração Castro' });

const api = useApi();

const { page, rows, pages, loading, failed, load } = usePagedList(
  (current) =>
    unwrap(
      api.GET('/api/v1/service-requests', {
        params: { query: { page: current, pageSize: REQUESTS_PAGE_SIZE } },
      }),
    ),
  REQUESTS_PAGE_SIZE,
);

/** The visit when it is scheduled, otherwise the appliance and the day it was asked for. */
function requestMeta(request: ServiceRequestListItem): string {
  const when = request.scheduledFor
    ? `Visita em ${formatDateTime(request.scheduledFor)}${request.employee ? ` com ${request.employee.name}` : ''}`
    : `${request.productKind} · ${formatShortDate(request.createdAt)}`;
  return `Solicitação ${request.id} · ${when}`;
}

onMounted(load);
</script>

<template>
  <div class="mx-auto flex max-w-3xl flex-col gap-(--rc-section-gap)">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <AccountSectionNav />
      <BaseButton to="/agendar" size="sm" class="ml-auto">
        <CalendarPlus class="size-4.5" aria-hidden="true" />
        Agendar visita
      </BaseButton>
    </div>

    <ErrorState v-if="failed" kind="server" :heading-level="2" @retry="load" />

    <div v-else-if="loading" role="status">
      <span class="sr-only">Carregando agendamentos…</span>
      <BaseSkeleton preset="list" />
    </div>

    <BaseEmptyState
      v-else-if="rows.length === 0"
      title="Nenhum agendamento"
      text="Quando você pedir uma visita, ela aparece aqui."
      :icon="CalendarDays"
    >
      <template #action><BaseButton to="/servicos">Ver serviços</BaseButton></template>
    </BaseEmptyState>

    <template v-else>
      <BaseListGroup>
        <BaseListRow
          v-for="request in rows"
          :key="request.id"
          :title="request.serviceType"
          :meta="requestMeta(request)"
          wrap
          :to="`/minha-conta/agendamentos/${request.id}`"
        >
          <template #trailing>
            <BaseStatusBadge kind="serviceRequest" :status="request.status" size="sm" />
          </template>
        </BaseListRow>
      </BaseListGroup>
      <BasePagination v-model:page="page" :total="pages" label="Páginas de agendamentos" />
    </template>
  </div>
</template>
