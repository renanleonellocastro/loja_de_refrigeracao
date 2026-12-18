<script setup lang="ts">
import { FOUNDED_ON, STORE_INFO } from '~/utils/store';
/**
 * One navigation for two sizes: an icon rail on tablets (768 to 1023 px) and a labeled sidebar on
 * desktops (1024 px and up). Hidden on phones, where AreaBottomNav takes over.
 */
defineProps<{ navigation: AreaNavigation }>();
</script>

<template>
  <aside
    class="sticky top-0 hidden h-dvh w-26 shrink-0 bg-sidebar text-on-sidebar flex-col overflow-y-auto md:flex lg:w-68"
    data-testid="side-nav"
  >
    <NuxtLink
      to="/"
      class="mx-auto mt-5 mb-4 flex h-12 items-center rounded-md px-1 lg:mx-6 lg:mt-7 lg:mb-6"
      aria-label="Refrigeração Castro, página inicial"
    >
      <span class="lg:hidden"><AppLogo variant="symbol" relief class="h-11" aria-hidden="true" /></span>
      <span class="hidden lg:block"><AppLogo relief class="h-11" aria-hidden="true" /></span>
    </NuxtLink>
    <nav aria-label="Área" class="flex flex-1 flex-col gap-5 px-1.5 pb-6 lg:px-4">
      <div v-for="group in navigation.groups" :key="group.label" class="flex flex-col gap-1">
        <p class="hidden px-3 pb-1 rc-eyebrow text-on-sidebar/60 lg:block">{{ group.label }}</p>
        <span class="mx-auto mb-1 h-px w-8 bg-on-sidebar/15 lg:hidden" aria-hidden="true" />
        <NuxtLink
          v-for="item in group.items"
          :key="item.to"
          :to="item.to"
          class="group relative flex min-h-14 flex-col items-center justify-center gap-1 rounded-md px-0.5 py-2 text-center text-[0.6875rem] leading-tight font-semibold text-on-sidebar/75 transition-colors duration-150 hover:bg-on-sidebar/10 hover:text-on-sidebar aria-[current=page]:bg-on-sidebar/14 aria-[current=page]:text-on-sidebar lg:min-h-11 lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:py-0 lg:text-left lg:text-[0.9375rem] lg:font-medium"
        >
          <span
            class="absolute top-2 bottom-2 w-1 rounded-r-full bg-frost-300 opacity-0 transition-opacity group-aria-[current=page]:opacity-100 -left-1.5 lg:-left-4"
            aria-hidden="true"
          />
          <span class="relative shrink-0"
            ><component :is="item.icon" class="size-5.5 lg:size-5" aria-hidden="true" /><LayoutCartBadge
              v-if="item.to === '/carrinho'"
          /></span>
          <span class="line-clamp-2 max-w-full text-balance break-words lg:line-clamp-1 lg:max-w-none">{{
            item.label
          }}</span>
        </NuxtLink>
      </div>
    </nav>
    <div class="hidden border-t border-on-sidebar/10 px-6 py-4 text-xs text-on-sidebar/60 lg:block">
      {{ STORE_INFO.phone }} · Desde {{ FOUNDED_ON.year }}
    </div>
  </aside>
</template>
