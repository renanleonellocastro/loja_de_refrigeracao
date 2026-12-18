import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import {
  AirVent,
  Cog,
  GlassWater,
  Inbox,
  Package,
  Refrigerator,
  Snowflake,
  Store,
  WashingMachine,
} from 'lucide-vue-next';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { h } from 'vue';
import BaseFilterBar from '~/components/base/FilterBar.vue';
import BaseSelect from '~/components/base/Select.vue';
import DesignPatterns from '~/components/design/Patterns.vue';
import BaseListGroup from '~/components/base/ListGroup.vue';
import BaseListRow from '~/components/base/ListRow.vue';
import BasePageHeader from '~/components/base/PageHeader.vue';
import BaseSegmented from '~/components/base/Segmented.vue';
import BaseStatTile from '~/components/base/StatTile.vue';
import BaseStickyBar from '~/components/base/StickyBar.vue';
import ProductsPlaceholder from '~/components/products/Placeholder.vue';
import { placeholderIcon } from '~/utils/product-placeholder';

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

/** A matchMedia stub whose "wide" answer can be flipped to fire the change listener. */
function stubWideScreen(matches: boolean) {
  const listeners = new Set<(event: { matches: boolean }) => void>();
  const query = {
    matches,
    addEventListener: (_type: string, listener: (event: { matches: boolean }) => void) =>
      listeners.add(listener),
    removeEventListener: vi.fn((_type: string, listener: (event: { matches: boolean }) => void) =>
      listeners.delete(listener),
    ),
  };
  vi.stubGlobal('matchMedia', () => query);
  return { query, change: (wide: boolean) => listeners.forEach((listener) => listener({ matches: wide })) };
}

describe('BasePageHeader', () => {
  it('shows back link, title, status, description, action and overflow menu', async () => {
    const wrapper = await mountSuspended(BasePageHeader, {
      props: {
        title: 'Pedido RC-000123',
        description: 'Feito hoje',
        backTo: '/pedidos',
        backLabel: 'Pedidos',
        menu: [{ label: 'Imprimir etiqueta' }],
      },
      slots: { status: () => h('span', 'Em análise'), action: () => h('button', 'Separar pedido') },
    });
    expect(wrapper.get('h1').text()).toBe('Pedido RC-000123');
    expect(wrapper.get('a').attributes('href')).toBe('/pedidos');
    expect(wrapper.get('a').text()).toBe('Pedidos');
    expect(wrapper.text()).toContain('Em análise');
    expect(wrapper.text()).toContain('Feito hoje');
    expect(wrapper.find('button[aria-label="Mais ações"]').exists()).toBe(true);
  });

  it('renders only the title by default and takes another heading level', async () => {
    const wrapper = await mountSuspended(BasePageHeader, { props: { title: 'Pedidos', headingLevel: 3 } });
    expect(wrapper.get('h3').text()).toBe('Pedidos');
    expect(wrapper.find('a').exists()).toBe(false);
    expect(wrapper.find('p').exists()).toBe(false);
    expect(wrapper.find('button').exists()).toBe(false);
    const described = await mountSuspended(BasePageHeader, {
      props: { title: 'Pedidos' },
      slots: { description: () => 'Texto do slot' },
    });
    expect(described.get('p').text()).toBe('Texto do slot');
  });
});

