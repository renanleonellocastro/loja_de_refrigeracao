<script setup lang="ts">
import { Package } from 'lucide-vue-next';
import { formatMoney, formatShortDate } from '~/utils/masks';
import { countLabel } from '~/utils/catalog';

/** UC Consultar Pedidos (RF-23): the orders of the signed in customer, newest first. */
definePageMeta({ layout: 'area', permission: 'orders.read', title: 'Meus pedidos' });
useHead({ title: 'Meus pedidos | Refrigeração Castro' });

const PAGE_SIZE = 10;

const api = useApi();
const items = ref<OrderListItem[]>([]);
const loaded = ref(false);
const failed = ref(false);
const page = ref(1);
const pages = ref(0);

async function load(): Promise<void> {
  failed.value = false;
  try {
    const result = await unwrap(
      api.GET('/api/v1/orders', { params: { query: { page: page.value, pageSize: PAGE_SIZE } } }),
    );
    items.value = result.data;
    pages.value = Math.ceil(result.meta.total / PAGE_SIZE);
    loaded.value = true;
  } catch {
    failed.value = true;
  }
}

watch(page, load);
onMounted(load);
</script>

<template>
  <div class="mx-auto flex max-w-3xl flex-col gap-(--rc-section-gap)">
    <AccountSectionNav />

    <ErrorState v-if="failed" kind="server" :heading-level="2" @retry="load" />

    <div v-else-if="!loaded" role="status">
      <span class="sr-only">Carregando pedidos…</span>
      <BaseSkeleton preset="list" />
    </div>

    <BaseEmptyState
      v-else-if="items.length === 0"
      title="Nenhum pedido por aqui ainda"
      text="Que tal dar uma olhada nos produtos? Você reserva pelo site e paga na retirada."
      :icon="Package"
    >
      <template #action><BaseButton to="/produtos">Ver produtos</BaseButton></template>
    </BaseEmptyState>

    <template v-else>
      <BaseListGroup>
        <BaseListRow
          v-for="order in items"
          :key="order.id"
          :title="`Pedido ${order.number}`"
          :meta="`${formatShortDate(order.createdAt)} · ${countLabel(order.itemCount, 'item', 'itens')}`"
          :to="`/minha-conta/pedidos/${order.id}`"
        >
          <template #trailing>
            <span class="flex flex-col items-end gap-1">
              <span class="rc-money font-semibold text-text">{{ formatMoney(order.totalCents) }}</span>
              <BaseStatusBadge kind="order" :status="order.status" size="sm" />
            </span>
          </template>
        </BaseListRow>
      </BaseListGroup>
      <BasePagination v-model:page="page" :total="pages" label="Páginas de pedidos" />
    </template>
  </div>
</template>
