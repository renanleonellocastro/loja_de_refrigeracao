<script setup lang="ts">
import { can } from '@rc/contracts';
import {
  addressToApi,
  emptyAddress,
  validateAddress,
  type AddressForm,
  type ApiAddress,
} from '~/utils/address';
import {
  formatWindow,
  MAX_REQUEST_PHOTOS,
  stepsFor,
  stillAvailableWindows,
  VISIT_REQUEST_STEPS,
  type VisitWindow,
} from '~/utils/service-requests';
import { usePhotoUpload } from '~/composables/usePhotoUpload';
import { countLabel } from '~/utils/catalog';

/**
 * UC Solicitar Agendamento de Reparo/Manutenção (RF-31): a wizard of four steps (service, appliance and problem,
 * days, review with the address). The request goes with an Idempotency-Key, so a retry after a dropped connection
 * cannot create two; the photos follow in a multipart upload. Managers and the super user pick the customer first
 * and request on their behalf.
 */
definePageMeta({ layout: 'area', permission: 'serviceRequests.create', title: 'Agendar visita' });
useHead({ title: 'Agendar visita | Refrigeração Castro' });

/** The question each step asks, as its heading. */
const STEP_TITLES: Record<string, string> = {
  cliente: 'Para qual cliente é a visita?',
  servico: 'Qual serviço você precisa?',
  detalhes: 'Qual é o aparelho e o que ele tem?',
  datas: 'Quais dias ficam bons?',
  revisao: 'Confira e envie',
};

const MIN_PRODUCT_KIND_LENGTH = 2;
const MIN_PROBLEM_LENGTH = 10;
const PHOTO_WARNING =
  'Sua solicitação foi registrada, mas as fotos não chegaram. Mande pela conversa do agendamento se precisar.';

const api = useApi();
const auth = useAuthStore();
const route = useRoute();
const { progress: uploadProgress, send: sendPhotos } = usePhotoUpload();

const staff = computed(() => can(auth.actor, 'serviceRequests.manage'));
const types = ref<ServiceType[] | null>(null);
const typesFailed = ref(false);
const profileAddress = ref<ApiAddress | null>(null);
const customer = ref<PickedCustomer | null>(null);
const photos = ref<File[]>([]);
const created = ref<ServiceRequest | null>(null);
const photoWarning = ref('');
let idempotencyKey = crypto.randomUUID();

interface Values extends Record<string, unknown> {
  customerId: number;
  serviceTypeId: string;
  productKind: string;
  brand: string;
  model: string;
  problem: string;
  windows: VisitWindow[];
  addressMode: 'profile' | 'other';
  address: AddressForm;
}

type RequestFields = Pick<
  Values,
  'serviceTypeId' | 'productKind' | 'brand' | 'model' | 'problem' | 'windows'
>;

/** The fields of one request, blank: a new request after a sent one starts from these. */
function blankRequestFields(): RequestFields {
  return { serviceTypeId: '', productKind: '', brand: '', model: '', problem: '', windows: [] };
}

const form = useForm<Values>(
  {
    customerId: 0,
    ...blankRequestFields(),
    serviceTypeId: typeof route.query.servico === 'string' ? route.query.servico : '',
    addressMode: 'profile',
    address: emptyAddress(),
  },
  { inline: true, validate: (values) => validateAll(values) },
);
const steps = useFormSteps(stepsFor(VISIT_REQUEST_STEPS, staff.value), {
  errors: form.errors,
  validate: () => validateAll(form.values),
  always: true,
});
const step = computed(() => steps.steps[steps.current.value]!.key);
const draft = useFormDraft('agendar', form, {
  enabled: () => !staff.value,
  sanitize: freshDraft,
  photos: { files: photos, max: MAX_REQUEST_PHOTOS },
});

