<script setup lang="ts">
import { Bell } from 'lucide-vue-next';

/** Bell of the top bar with the unread count, refreshed on navigation and every minute. */
const POLL_MS = 60_000;
const auth = useAuthStore();
const route = useRoute();
const { count, refresh } = useUnreadCount();

const label = computed(() => {
  if (count.value === 0) return 'Notificações';
  return `Notificações, ${count.value} ${count.value === 1 ? 'não lida' : 'não lidas'}`;
});

let timer: ReturnType<typeof setInterval> | undefined;
onMounted(() => {
  void refresh();
  timer = setInterval(() => void refresh(), POLL_MS);
});
onBeforeUnmount(() => clearInterval(timer));
watch(
  () => [route.path, auth.signedIn],
  () => void refresh(),
);
</script>

<template>
  <NuxtLink
    to="/notificacoes"
    :aria-label="label"
    :title="label"
    class="relative inline-flex size-11 shrink-0 items-center justify-center rounded-full text-text-muted transition-colors duration-150 hover:bg-surface-sunken hover:text-text"
  >
    <Bell class="size-5" aria-hidden="true" />
    <!-- Informative, not alarming: a small frost dot offset to the corner so the bell stays visible. -->
    <span
      v-if="count > 0"
      class="absolute top-1 right-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-badge px-1 text-[0.625rem] leading-none font-bold text-on-badge tabular-nums ring-2 ring-surface"
      aria-hidden="true"
      data-testid="unread-badge"
    >
      {{ count > 9 ? '9+' : count }}
    </span>
  </NuxtLink>
</template>
