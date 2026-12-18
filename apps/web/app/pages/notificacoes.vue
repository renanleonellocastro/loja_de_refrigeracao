<script setup lang="ts">
import type { ApiSchemas } from '@rc/contracts';
import { BellOff, CheckCheck, ChevronRight } from 'lucide-vue-next';
import { storeTime } from '~/utils/agenda';
import { groupByDay } from '~/utils/notifications';

/**
 * UC Consultar Notificações (RF-40): newest first, grouped by day; opening one marks it read and follows
 * its link.
 */
definePageMeta({ layout: 'area', permission: 'notifications.read', title: 'Notificações' });
useHead({ title: 'Notificações | Refrigeração Castro' });

type Notification = ApiSchemas['Notification'];
const PAGE_SIZE = 20;

const api = useApi();
const toast = useToast();
const { count, refresh: refreshCount } = useUnreadCount();

const items = ref<Notification[]>([]);
const loaded = ref(false);
const pages = ref(0);
const page = ref(1);
const failed = ref(false);
const markingAll = ref(false);

async function load(): Promise<void> {
  failed.value = false;
  try {
    const result = await unwrap(
      api.GET('/api/v1/me/notifications', { params: { query: { page: page.value, pageSize: PAGE_SIZE } } }),
    );
    items.value = result.data;
    loaded.value = true;
    pages.value = Math.ceil(result.meta.total / PAGE_SIZE);
    count.value = result.meta.unread;
  } catch {
    failed.value = true;
  }
}

async function open(item: Notification): Promise<void> {
  if (!item.readAt) {
    try {
      await unwrap(api.POST('/api/v1/me/notifications/{id}/read', { params: { path: { id: item.id } } }));
      item.readAt = new Date().toISOString();
      void refreshCount();
    } catch {
      // Marking as read is a convenience; the link still opens.
    }
  }
  if (item.link) await navigateTo(item.link);
}

async function markAll(): Promise<void> {
  markingAll.value = true;
  try {
    await unwrap(api.POST('/api/v1/me/notifications/read-all'));
    const now = new Date().toISOString();
    for (const item of items.value) item.readAt ??= now;
    count.value = 0;
    toast.success({ title: 'Pronto! Tudo marcado como lido.' });
  } catch (error) {
    toast.error({ title: toApiError(error).message });
  } finally {
    markingAll.value = false;
  }
}

const days = computed(() => groupByDay(items.value));

watch(page, load);
onMounted(load);
</script>

<template>
  <div class="mx-auto flex max-w-3xl flex-col gap-(--rc-section-gap)">
    <div class="flex min-h-10 flex-wrap items-center justify-between gap-3">
      <p class="text-text-muted" aria-live="polite">
        {{
          count === 0 ? 'Nenhuma notificação nova.' : `${count} ${count === 1 ? 'não lida' : 'não lidas'}.`
        }}
      </p>
      <BaseButton v-if="count > 0" variant="secondary" size="sm" :loading="markingAll" @click="markAll">
        <CheckCheck class="size-4" aria-hidden="true" />
        Marcar todas como lidas
      </BaseButton>
    </div>

    <ErrorState v-if="failed" kind="server" :heading-level="2" @retry="load" />

    <div v-else-if="!loaded" role="status">
      <span class="sr-only">Carregando notificações…</span>
      <BaseSkeleton preset="list" />
    </div>

    <BaseEmptyState
      v-else-if="items.length === 0"
      title="Nenhuma notificação por aqui"
      text="Quando houver novidade nos seus pedidos, orçamentos ou visitas, ela aparece aqui."
      :icon="BellOff"
    />

    <template v-else>
      <BaseListGroup v-for="day in days" :key="day.day" :label="day.label">
        <li v-for="item in day.items" :key="item.id">
          <button
            type="button"
            class="flex min-h-(--rc-row-min) w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-sunken active:bg-surface-sunken"
            @click="open(item)"
          >
            <span
              class="mt-2 size-2 shrink-0 rounded-full"
              :class="item.readAt ? 'bg-transparent' : 'bg-badge'"
              aria-hidden="true"
            />
            <span class="flex min-w-0 flex-1 flex-col gap-0.5">
              <span class="flex items-baseline justify-between gap-3">
                <span class="text-text" :class="item.readAt ? 'font-medium' : 'font-semibold'">{{
                  item.title
                }}</span>
                <time :datetime="item.createdAt" class="shrink-0 text-xs text-text-muted tabular-nums">
                  {{ storeTime(item.createdAt) }}
                </time>
              </span>
              <span class="line-clamp-2 text-sm text-text-muted">{{ item.body }}</span>
              <span v-if="!item.readAt" class="sr-only">Não lida.</span>
            </span>
            <ChevronRight
              v-if="item.link"
              class="mt-0.5 size-4.5 shrink-0 self-center text-text-muted"
              aria-hidden="true"
            />
          </button>
        </li>
      </BaseListGroup>
      <BasePagination v-if="pages > 1" v-model:page="page" :total="pages" label="Páginas de notificações" />
    </template>
  </div>
</template>
