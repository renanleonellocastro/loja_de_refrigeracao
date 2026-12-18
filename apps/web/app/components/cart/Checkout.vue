<script setup lang="ts">
import { LogIn, Store, Wallet } from 'lucide-vue-next';
import { formatMoney } from '~/utils/masks';
import { STORE_INFO } from '~/utils/store';

/**
 * Summary and closing of the cart on the same screen: total, how pickup and payment work and, for a signed in
 * customer, the note to the store and "Confirmar pedido". Visitors sign in first and come back to the cart.
 */
defineProps<{ canOrder: boolean; blocked: boolean; placing: boolean }>();
const emit = defineEmits<{ place: [] }>();
const notes = defineModel<string>('notes', { required: true });

const cart = useCartStore();
</script>

<template>
  <aside
    class="flex flex-col gap-4 rounded-xl border border-border bg-surface p-(--rc-card-p) lg:sticky lg:top-24"
    aria-labelledby="resumo-titulo"
  >
    <h2 id="resumo-titulo" class="font-sans text-h2 font-semibold text-text">Resumo</h2>
    <dl class="flex flex-col gap-2 text-sm">
      <div class="flex justify-between text-text-muted">
        <dt>Itens</dt>
        <dd class="tabular-nums">{{ cart.count }}</dd>
      </div>
      <div class="flex items-baseline justify-between border-t border-border pt-3 text-text">
        <dt class="font-semibold">Total</dt>
        <dd class="rc-money text-2xl font-extrabold">{{ formatMoney(cart.totalCents) }}</dd>
      </div>
    </dl>
    <ul class="flex flex-col gap-2 text-sm text-text-muted">
      <li class="flex items-start gap-2">
        <Wallet class="mt-0.5 size-4 shrink-0 text-link" aria-hidden="true" />
        <span><strong class="text-text">Pagamento na retirada.</strong> Nada é cobrado agora.</span>
      </li>
      <li class="flex items-start gap-2">
        <Store class="mt-0.5 size-4 shrink-0 text-link" aria-hidden="true" />
        <span>Retirada na {{ STORE_INFO.street }}, {{ STORE_INFO.city }}. {{ STORE_INFO.hours }}.</span>
      </li>
    </ul>
    <form v-if="canOrder" class="flex flex-col gap-4" @submit.prevent="emit('place')">
      <BaseTextArea
        v-model="notes"
        label="Recado para a loja (opcional)"
        hint="Por exemplo: quem vai retirar ou o melhor horário."
        :maxlength="500"
        :rows="2"
      />
      <BaseButton type="submit" size="lg" block :loading="placing" :disabled="blocked || cart.busy">
        Confirmar pedido
      </BaseButton>
      <p v-if="blocked" class="text-sm text-danger">Resolva os itens marcados para continuar.</p>
      <p v-else class="text-xs text-text-muted">
        Os itens ficam reservados para você enquanto a loja confere o pedido.
      </p>
    </form>
    <BaseButton v-else to="/entrar?redirect=/carrinho" size="lg" block>
      <LogIn class="size-5" aria-hidden="true" />
      Entrar e fechar pedido
    </BaseButton>
    <NuxtLink to="/produtos" class="text-center text-sm font-semibold text-link hover:underline">
      Continuar comprando
    </NuxtLink>
  </aside>
</template>
