<script setup lang="ts">
/**
 * Main action of a phone screen, pinned to the bottom (above the area bottom bar) so it is always in
 * reach: cart total with "Confirmar venda", "Finalizar atendimento", a wizard's "Continuar". From
 * tablets up it sits inline at the end of the content. Leave room under the page for it on phones.
 */
withDefaults(defineProps<{ aboveNav?: boolean }>(), { aboveNav: true });
</script>

<template>
  <div
    class="fixed inset-x-0 z-20 flex items-center gap-3 border-t border-border bg-surface-raised/95 px-4 py-3 shadow-md backdrop-blur-md md:static md:z-auto md:border-0 md:bg-transparent md:p-0 md:shadow-none md:backdrop-blur-none"
    :class="
      aboveNav
        ? 'bottom-[calc(var(--rc-bottom-nav-h)+env(safe-area-inset-bottom))]'
        : 'bottom-0 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:pb-0'
    "
    data-testid="sticky-bar"
  >
    <div v-if="$slots.summary" class="min-w-0 flex-1"><slot name="summary" /></div>
    <div class="flex shrink-0 items-center gap-2" :class="{ 'flex-1 [&>*]:flex-1': !$slots.summary }">
      <slot />
    </div>
  </div>
</template>
