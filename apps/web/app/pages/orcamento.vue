<script setup lang="ts">
import { can } from '@rc/contracts';
import { MAX_QUOTE_PHOTOS, QUOTE_REQUEST_STEPS, type Quote } from '~/utils/quotes';
import { countLabel } from '~/utils/catalog';
import { stepsFor } from '~/utils/service-requests';
import { usePhotoUpload } from '~/composables/usePhotoUpload';

/**
 * UC Solicitar Orçamento: the same wizard as /agendar (service, description with optional photos, review).
 * The quote goes with an
 * Idempotency-Key, so a retry after a dropped connection cannot create two; the photos follow in a multipart
 * upload. Managers and the super user pick the customer and ask on their behalf.
 */
definePageMeta({ layout: 'area', permission: 'quotes.create', title: 'Pedir orçamento' });
useHead({ title: 'Pedir orçamento | Refrigeração Castro' });

/** The question each step asks, as its heading. */
const STEP_TITLES: Record<string, string> = {
  cliente: 'Para qual cliente é o orçamento?',
  servico: 'Qual serviço você quer orçar?',
  detalhes: 'O que você precisa?',
  revisao: 'Confira e peça',
};

const MIN_DESCRIPTION_LENGTH = 10;
const PHOTO_WARNING =
  'Seu pedido de orçamento foi registrado, mas as fotos não chegaram. Mande pela conversa do orçamento se precisar.';

const api = useApi();
const auth = useAuthStore();
const route = useRoute();
const { progress: uploadProgress, send: sendPhotos } = usePhotoUpload();

const staff = computed(() => can(auth.actor, 'quotes.answer'));

const types = ref<ServiceType[] | null>(null);
const typesFailed = ref(false);
const customer = ref<PickedCustomer | null>(null);
const photos = ref<File[]>([]);
const created = ref<Quote | null>(null);
const photoWarning = ref('');
let idempotencyKey = crypto.randomUUID();

interface Values extends Record<string, unknown> {
  customerId: number;
  serviceTypeId: string;
  description: string;
}

const form = useForm<Values>(
  {
    customerId: 0,
    serviceTypeId: typeof route.query.servico === 'string' ? route.query.servico : '',
    description: '',
  },
  { inline: true, validate },
);
const steps = useFormSteps(stepsFor(QUOTE_REQUEST_STEPS, staff.value), {
  errors: form.errors,
  validate: () => validate(form.values),
  always: true,
});
const step = computed(() => steps.steps[steps.current.value]!.key);
const draft = useFormDraft('orcamento', form, {
  enabled: () => !staff.value,
  sanitize: freshDraft,
  photos: { files: photos, max: MAX_QUOTE_PHOTOS },
});

/** A restored draft keeps the service of the link the person followed, when there is one. */
function freshDraft(values: Values): Values {
  const linked = typeof route.query.servico === 'string' ? route.query.servico : '';
  return { ...values, serviceTypeId: linked || values.serviceTypeId };
}

watch(customer, (picked) => (form.values.customerId = picked?.id ?? 0));

function validate(values: Values): FieldErrors {
  const errors: FieldErrors = {};
  if (staff.value && !values.customerId) errors.customerId = 'Escolha o cliente.';
  if (!values.serviceTypeId) errors.serviceTypeId = 'Escolha o serviço.';
  if (values.description.trim().length < MIN_DESCRIPTION_LENGTH) {
    errors.description = 'Conte um pouco mais sobre o serviço, com pelo menos 10 letras.';
  }
  return errors;
}

async function loadTypes(): Promise<void> {
  typesFailed.value = false;
  try {
    types.value = (await unwrap(api.GET('/api/v1/service-types'))).filter((type) => type.active);
  } catch {
    typesFailed.value = true;
  }
}

async function uploadPhotos(id: number): Promise<void> {
  try {
    await sendPhotos(`/api/v1/quotes/${id}/photos`, photos.value);
  } catch {
    photoWarning.value = PHOTO_WARNING;
  }
}

function quoteBody(values: Values) {
  return {
    customerId: staff.value ? values.customerId : undefined,
    serviceTypeId: Number(values.serviceTypeId),
    description: values.description.trim(),
  };
}

async function createQuote(values: Values): Promise<void> {
  const result = await api.POST('/api/v1/quotes', {
    body: quoteBody(values),
    headers: { 'Idempotency-Key': idempotencyKey },
  });
  // The API answered: the next attempt is a new quote.
  idempotencyKey = crypto.randomUUID();
  if (!result.data) throw problemToError(result.response.status, result.error);
  created.value = result.data;
}

