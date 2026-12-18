<script setup lang="ts">
/**
 * Switches between the three lists of the customer (orders, visits and quotes) as one "Pedidos" hub, so the
 * phone bottom bar needs a single entry for all of them. Phones only: larger screens list the three in the
 * side navigation. Links, not radios: each list has its own address.
 */
const SECTIONS = [
  { label: 'Pedidos', to: '/minha-conta/pedidos' },
  { label: 'Agendamentos', to: '/minha-conta/agendamentos' },
  { label: 'Orçamentos', to: '/minha-conta/orcamentos' },
] as const;
</script>

<template>
  <nav aria-label="Minha conta" class="max-w-full md:hidden overflow-x-auto [scrollbar-width:none]">
    <ul class="inline-flex gap-1 rounded-md bg-surface-sunken p-1">
      <li v-for="section in SECTIONS" :key="section.to">
        <NuxtLink
          :to="section.to"
          class="inline-flex min-h-10 items-center rounded-sm px-3.5 text-sm font-semibold whitespace-nowrap text-text-muted transition-colors hover:text-text aria-[current=page]:bg-surface aria-[current=page]:text-text aria-[current=page]:shadow-sm"
          >{{ section.label }}</NuxtLink
        >
      </li>
    </ul>
  </nav>
</template>
