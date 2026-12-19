<script setup lang="ts">
import type { AuditChange } from '~/utils/audit-details';

/** The fields an audited action changed, before and after, in the words of the store. */
defineProps<{ changes: AuditChange[] }>();
</script>

<template>
  <table v-if="changes.length" class="w-full table-fixed text-left text-sm">
    <caption class="sr-only">
      O que mudou
    </caption>
    <thead class="text-text-muted">
      <tr>
        <th scope="col" class="w-1/3 pr-3 pb-2 font-semibold">Dado</th>
        <th scope="col" class="pr-3 pb-2 font-semibold">Antes</th>
        <th scope="col" class="pb-2 font-semibold">Depois</th>
      </tr>
    </thead>
    <tbody class="divide-y divide-border">
      <tr v-for="(change, index) in changes" :key="index">
        <th scope="row" class="py-2 pr-3 align-top font-medium break-words text-text">{{ change.field }}</th>
        <td class="py-2 pr-3 align-top break-words text-text-muted">{{ change.before }}</td>
        <td class="py-2 align-top break-words text-text">{{ change.after }}</td>
      </tr>
    </tbody>
  </table>
  <p v-else class="text-sm text-text-muted">Esta ação não mudou nenhum dado que dê para mostrar aqui.</p>
</template>