describe('BaseFilterBar', () => {
  it('shows the filters inline on wide screens and emits the search', async () => {
    const screen = stubWideScreen(true);
    const wrapper = await mountSuspended(BaseFilterBar, {
      props: { search: '', 'onUpdate:search': (value: string) => wrapper.setProps({ search: value }) },
      slots: { filters: () => h('label', 'Condição') },
    });
    await flushPromises();
    expect(wrapper.get('[role="search"]').exists()).toBe(true);
    expect(wrapper.text()).toContain('Condição');
    await wrapper.get('input').setValue('geladeira');
    await wrapper.get('form').trigger('submit');
    expect(wrapper.emitted('search')).toEqual([['geladeira']]);
    wrapper.unmount();
    expect(screen.query.removeEventListener).toHaveBeenCalled();
  });

  it('moves the filters into a sheet on phones with the active count', async () => {
    const screen = stubWideScreen(true);
    const wrapper = await mountSuspended(BaseFilterBar, {
      props: { activeCount: 2, searchLabel: 'Buscar produto' },
      slots: { filters: () => h('label', 'Condição') },
      attachTo: document.body,
    });
    await flushPromises();
    screen.change(false);
    await flushPromises();
    expect(wrapper.find('.md\\:flex').exists()).toBe(false);
    const open = wrapper.findAll('button').find((button) => button.text().startsWith('Filtros'))!;
    expect(open.text()).toContain('2 ativos');
    await open.trigger('click');
    await flushPromises();
    expect(document.body.textContent).toContain('Condição');
    const buttons = [...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')];
    buttons.find((button) => button.textContent?.includes('Limpar filtros'))!.click();
    expect(wrapper.emitted('clear')).toHaveLength(1);
    buttons.find((button) => button.textContent?.includes('Ver resultados'))!.click();
    await flushPromises();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    await open.trigger('click');
    await flushPromises();
    document.querySelector<HTMLButtonElement>('[role="dialog"] button[aria-label="Fechar"]')!.click();
    await flushPromises();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    await wrapper.setProps({ activeCount: 1 });
    expect(wrapper.text()).toContain('1 ativo');
    wrapper.unmount();
  });

  it('keeps only the filters button on phones when the list has no text search', async () => {
    const screen = stubWideScreen(false);
    const wrapper = await mountSuspended(BaseFilterBar, {
      props: { searchable: false },
      slots: { filters: () => h('label', 'Autor') },
    });
    await flushPromises();
    screen.change(false);
    await flushPromises();
    expect(wrapper.find('input').exists()).toBe(false);
    expect(wrapper.get('button').classes()).toContain('flex-1');
    expect(wrapper.get('.md\\:hidden').exists()).toBe(true);
    const withAction = await mountSuspended(BaseFilterBar, {
      props: { searchable: false },
      slots: { action: () => h('a', { href: '/novo' }, 'Novo') },
    });
    expect(withAction.get('a').element.parentElement!.className).not.toContain('md:hidden');
  });

  it('is only a search field without filters', async () => {
    stubWideScreen(false);
    const wrapper = await mountSuspended(BaseFilterBar, { props: { placeholder: 'Nome' } });
    await flushPromises();
    expect(wrapper.find('button').exists()).toBe(false);
    expect(wrapper.get('input').attributes('placeholder')).toBe('Nome');
    expect(wrapper.get('.sr-only').text()).toBe('Buscar');
    expect(wrapper.get('label').attributes('for')).toBe(wrapper.get('input').attributes('id'));
  });
});

describe('BaseListGroup and BaseListRow', () => {
  it('groups rows under a labeled list', async () => {
    const wrapper = await mountSuspended(BaseListGroup, {
      props: { label: 'Pedidos de hoje', headingLevel: 3 },
      slots: { default: () => h(BaseListRow, { title: 'RC-000123' }) },
    });
    const heading = wrapper.get('h3');
    expect(heading.text()).toBe('Pedidos de hoje');
    expect(wrapper.attributes('aria-labelledby')).toBe(heading.attributes('id'));
    expect(wrapper.get('ul').attributes('role')).toBe('list');
    const bare = await mountSuspended(BaseListGroup);
    expect(bare.find('h2').exists()).toBe(false);
    expect(bare.attributes('aria-labelledby')).toBeUndefined();
  });

  it('links the whole row with a chevron and shows meta and value', async () => {
    const wrapper = await mountSuspended(BaseListRow, {
      props: { title: 'RC-000122', meta: 'Filtro secador', value: 'R$ 459,90', to: '/pedidos/122' },
      slots: { leading: () => h('svg', { 'data-leading': '' }) },
    });
    const link = wrapper.get('a');
    expect(link.attributes('href')).toBe('/pedidos/122');
    expect(link.text()).toContain('Filtro secador');
    expect(wrapper.get('.rc-money').text()).toBe('R$ 459,90');
    expect(wrapper.find('[data-leading]').exists()).toBe(true);
    expect(wrapper.findAll('svg[aria-hidden="true"]')).toHaveLength(1);
  });

  it('renders a static row with custom meta and trailing slots', async () => {
    const wrapper = await mountSuspended(BaseListRow, {
      props: { title: 'Ana Lúcia' },
      slots: { meta: () => 'Cliente desde 2019', trailing: () => h('span', { 'data-badge': '' }, 'Ativo') },
    });
    expect(wrapper.find('a').exists()).toBe(false);
    expect(wrapper.text()).toContain('Cliente desde 2019');
    expect(wrapper.find('[data-badge]').exists()).toBe(true);
    const plain = await mountSuspended(BaseListRow, { props: { title: 'Só título' } });
    expect(plain.findAll('span')).toHaveLength(2);
    expect(plain.get('span span').classes()).toContain('truncate');
    const long = await mountSuspended(BaseListRow, {
      props: { title: 'Ar condicionado split inverter', wrap: true },
    });
    expect(long.get('span span').classes()).toContain('line-clamp-2');
  });
});

describe('BaseStatTile', () => {
  it('colors a value above zero and links to the list', async () => {
    const wrapper = await mountSuspended(BaseStatTile, {
      props: { label: 'Solicitações novas', value: 2, tone: 'warning', icon: Inbox, to: '/solicitacoes' },
    });
    expect(wrapper.get('a').attributes('href')).toBe('/solicitacoes');
    expect(wrapper.attributes('data-empty')).toBeUndefined();
    expect(wrapper.get('[aria-hidden="true"]').classes()).toContain('bg-warning-soft');
  });

  it('mutes a zero', async () => {
    for (const value of [0, '0']) {
      const wrapper = await mountSuspended(BaseStatTile, { props: { label: 'Pedidos', value, icon: Inbox } });
      expect(wrapper.element.tagName).toBe('DIV');
      expect(wrapper.attributes('data-empty')).toBe('true');
      expect(wrapper.get('[aria-hidden="true"]').classes()).toContain('bg-surface-sunken');
    }
    const plain = await mountSuspended(BaseStatTile, { props: { label: 'No mês', value: 'R$ 180,00' } });
    expect(plain.find('[aria-hidden="true"]').exists()).toBe(false);
    expect(plain.text()).toContain('R$ 180,00');
  });
});

describe('BaseStickyBar', () => {
  it('sits above the bottom bar with a summary', async () => {
    const wrapper = await mountSuspended(BaseStickyBar, {
      slots: { summary: () => 'R$ 1.249,70', default: () => h('button', 'Confirmar venda') },
    });
    expect(wrapper.classes().join(' ')).toContain('--rc-bottom-nav-h');
    expect(wrapper.text()).toContain('R$ 1.249,70');
  });

  it('sits at the bottom edge and stretches the action without a summary', async () => {
    const wrapper = await mountSuspended(BaseStickyBar, {
      props: { aboveNav: false },
      slots: { default: () => h('button', 'Continuar') },
    });
    expect(wrapper.classes()).toContain('bottom-0');
    expect(wrapper.get('button').element.parentElement!.className).toContain('flex-1');
  });
});

describe('BaseSegmented', () => {
  const options = [
    { value: 'analise', label: 'Em análise', count: 3 },
    { value: 'todos', label: 'Todos' },
  ];

  it('starts on the first option and changes the choice', async () => {
    const wrapper = await mountSuspended(BaseSegmented, {
      props: { options, label: 'Pedidos por estado' },
    });
    expect(wrapper.attributes('aria-label')).toBe('Pedidos por estado');
    const radios = wrapper.findAll('[role="radio"]');
    expect(radios[0]!.attributes('aria-checked')).toBe('true');
    expect(radios[0]!.text()).toContain('3');
    await radios[1]!.trigger('click');
    expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual(['todos']);
  });

  it('keeps a given choice', async () => {
    const wrapper = await mountSuspended(BaseSegmented, {
      props: { options, label: 'Estado', modelValue: 'todos' },
    });
    expect(wrapper.findAll('[role="radio"]')[1]!.attributes('aria-checked')).toBe('true');
  });
});

describe('ProductsPlaceholder', () => {
  it('names the product for screen readers or hides itself when decorative', async () => {
    const named = await mountSuspended(ProductsPlaceholder, {
      props: { alt: 'Freezer', categoryName: 'Freezers' },
    });
    expect(named.attributes('role')).toBe('img');
    expect(named.attributes('aria-label')).toBe('Freezer, sem foto');
    const decorative = await mountSuspended(ProductsPlaceholder, { props: { alt: '' } });
    expect(decorative.attributes('aria-hidden')).toBe('true');
  });

  it('picks the icon from the category name', () => {
    expect(placeholderIcon('Geladeiras e refrigeradores')).toBe(Refrigerator);
    expect(placeholderIcon('Refrigerador')).toBe(Refrigerator);
    expect(placeholderIcon('Freezers')).toBe(Snowflake);
    expect(placeholderIcon('Ar condicionado')).toBe(AirVent);
    expect(placeholderIcon('Lavadoras de roupa')).toBe(WashingMachine);
    expect(placeholderIcon('Bebedouros e purificadores')).toBe(GlassWater);
    expect(placeholderIcon('Refrigeração comercial')).toBe(Store);
    expect(placeholderIcon('Peças e acessórios')).toBe(Cog);
    expect(placeholderIcon('Outros')).toBe(Package);
    expect(placeholderIcon(null)).toBe(Package);
    expect(placeholderIcon()).toBe(Package);
  });
});

describe('DesignPatterns', () => {
  it('counts the active filter and clears it', async () => {
    stubWideScreen(true);
    const wrapper = await mountSuspended(DesignPatterns);
    await flushPromises();
    const bar = wrapper.findComponent(BaseFilterBar);
    bar.vm.$emit('update:search', 'filtro');
    wrapper.findComponent(BaseSelect).vm.$emit('update:modelValue', 'NEW');
    await flushPromises();
    expect(bar.props('activeCount')).toBe(1);
    expect(bar.props('search')).toBe('filtro');
    bar.vm.$emit('clear');
    await flushPromises();
    expect(bar.props('activeCount')).toBe(0);
    const segmented = wrapper.findComponent(BaseSegmented);
    segmented.vm.$emit('update:modelValue', 'todos');
    await flushPromises();
    expect(segmented.props('modelValue')).toBe('todos');
  });
});
