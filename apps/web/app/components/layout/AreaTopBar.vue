<script setup lang="ts">
defineProps<{ title: string }>();
</script>

<template>
  <header
    class="sticky top-0 z-20 border-b border-border bg-surface/90 pt-[env(safe-area-inset-top)] backdrop-blur-md"
  >
    <div class="flex min-h-16 items-center gap-3 px-4 py-1.5 md:px-8">
      <NuxtLink
        to="/"
        class="-ml-1 flex size-11 shrink-0 items-center justify-center rounded-md text-link md:hidden"
        aria-label="Refrigeração Castro, página inicial"
      >
        <AppLogo variant="symbol" class="h-8" aria-hidden="true" />
      </NuxtLink>
      <!-- Long titles wrap to a second balanced line on phones instead of losing their end to an ellipsis. -->
      <h1
        class="line-clamp-2 min-w-0 flex-1 font-display text-h2 font-extrabold text-balance text-text md:line-clamp-1 md:text-2xl"
      >
        {{ title }}
      </h1>
      <slot name="notifications">
        <LayoutNotificationBell />
      </slot>
      <LayoutUserMenu />
    </div>
  </header>
</template>
