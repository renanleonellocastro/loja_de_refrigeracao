<script setup lang="ts">
import { Trash2 } from 'lucide-vue-next';
import { formatMoney } from '~/utils/masks';

/**
 * One line of the cart: photo, name, unit price, quantity and subtotal. An item asking for more than the store
 * has (`shortage`, the units left) shows what is wrong and a button that fixes it.
 */
const props = defineProps<{ line: CartLine; shortage?: number }>();
const emit = defineEmits<{ fix: [available: number] }>();

const cart = useCartStore();
const productLink = computed(() => `/produtos/${props.line.product.slug}`);

function shortageText(available: number): string {
  if (available === 0) return 'Este produto esgotou. Tire do carrinho para continuar.';
  return `Temos só ${countLabel(available, 'unidade disponível', 'unidades disponíveis')}.`;
}
</script>

<template>
  <li class="flex gap-3 py-4 first:pt-0 last:pb-0 sm:gap-4" :data-product="line.product.slug">
    <NuxtLink
      :to="productLink"
      class="size-18 shrink-0 overflow-hidden rounded-lg bg-surface-sunken sm:size-20"
      tabindex="-1"
      aria-hidden="true"
    >
      <CatalogProductImage :image="line.product.cover" alt="" sizes="80px" />
    </NuxtLink>
    <div class="flex min-w-0 flex-1 flex-col gap-2">
      <div class="flex items-start justify-between gap-2">
        <div class="min-w-0">
          <NuxtLink :to="productLink" class="line-clamp-2 font-semibold text-text hover:text-link">
            {{ line.product.name }}
          </NuxtLink>
          <p class="rc-money text-sm text-text-muted">{{ formatMoney(line.product.priceCents) }} cada</p>
        </div>
        <BaseIconButton
          :label="`Remover ${line.product.name}`"
          size="sm"
          :disabled="cart.busy"
          @click="cart.remove(line.product.id)"
        >
          <Trash2 />
        </BaseIconButton>
      </div>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <CatalogQuantityStepper
          :model-value="line.quantity"
          :max="Math.max(line.product.stockAvailable, line.quantity)"
          :label="`Quantidade de ${line.product.name}`"
          :disabled="cart.busy || line.problem === 'unavailable'"
          size="sm"
          @update:model-value="cart.setQuantity(line.product, $event)"
        />
        <p class="rc-money font-bold text-text">{{ formatMoney(line.subtotalCents) }}</p>
      </div>
      <div
        v-if="shortage !== undefined"
        class="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md bg-danger-soft px-3 py-2 text-sm text-on-danger-soft"
        role="alert"
      >
        <span class="flex-1">{{ shortageText(shortage) }}</span>
        <button
          type="button"
          class="min-h-11 font-semibold underline underline-offset-2"
          :disabled="cart.busy"
          @click="emit('fix', shortage)"
        >
          {{ shortage === 0 ? 'Tirar do carrinho' : `Ajustar para ${shortage}` }}
        </button>
      </div>
    </div>
  </li>
</template>
