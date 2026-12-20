<script setup lang="ts">
import { can } from '@rc/contracts';

/**
 * Configurações: the store settings (RF-39, super user only) and the holiday list (RF-42), which the managers
 * keep as well.
 */
definePageMeta({ layout: 'area', permission: 'holidays.manage', title: 'Configurações da loja' });
useHead({ title: 'Configurações | Refrigeração Castro' });

const auth = useAuthStore();
const managesStore = computed(() => can(auth.actor, 'store.manage'));
</script>

<template>
  <div class="mx-auto flex max-w-4xl flex-col gap-6">
    <StoreSettingsForm v-if="managesStore" />
    <StoreHolidays />
  </div>
</template>
