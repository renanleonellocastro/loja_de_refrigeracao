<script setup lang="ts">
import { MapPin } from 'lucide-vue-next';
import { formatAddress, type AddressForm, type ApiAddress } from '~/utils/address';

/**
 * Where the visit happens, in the review of /agendar: the address on file with "Trocar endereço", or the
 * fields when the person types another one or has none on file. The store sees the customer's address as
 * "Endereço do cadastro do cliente", since the API fills it in.
 */
const props = defineProps<{ profileAddress: ApiAddress | null; onBehalf: boolean; errors: FieldErrors }>();
const mode = defineModel<'profile' | 'other'>('mode', { required: true });
const address = defineModel<AddressForm>('address', { required: true });

/** The customer has no address on file: the visit needs one typed here. */
const needsAddress = computed(() => !props.onBehalf && !props.profileAddress);
const typing = computed(() => needsAddress.value || mode.value === 'other');
const onFile = computed(() =>
  props.onBehalf ? 'Endereço do cadastro do cliente' : formatAddress(props.profileAddress),
);
const backLabel = computed(() => (props.onBehalf ? 'Usar o do cadastro' : 'Usar meu endereço'));

function toggle(): void {
  mode.value = mode.value === 'other' ? 'profile' : 'other';
}
</script>

<template>
  <section class="flex flex-col gap-3" aria-labelledby="visit-address-title">
    <div class="flex items-center justify-between gap-3">
      <h3 id="visit-address-title" class="font-sans text-base font-semibold text-text">Endereço da visita</h3>
      <BaseButton v-if="!needsAddress" variant="ghost" size="sm" @click="toggle">
        {{ mode === 'other' ? backLabel : 'Trocar endereço' }}
      </BaseButton>
    </div>
    <BaseAlert v-if="needsAddress" tone="info">
      Seu cadastro não tem endereço. Informe onde vai ser a visita.
    </BaseAlert>
    <p v-if="!typing" class="flex items-start gap-2 text-text" data-testid="visit-address">
      <MapPin class="mt-0.5 size-5 shrink-0 text-link" aria-hidden="true" />
      {{ onFile }}
    </p>
    <FormAddressFields v-else v-model="address" :errors="errors" required />
  </section>
</template>
