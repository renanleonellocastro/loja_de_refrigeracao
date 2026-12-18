<script setup lang="ts">
import { can } from '@rc/contracts';
import { useCheckout } from '~/composables/useCheckout';

/**
 * UC Comprar Produto (RF-21, RF-22): the cart and the closing of the order on one screen. Visitors build the cart
 * and sign in to close it; a signed in customer leaves a note and confirms right here.
 */
definePageMeta({ middleware: 'signed-in-area', title: 'Carrinho' });
useSeoMeta({ title: 'Carrinho | Refrigeração Castro', robots: 'noindex, nofollow' });

const cart = useCartStore();
// Signed in, the page sits in the area layout, whose top bar already shows the title.
const auth = useAuthStore();
const { desk, blocked } = useCheckout();
const { notes, placing } = desk;
const canOrder = computed(() => can(auth.actor, 'orders.create'));

onMounted(() => void cart.load());
</script>

<template>
  <div :class="auth.signedIn ? 'mx-auto max-w-5xl' : 'rc-container py-6 sm:py-10'">
    <h1 v-if="!auth.signedIn" class="mb-6 text-3xl font-extrabold text-text sm:text-4xl">Carrinho</h1>

    <div v-if="!cart.loaded" class="grid gap-6 lg:grid-cols-[1fr_22rem]" role="status">
      <span class="sr-only">Carregando o carrinho…</span>
      <div class="flex flex-col gap-3">
        <BaseSkeleton v-for="n in 3" :key="n" class="h-28 w-full rounded-xl" />
      </div>
      <BaseSkeleton class="h-56 w-full rounded-xl" />
    </div>

    <BaseEmptyState
      v-else-if="cart.items.length === 0"
      title="Seu carrinho está vazio"
      text="Dê uma olhada nos produtos: geladeiras, freezers, ar condicionado e peças, novos e revisados."
    >
      <template #illustration>
        <img src="/illustrations/vazio-carrinho.svg" alt="" width="240" height="180" class="h-36 w-auto" />
      </template>
      <template #action><BaseButton to="/produtos">Ver produtos</BaseButton></template>
    </BaseEmptyState>

    <div v-else class="grid items-start gap-6 lg:grid-cols-[1fr_22rem]">
      <ul
        class="flex flex-col divide-y divide-border rounded-xl border border-border bg-surface p-(--rc-card-p)"
        aria-label="Itens do carrinho"
      >
        <CartItem
          v-for="line in cart.items"
          :key="line.product.id"
          :line="line"
          :shortage="desk.shortageOf(line)"
          @fix="desk.fix(line, $event)"
        />
      </ul>
      <CartCheckout
        v-model:notes="notes"
        :can-order="canOrder"
        :blocked="blocked"
        :placing="placing"
        @place="desk.place()"
      />
    </div>
  </div>
</template>
