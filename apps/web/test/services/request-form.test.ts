import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useToast } from '~/composables/useToast';
import RequestFormPage from '~/pages/agendar.vue';
import { useAuthStore } from '~/stores/auth';
import { MANAGER_USER, PROFILE, click, fill, mockApi, problem, session, submit } from '../support/api';
import { serviceRequest, serviceType } from '../support/services';
import { mockUploads, paged, pickFiles, settle, stubImages, text, wait } from '../support/staff';
import { formDraftKey } from '~/utils/form-draft';
import { availableDays } from '~/utils/service-requests';

const { navigateMock } = vi.hoisted(() => ({ navigateMock: vi.fn() }));
mockNuxtImport('navigateTo', () => navigateMock);

const CREATE = 'POST /api/v1/service-requests';
const TYPES = [
  serviceType(),
  serviceType({ id: 2, name: 'Conserto de lavadora' }),
  serviceType({ id: 3, active: false }),
];

const stepTitle = () => document.querySelector('[data-testid="step-title"]')!.textContent!.trim();

async function next(): Promise<void> {
  submit('Continuar');
  await settle();
}

/** A tap on a service row: pointer clicks carry a click count, which moves the wizard on. */
async function tapService(id: number): Promise<void> {
  const radio = document.querySelector<HTMLInputElement>(`input[value="${id}"]`)!;
  radio.closest('label')!.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
  await settle();
}

async function pickCarla(): Promise<void> {
  await fill('Cliente', 'Carla');
  await wait(350);
  await settle();
  [...document.querySelectorAll('button')]
    .find((item) => item.textContent?.includes('Carla Cliente'))!
    .click();
  await settle();
}

async function fillVisitAddress(street: string, number: string): Promise<void> {
  await fill('CEP', '13800061');
  await settle();
  await fill('Rua', street);
  await fill('Número', number);
  await fill('Bairro', 'Centro');
  await fill('Cidade', 'Mogi Mirim');
  await fill('UF', 'SP');
}

async function addWindow(): Promise<void> {
  click('Adicionar data');
  await settle();
}

