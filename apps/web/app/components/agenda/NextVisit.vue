<script setup lang="ts">
import { CalendarClock, ChevronRight } from 'lucide-vue-next';
import { formatLongDay, formatTimeRange, storeDay, technicianName } from '~/utils/agenda';

/** The next visit still to be done, shown when a day is empty so the technician knows what comes next. */
const props = withDefaults(defineProps<{ appointment: Appointment; showTechnician?: boolean }>(), {
  showTechnician: false,
});

const when = computed(
  () =>
    `${formatLongDay(storeDay(props.appointment.startsAt))}, ${formatTimeRange(props.appointment.startsAt, props.appointment.endsAt)}`,
);
</script>

<template>
  <NuxtLink
    :to="`/agenda/${appointment.id}`"
    class="flex items-center gap-3 rounded-lg border border-border bg-surface p-4 text-left transition-colors hover:bg-surface-sunken active:scale-[0.98]"
    data-testid="next-visit"
  >
    <span
      class="flex size-10 shrink-0 items-center justify-center rounded-full bg-info-soft text-on-info-soft"
      aria-hidden="true"
    >
      <CalendarClock class="size-5" />
    </span>
    <span class="flex min-w-0 flex-1 flex-col gap-0.5">
      <span class="text-xs font-semibold text-text-muted uppercase">Próxima visita</span>
      <span class="font-semibold text-text first-letter:uppercase">{{ when }}</span>
      <span class="line-clamp-2 text-sm text-text">
        {{ appointment.request.serviceType }}: {{ appointment.request.customer.name }}
      </span>
      <span class="line-clamp-2 text-sm text-text-muted">
        {{ appointment.request.address.street }}, {{ appointment.request.address.number }} ·
        {{ appointment.request.address.district }}
        <template v-if="showTechnician"> · {{ technicianName(appointment) }}</template>
      </span>
    </span>
    <ChevronRight class="size-4.5 shrink-0 text-text-muted" aria-hidden="true" />
  </NuxtLink>
</template>