/** A refused field brings the person back to its step; photos follow a quote the API created. */
async function send(): Promise<void> {
  if (!(await form.submit(createQuote))) return steps.revealFirstError();
  draft.clear();
  if (photos.value.length > 0) await uploadPhotos(created.value!.id);
}

/** Every step but the last moves on; the last one sends. */
function onSubmit(): Promise<void> {
  return steps.hasNext.value ? steps.next() : send();
}

/** "Descartar rascunho": the form starts over from the first step, without the draft and its photos. */
function discardDraft(): void {
  draft.discard();
  steps.current.value = 0;
  steps.reached.value = 0;
}

function startOver(): void {
  created.value = null;
  photos.value = [];
  photoWarning.value = '';
  customer.value = null;
  form.reset({ customerId: 0, serviceTypeId: '', description: '' });
  steps.current.value = 0;
  steps.reached.value = 0;
}

const detailLink = computed(() =>
  staff.value ? `/orcamentos/${created.value!.id}` : `/minha-conta/orcamentos/${created.value!.id}`,
);

const review = computed<DescriptionItem[]>(() => [
  ...(staff.value ? [{ term: 'Cliente', detail: customer.value!.name }] : []),
  {
    term: 'Serviço',
    detail: types.value!.find((type) => String(type.id) === form.values.serviceTypeId)!.name,
  },
  { term: 'Descrição', detail: form.values.description },
  {
    term: 'Fotos',
    detail: photos.value.length ? countLabel(photos.value.length, 'foto', 'fotos') : 'Nenhuma',
  },
]);

onMounted(loadTypes);
</script>

<template>
  <div class="mx-auto max-w-3xl pb-24 md:pb-0">
    <ServiceSentPanel
      v-if="created"
      title="Pronto! Pedido de orçamento enviado."
      text="A loja responde em até 1 dia útil, por email e aqui no site. O número do orçamento é"
      :number="created.id"
      number-test-id="quote-number"
      :progress="uploadProgress"
      :warning="photoWarning"
      :link="detailLink"
      link-label="Ver orçamento"
      again-label="Pedir outro orçamento"
      data-testid="quote-success"
      @again="startOver"
    />

    <form v-else class="flex flex-col gap-6" novalidate @submit.prevent="onSubmit">
      <FormStepNav :steps="steps" :title="STEP_TITLES[step]" :heading-level="2" />
      <ServiceDraftNotice v-if="draft.restored.value" @discard="discardDraft" />

      <div v-if="step === 'cliente'" class="flex flex-col gap-2">
        <CounterCustomerPicker v-model="customer" />
        <p v-if="form.error('customerId')" class="text-sm font-medium text-danger" role="alert">
          {{ form.error('customerId') }}
        </p>
      </div>

      <div v-else-if="step === 'servico'" class="flex flex-col gap-4">
        <p class="text-text-muted">
          A loja manda o valor, a validade e o que está incluído. Sem compromisso.
        </p>
        <ServiceTypePicker
          v-model="form.values.serviceTypeId"
          :types="types"
          :failed="typesFailed"
          :error="form.error('serviceTypeId')"
          legend="Tipo de serviço"
          @pick="steps.next"
          @retry="loadTypes"
        />
      </div>

      <div v-else-if="step === 'detalhes'" class="flex flex-col gap-5">
        <BaseTextArea
          v-model="form.values.description"
          label="Descrição"
          placeholder="Qual é o aparelho, o que está acontecendo, o que você quer fazer…"
          :maxlength="2000"
          :rows="5"
          :error="form.error('description')"
          required
        />
        <BasePhotoUpload
          v-model="photos"
          label="Fotos (opcional)"
          hint="Foto do aparelho, da etiqueta e do local ajudam a calcular o valor."
          :max="MAX_QUOTE_PHOTOS"
        />
      </div>

      <div v-else class="flex flex-col gap-4">
        <BaseDescriptionList :items="review" />
        <BaseAlert v-if="form.message.value" tone="danger">{{ form.message.value }}</BaseAlert>
      </div>

      <ServiceWizardActions
        :can-go-back="steps.current.value > 0"
        :last="!steps.hasNext.value"
        :pending="form.pending.value"
        send-label="Pedir orçamento"
        @back="steps.back"
      />
    </form>
  </div>
</template>