afterEach(async () => {
  localStorage.clear();
  useAuthStore().clear();
  useToast().clear();
  await settle();
  navigateMock.mockReset();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('visit request form for customers', () => {
  it('walks the four steps, validates each one and sends with photos', async () => {
    useAuthStore().apply(session());
    stubImages();
    const uploads = mockUploads({ status: 201, body: [] });
    const api = mockApi()
      .on('GET /api/v1/service-types', { body: TYPES })
      .on('GET /api/v1/me', { body: PROFILE })
      .on(CREATE, { status: 201, body: serviceRequest() });
    const page = await mountSuspended(RequestFormPage, {
      route: '/agendar?servico=1',
      attachTo: document.body,
    });
    await settle();
    expect(stepTitle()).toBe('Qual serviço você precisa?');
    expect(text()).toContain('Passo 1 de 4');
    expect(page.findAll('input[name="serviceTypeId"]')).toHaveLength(2);
    await next();

    expect(stepTitle()).toBe('Qual é o aparelho e o que ele tem?');
    await next();
    expect(text()).toContain('Diga qual é o aparelho');
    expect(text()).toContain('pelo menos 10 letras');
    await fill('Aparelho', 'Geladeira duplex');
    await fill('Marca', 'Brastemp');
    await fill('Modelo', 'BRM44');
    await fill('Problema', 'Não gela embaixo desde ontem.');
    pickFiles(['defeito.jpg']);
    await settle();
    await next();

    expect(stepTitle()).toBe('Quais dias ficam bons?');
    await next();
    expect(text()).toContain('Escolha pelo menos um dia e período.');
    await fill('Período', 'AFTERNOON');
    await addWindow();
    await addWindow();
    expect(text()).toContain('Esse dia e período já estão na lista.');
    await fill('Período', 'MORNING');
    await fill('Dia', (document.querySelector('option:nth-child(3)') as HTMLOptionElement).value);
    await addWindow();
    expect(document.querySelectorAll('[aria-label="Datas escolhidas"] li')).toHaveLength(2);
    const remove = document.querySelector<HTMLButtonElement>('[aria-label^="Remover"][aria-label*="tarde"]')!;
    remove.click();
    await settle();
    expect(text()).toContain('removido');
    await next();

    // The address on file goes straight to the review.
    expect(stepTitle()).toBe('Confira e envie');
    expect(page.find('[data-testid="visit-address"]').text()).toContain('Rua Doutor Ulhôa Cintra, 91');
    expect(text()).toContain('Conserto de geladeira');
    expect(text()).toContain('Geladeira duplex · Brastemp');
    expect(text()).toContain('Fotos1 foto');
    submit('Enviar solicitação');
    await settle();
    await wait(5);
    await settle();

    const call = api.called(CREATE)[0]!;
    expect(call.body).toMatchObject({
      serviceTypeId: 1,
      productKind: 'Geladeira duplex',
      brand: 'Brastemp',
      problem: 'Não gela embaixo desde ontem.',
      windows: [{ period: 'MORNING' }],
    });
    expect((call.body as Record<string, unknown>).address).toBeUndefined();
    expect((call.body as Record<string, unknown>).customerId).toBeUndefined();
    expect(uploads[0]!.url).toContain('/api/v1/service-requests/41/photos');
    expect(uploads[0]!.form.getAll('files')).toHaveLength(1);
    expect(text()).toContain('Pronto! Recebemos sua solicitação.');
    expect(page.find('a[href="/minha-conta/agendamentos/41"]').text()).toContain('Ver agendamento');

    click('Agendar outra visita');
    await settle();
    expect(stepTitle()).toBe('Qual serviço você precisa?');
    await next();
    expect(text()).toContain('Escolha o serviço.');
  });

  it('moves on when a service is tapped, asks for the address when the profile has none and warns when photos fail', async () => {
    useAuthStore().apply(session());
    stubImages();
    mockUploads({ status: 500, body: { title: 'Erro.' } });
    const api = mockApi()
      .on('GET /api/v1/service-types', problem(500, 'Erro.'), { body: TYPES })
      .on('GET /api/v1/me', new TypeError('offline'))
      .on('GET /api/v1/addresses/lookup', { status: 404, body: {} })
      .on(CREATE, { status: 201, body: serviceRequest({ id: 77 }) });
    const page = await mountSuspended(RequestFormPage, { route: '/agendar', attachTo: document.body });
    await settle();
    expect(text()).toContain('Tentar de novo');
    click('Tentar de novo');
    await settle();
    // Keyboard choices and the copy of the click on the radio only change the choice.
    (document.querySelector('input[value="2"]') as HTMLInputElement).click();
    document
      .querySelector('input[value="2"]')!
      .dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    await settle();
    expect(stepTitle()).toBe('Qual serviço você precisa?');
    await tapService(2);
    expect(stepTitle()).toBe('Qual é o aparelho e o que ele tem?');
    await fill('Aparelho', 'Lavadora');
    await fill('Problema', 'Não centrifuga mais a roupa.');
    pickFiles(['a.jpg']);
    await settle();
    await next();
    await addWindow();
    await next();
    expect(text()).toContain('Seu cadastro não tem endereço.');
    expect(text()).not.toContain('Trocar endereço');
    submit('Enviar solicitação');
    await settle();
    expect(stepTitle()).toBe('Confira e envie');
    expect(text()).toContain('Digite os 8 números do CEP');
    expect(api.called(CREATE)).toHaveLength(0);
    await fillVisitAddress('Rua Um', '10');
    submit('Enviar solicitação');
    await settle();
    await wait(5);
    await settle();
    expect((api.called(CREATE)[0]!.body as Record<string, unknown>).address).toMatchObject({
      cep: '13800061',
      street: 'Rua Um',
    });
    expect(text()).toContain('as fotos não chegaram');
    expect(page.find('a[href="/minha-conta/agendamentos/77"]').exists()).toBe(true);
  });

  it('changes the address in the review, goes back to the refused field and retries after a dropped connection', async () => {
    useAuthStore().apply(session());
    const api = mockApi()
      .on('GET /api/v1/service-types', { body: TYPES })
      .on('GET /api/v1/me', { body: PROFILE })
      .on('GET /api/v1/addresses/lookup', {
        body: { cep: '13800061', street: 'Rua Dois', district: 'Centro', city: 'Mogi Mirim', state: 'SP' },
      })
      .on(
        CREATE,
        problem(422, 'Dados inválidos', { errors: [{ path: 'problem', message: 'Descreva melhor.' }] }),
        new TypeError('offline'),
        problem(409, 'Serviço indisponível.'),
        { status: 201, body: serviceRequest() },
      );
    await mountSuspended(RequestFormPage, { route: '/agendar?servico=1', attachTo: document.body });
    await settle();
    await next();
    await fill('Aparelho', 'Freezer');
    await fill('Problema', 'Faz muito barulho à noite.');
    await next();
    await addWindow();
    await next();
    // Another address, typed by hand; "Usar meu endereço" goes back to the one on file.
    click('Trocar endereço');
    await settle();
    await fillVisitAddress('Rua Dois', '20');
    click('Usar meu endereço');
    await settle();
    expect(text()).toContain('Rua Doutor Ulhôa Cintra, 91');
    click('Trocar endereço');
    await settle();
    submit('Enviar solicitação');
    await settle();
    expect(stepTitle()).toBe('Qual é o aparelho e o que ele tem?');
    expect(text()).toContain('Descreva melhor.');
    expect((api.called(CREATE)[0]!.body as Record<string, unknown>).address).toMatchObject({ number: '20' });

    // "Voltar" and the step bar go back to earlier steps.
    click('Voltar');
    await settle();
    expect(stepTitle()).toBe('Qual serviço você precisa?');
    await next();
    click('Serviço');
    await settle();
    expect(stepTitle()).toBe('Qual serviço você precisa?');
    for (let step = 0; step < 3; step++) await next();
    submit('Enviar solicitação');
    await settle();
    submit('Enviar solicitação');
    await settle();
    expect(text()).toContain('Serviço indisponível.');
    submit('Enviar solicitação');
    await settle();
    expect(api.called(CREATE)).toHaveLength(4);
    expect(text()).toContain('Pronto! Recebemos sua solicitação.');
  });
});

describe('visit request form for the store', () => {
  it('picks the customer and requests on their behalf', async () => {
    useAuthStore().apply(session(MANAGER_USER));
    const api = mockApi()
      .on('GET /api/v1/service-types', { body: TYPES })
      .on('GET /api/v1/users', paged([{ ...PROFILE, role: 'CLIENT', cpf: null }]))
      .on(
        CREATE,
        problem(422, 'Dados inválidos', { errors: [{ path: 'customerId', message: 'Escolha o cliente.' }] }),
        {
          status: 201,
          body: serviceRequest(),
        },
      );
    const page = await mountSuspended(RequestFormPage, { route: '/agendar', attachTo: document.body });
    await settle();
    expect(stepTitle()).toBe('Para qual cliente é a visita?');
    expect(text()).toContain('Passo 1 de 5');
    await next();
    expect(text()).toContain('Escolha o cliente.');
    await pickCarla();
    click('Trocar');
    await settle();
    await pickCarla();
    await next();
    await tapService(1);
    await fill('Aparelho', 'Geladeira');
    await fill('Problema', 'Porta não fecha direito.');
    await next();
    await addWindow();
    await next();
    expect(text()).toContain('Endereço do cadastro do cliente');
    expect(text()).toContain('Carla Cliente');
    click('Trocar endereço');
    await settle();
    click('Usar o do cadastro');
    await settle();
    submit('Enviar solicitação');
    await settle();
    expect(stepTitle()).toBe('Para qual cliente é a visita?');
    for (let step = 0; step < 4; step++) await next();
    submit('Enviar solicitação');
    await settle();
    expect((api.called(CREATE)[1]!.body as Record<string, unknown>).customerId).toBe(4);
    expect((api.called(CREATE)[1]!.body as Record<string, unknown>).address).toBeUndefined();
    expect(page.find('a[href="/solicitacoes/41"]').text()).toContain('Ver solicitação');
    expect(api.called('GET /api/v1/me')).toHaveLength(0);
  });
});

describe('visit request draft', () => {
  const tomorrow = availableDays()[0]!;
  const DRAFT = {
    serviceTypeId: '2',
    productKind: 'Geladeira duplex',
    brand: '',
    model: '',
    problem: 'Não gela embaixo desde ontem.',
    windows: [
      { day: tomorrow, period: 'MORNING' },
      { day: '2020-01-01', period: 'MORNING' },
    ],
    addressMode: 'other',
  };

  it('brings back what the customer typed before the reload, without past days', async () => {
    useAuthStore().apply(session());
    localStorage.setItem(formDraftKey('agendar', 4), JSON.stringify(DRAFT));
    mockApi().on('GET /api/v1/service-types', { body: TYPES }).on('GET /api/v1/me', { body: PROFILE });
    await mountSuspended(RequestFormPage, { route: '/agendar', attachTo: document.body });
    await settle();
    expect(document.querySelector('[data-testid="draft-restored"]')!.textContent).toContain(
      'Continuamos de onde você parou',
    );
    expect(document.querySelector<HTMLInputElement>('input[value="2"]')!.checked).toBe(true);
    await next();
    expect(document.querySelector<HTMLInputElement>('#' + labelFor('Aparelho'))!.value).toBe(
      'Geladeira duplex',
    );
    await next();
    expect(document.querySelectorAll('[aria-label="Datas escolhidas"] li')).toHaveLength(1);
  });

  it('starts over from the first step when the customer discards the draft', async () => {
    useAuthStore().apply(session());
    localStorage.setItem(formDraftKey('agendar', 4), JSON.stringify(DRAFT));
    mockApi().on('GET /api/v1/service-types', { body: TYPES }).on('GET /api/v1/me', { body: PROFILE });
    await mountSuspended(RequestFormPage, { route: '/agendar', attachTo: document.body });
    await settle();
    await next();
    click('Descartar rascunho');
    await settle();
    expect(document.querySelector('[data-testid="draft-restored"]')).toBeNull();
    expect(stepTitle()).toBe('Qual serviço você precisa?');
    expect(document.querySelector<HTMLInputElement>('input[value="2"]')!.checked).toBe(false);
  });

  it('keeps the service of the link the customer followed over the one in the draft', async () => {
    useAuthStore().apply(session());
    localStorage.setItem(formDraftKey('agendar', 4), JSON.stringify({ ...DRAFT, addressMode: 'x' }));
    mockApi().on('GET /api/v1/service-types', { body: TYPES }).on('GET /api/v1/me', { body: PROFILE });
    await mountSuspended(RequestFormPage, { route: '/agendar?servico=1', attachTo: document.body });
    await settle();
    expect(document.querySelector<HTMLInputElement>('input[value="1"]')!.checked).toBe(true);
  });
});

function labelFor(label: string): string {
  return [...document.querySelectorAll('label')].find((item) => item.textContent?.trim().startsWith(label))!
    .htmlFor;
}
