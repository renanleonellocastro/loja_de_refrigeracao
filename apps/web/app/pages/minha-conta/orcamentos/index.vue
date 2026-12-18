<script setup lang="ts">
import { ReceiptText } from 'lucide-vue-next';
import { formatMoney, formatShortDate } from '~/utils/masks';
import { formatValidUntil, QUOTES_PAGE_SIZE } from '~/utils/quotes';

/** Meus orçamentos: the quotes of the signed in customer, newest first. */
definePageMeta({ layout: 'area', permission: 'quotes.decide', title: 'Meus orçamentos' });
useHead({ title: 'Meus orçamentos | Refrigeração Castro' });

const api = useApi();

const { page, rows, pages, loading, failed, load } = usePagedList(
  (current) =>
    unwrap(api.GET('/api/v1/quotes', { params: { query: { page: current, pageSize: QUOTES_PAGE_SIZE } } })),
  QUOTES_PAGE_SIZE,
);

/** Until when an answered quote can be accepted, otherwise the day it was asked for. */
function quoteMeta(quote: QuoteListItem): string {
  const when =
    quote.status === 'ANSWERED'
      ? `válido até ${formatValidUntil(quote.validUntil!)}`
      : formatShortDate(quote.createdAt);
  return `Orçamento ${quote.id} · ${when}`;
}

onMounted(load);
</script>

<template>
  <div class="mx-auto flex max-w-3xl flex-col gap-(--rc-section-gap)">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <AccountSectionNav />
      <BaseButton to="/orcamento" size="sm" class="ml-auto">
        <ReceiptText class="size-4.5" aria-hidden="true" />
        Pedir orçamento
      </BaseButton>
    </div>

    <ErrorState v-if="failed" kind="server" :heading-level="2" @retry="load" />

    <div v-else-if="loading" role="status">
      <span class="sr-only">Carregando orçamentos…</span>
      <BaseSkeleton preset="list" />
    </div>

    <BaseEmptyState
      v-else-if="rows.length === 0"
      title="Nenhum orçamento"
      text="Quando você pedir um orçamento, ele aparece aqui com o valor e a validade."
      :icon="ReceiptText"
    >
      <template #action><BaseButton to="/servicos">Ver serviços</BaseButton></template>
    </BaseEmptyState>

    <template v-else>
      <BaseListGroup>
        <BaseListRow
          v-for="quote in rows"
          :key="quote.id"
          :title="quote.serviceType"
          :meta="quoteMeta(quote)"
          :to="`/minha-conta/orcamentos/${quote.id}`"
        >
          <template #trailing>
            <span class="flex flex-col items-end gap-1">
              <span v-if="quote.amountCents !== null" class="rc-money font-semibold text-text">{{
                formatMoney(quote.amountCents)
              }}</span>
              <BaseStatusBadge kind="quote" :status="quote.status" size="sm" />
            </span>
          </template>
        </BaseListRow>
      </BaseListGroup>
      <BasePagination v-model:page="page" :total="pages" label="Páginas de orçamentos" />
    </template>
  </div>
</template>