/** A restored draft keeps only days still on offer, and the service of the link the person followed. */
function freshDraft(values: Values): Values {
  const linked = typeof route.query.servico === 'string' ? route.query.servico : '';
  const addressMode = values.addressMode === 'other' ? 'other' : 'profile';
  const windows = stillAvailableWindows(values.windows);
  return { ...values, serviceTypeId: linked || values.serviceTypeId, addressMode, windows };
}

watch(customer, (picked) => (form.values.customerId = picked?.id ?? 0));

const selectedType = computed(() =>
  types.value?.find((type) => String(type.id) === form.values.serviceTypeId),
);

/** The visit goes to an address typed here: another one, or the customer has none on file. */
function usesOtherAddress(values: Values): boolean {
  return values.addressMode === 'other' || (!staff.value && !profileAddress.value);
}

/** The message of a field when its check fails, no error otherwise. */
function errorWhen(isInvalid: boolean, field: string, message: string): FieldErrors {
  return isInvalid ? { [field]: message } : {};
}

/** Every check of the form; the wizard keeps only the messages of the step on screen before moving on. */
const CHECKS: ReadonlyArray<(values: Values) => FieldErrors> = [
  (values) => errorWhen(staff.value && !values.customerId, 'customerId', 'Escolha o cliente.'),
  (values) => errorWhen(!values.serviceTypeId, 'serviceTypeId', 'Escolha o serviço.'),
  (values) =>
    errorWhen(
      values.productKind.trim().length < MIN_PRODUCT_KIND_LENGTH,
      'productKind',
      'Diga qual é o aparelho, como geladeira duplex.',
    ),
  (values) =>
    errorWhen(
      values.problem.trim().length < MIN_PROBLEM_LENGTH,
      'problem',
      'Conte um pouco mais sobre o problema, com pelo menos 10 letras.',
    ),
  (values) => errorWhen(values.windows.length === 0, 'windows', 'Escolha pelo menos um dia e período.'),
  (values) => (usesOtherAddress(values) ? validateAddress(values.address, true) : {}),
];

function validateAll(values: Values): FieldErrors {
  return Object.assign({}, ...CHECKS.map((check) => check(values)));
}

async function loadTypes(): Promise<void> {
  typesFailed.value = false;
  try {
    types.value = (await unwrap(api.GET('/api/v1/service-types'))).filter((type) => type.active);
  } catch {
    typesFailed.value = true;
  }
}

async function loadProfile(): Promise<void> {
  if (staff.value) return;
  try {
    profileAddress.value = (await unwrap(api.GET('/api/v1/me'))).address;
  } catch {
    // Without the profile the person types the address; the request itself still works.
    profileAddress.value = null;
  }
}

async function uploadPhotos(id: number): Promise<void> {
  try {
    await sendPhotos(`/api/v1/service-requests/${id}/photos`, photos.value);
  } catch {
    photoWarning.value = PHOTO_WARNING;
  }
}

function requestBody(values: Values) {
  return {
    customerId: staff.value ? values.customerId : undefined,
    serviceTypeId: Number(values.serviceTypeId),
    productKind: values.productKind.trim(),
    brand: values.brand.trim() || undefined,
    model: values.model.trim() || undefined,
    problem: values.problem.trim(),
    windows: values.windows,
    address: usesOtherAddress(values) ? addressToApi(values.address)! : undefined,
  };
}

async function createRequest(values: Values): Promise<void> {
  const result = await api.POST('/api/v1/service-requests', {
    body: requestBody(values),
    headers: { 'Idempotency-Key': idempotencyKey },
  });
  // The API answered: the next attempt is a new request.
  idempotencyKey = crypto.randomUUID();
  if (!result.data) throw problemToError(result.response.status, result.error);
  created.value = result.data;
}

/** A refused field brings the person back to its step; photos follow a request the API created. */
async function send(): Promise<void> {
  if (!(await form.submit(createRequest))) return steps.revealFirstError();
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
  form.reset({ ...form.values, ...blankRequestFields() });
  steps.current.value = 0;
  steps.reached.value = 0;
}

const detailLink = computed(() =>
  staff.value ? `/solicitacoes/${created.value!.id}` : `/minha-conta/agendamentos/${created.value!.id}`,
);

function applianceDetail(values: Values): string {
  return [values.productKind, values.brand, values.model].filter(Boolean).join(' · ');
}

function photosDetail(count: number): string {
  return count ? countLabel(count, 'foto', 'fotos') : 'Nenhuma';
}

function customerItems(): DescriptionItem[] {
  return staff.value ? [{ term: 'Cliente', detail: customer.value!.name }] : [];
}

const review = computed<DescriptionItem[]>(() => {
  const values = form.values;
  return [
    ...customerItems(),
    { term: 'Serviço', detail: selectedType.value!.name },
    { term: 'Aparelho', detail: applianceDetail(values) },
    { term: 'Problema', detail: values.problem },
    { term: 'Fotos', detail: photosDetail(photos.value.length) },
    { term: 'Datas', detail: values.windows.map(formatWindow).join('; ') },
  ];
});

onMounted(() => Promise.all([loadTypes(), loadProfile()]));
</script>

<template>
  <div class="mx-auto max-w-3xl pb-24 md:pb-0">
    <ServiceSentPanel
      v-if="created"
      title="Pronto! Recebemos sua solicitação."
      text="A gente responde em até 1 dia útil. O número da solicitação é"
      :number="created.id"
      number-test-id="request-number"
      :progress="uploadProgress"
      :warning="photoWarning"
      :link="detailLink"
      :link-label="staff ? 'Ver solicitação' : 'Ver agendamento'"
      again-label="Agendar outra visita"
      data-testid="request-success"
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

      <ServiceTypePicker
        v-else-if="step === 'servico'"
        v-model="form.values.serviceTypeId"
        :types="types"
        :failed="typesFailed"
        :error="form.error('serviceTypeId')"
        legend="Serviço"
        @pick="steps.next"
        @retry="loadTypes"
      />

      <div v-else-if="step === 'detalhes'" class="grid gap-4 sm:grid-cols-2">
        <div class="sm:col-span-2">
          <BaseTextField
            v-model="form.values.productKind"
            label="Aparelho"
            placeholder="Geladeira duplex, split 12.000 BTUs…"
            :error="form.error('productKind')"
            required
          />
        </div>
        <BaseTextField
          v-model="form.values.brand"
          label="Marca"
          hint="Opcional."
          :error="form.error('brand')"
        />
        <BaseTextField
          v-model="form.values.model"
          label="Modelo"
          hint="Opcional. Fica na etiqueta do aparelho."
          :error="form.error('model')"
        />
        <div class="sm:col-span-2">
          <BaseTextArea
            v-model="form.values.problem"
            label="Problema"
            placeholder="Desde quando, que barulho faz, se gela pouco…"
            :maxlength="2000"
            :rows="4"
            :error="form.error('problem')"
            required
          />
        </div>
        <div class="sm:col-span-2">
          <BasePhotoUpload
            v-model="photos"
            label="Fotos (opcional)"
            hint="Foto do aparelho, da etiqueta e do defeito ajudam o técnico."
            :max="MAX_REQUEST_PHOTOS"
          />
        </div>
      </div>

      <ServiceWindowPicker
        v-else-if="step === 'datas'"
        v-model="form.values.windows"
        :error="form.error('windows')"
      />

      <div v-else class="flex flex-col gap-5">
        <BaseDescriptionList :items="review" />
        <ServiceVisitAddress
          v-model:mode="form.values.addressMode"
          v-model:address="form.values.address"
          :profile-address="profileAddress"
          :on-behalf="staff"
          :errors="form.errors.value"
        />
        <BaseAlert v-if="form.message.value" tone="danger">{{ form.message.value }}</BaseAlert>
      </div>

      <ServiceWizardActions
        :can-go-back="steps.current.value > 0"
        :last="!steps.hasNext.value"
        :pending="form.pending.value"
        send-label="Enviar solicitação"
        @back="steps.back"
      />
    </form>
  </div>
</template>
