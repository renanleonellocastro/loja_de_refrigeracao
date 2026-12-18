<script setup lang="ts">
import {
  CalendarDays,
  ClipboardList,
  Inbox,
  Package,
  PackageCheck,
  Printer,
  Wallet,
  XCircle,
} from 'lucide-vue-next';

/** Screen patterns of the living guide: page header, filters, grouped rows, stat tiles and sticky bar. */
const search = ref('');
const condition = ref<string | undefined>(undefined);
const view = ref('analise');

const VIEWS: TabItem[] = [
  { value: 'analise', label: 'Em análise', count: 3 },
  { value: 'retirada', label: 'Para retirada', count: 1 },
  { value: 'todos', label: 'Todos' },
];
const CONDITIONS: SelectOption[] = [
  { value: 'NEW', label: 'Novo' },
  { value: 'USED', label: 'Usado' },
];
const HEADER_MENU: MenuAction[] = [
  { label: 'Imprimir etiqueta', icon: Printer, to: '/design' },
  { label: 'Cancelar pedido', icon: XCircle, danger: true, separated: true },
];
</script>

<template>
  <DesignSection
    id="padroes"
    title="Padrões de tela"
    description="Peças que montam as telas: um título por página, filtros compactos, linhas agrupadas em vez de um card por item e a ação principal sempre ao alcance."
  >
    <DesignExample
      title="Cabeçalho de página"
      note="Voltar, título, estado, uma ação principal e o resto no menu."
    >
      <BasePageHeader
        title="Pedido RC-000123"
        description="Feito em 03/10/2026 por Maria Aparecida"
        back-to="/design"
        back-label="Pedidos"
        :menu="HEADER_MENU"
        :heading-level="4"
      >
        <template #status><BaseStatusBadge kind="order" status="PENDING_REVIEW" size="sm" /></template>
        <template #action><BaseButton size="sm">Separar pedido</BaseButton></template>
      </BasePageHeader>
    </DesignExample>

    <DesignExample title="Busca e filtros" note="No celular os filtros abrem numa folha que sobe de baixo.">
      <div class="flex flex-col gap-4">
        <BaseFilterBar
          v-model:search="search"
          search-label="Buscar produto"
          placeholder="Nome, marca ou código"
          :active-count="condition ? 1 : 0"
          @clear="condition = undefined"
        >
          <template #filters>
            <div class="w-full md:w-64">
              <BaseSelect v-model="condition" label="Condição" :options="CONDITIONS" />
            </div>
          </template>
        </BaseFilterBar>
        <BaseSegmented v-model="view" :options="VIEWS" label="Pedidos por estado" />
      </div>
    </DesignExample>

    <DesignExample
      title="Linhas agrupadas"
      note="Ícone ou foto, título, uma linha de detalhe e o valor à direita."
    >
      <BaseListGroup label="Pedidos de hoje" :heading-level="4">
        <BaseListRow title="RC-000123 · Maria Aparecida" meta="Geladeira Consul 340L" to="/design">
          <template #leading><Package /></template>
          <template #trailing><BaseStatusBadge kind="order" status="PENDING_REVIEW" size="sm" /></template>
        </BaseListRow>
        <BaseListRow title="RC-000122 · João Batista" meta="Filtro secador" value="R$ 459,90" to="/design">
          <template #leading><PackageCheck /></template>
        </BaseListRow>
        <BaseListRow title="Ana Lúcia" meta="Cliente desde 2019" value="R$ 125,00" />
      </BaseListGroup>
    </DesignExample>

    <DesignExample title="Indicadores" note="Zero fica apagado; o que pede atenção ganha cor.">
      <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <BaseStatTile label="Solicitações novas" :value="2" tone="warning" :icon="Inbox" to="/design" />
        <BaseStatTile label="Pedidos em análise" :value="0" :icon="ClipboardList" />
        <BaseStatTile label="Visitas hoje" :value="3" tone="progress" :icon="CalendarDays" />
        <BaseStatTile label="Aprovado no mês" value="R$ 180,00" tone="success" :icon="Wallet" />
      </div>
    </DesignExample>

    <DesignExample
      title="Barra de ação fixa"
      note="No celular fica presa embaixo, acima da barra de navegação."
    >
      <!-- The transform makes this box the containing block, so the fixed bar stays inside the example. -->
      <div class="relative h-32 overflow-hidden rounded-md bg-bg [transform:translateZ(0)] md:h-auto md:p-4">
        <BaseStickyBar :above-nav="false">
          <template #summary>
            <p class="text-sm text-text-muted">3 itens</p>
            <p class="rc-money font-semibold text-text">R$ 1.249,70</p>
          </template>
          <BaseButton>Confirmar venda</BaseButton>
        </BaseStickyBar>
      </div>
    </DesignExample>

    <div class="grid grid-cols-1 gap-6 md:grid-cols-2 [&>*]:min-w-0">
      <DesignExample
        title="Esqueletos prontos"
        note="Lista, detalhe e indicadores; aparecem só depois de 300 ms."
      >
        <div class="flex flex-col gap-5">
          <BaseSkeleton preset="stats" />
          <BaseSkeleton preset="list" :rows="2" />
          <BaseSkeleton preset="detail" :rows="1" />
        </div>
      </DesignExample>
      <DesignExample title="Vazio com ícone e próximo item">
        <BaseEmptyState
          title="Dia livre"
          text="Nenhuma visita marcada para hoje."
          :icon="CalendarDays"
          :heading-level="4"
        >
          <template #next>
            <BaseListGroup>
              <BaseListRow
                title="Próxima visita: domingo, 20/12"
                meta="Rua Doutor Ulhôa Cintra, 91"
                to="/design"
              />
            </BaseListGroup>
          </template>
          <template #action><BaseButton size="sm" variant="secondary">Ver agenda</BaseButton></template>
        </BaseEmptyState>
      </DesignExample>
    </div>

    <DesignExample
      title="Produto sem foto"
      note="Ícone da categoria sobre a superfície rebaixada, nos dois temas."
    >
      <div class="grid grid-cols-3 gap-3 sm:grid-cols-6">
        <div
          v-for="category in [
            'Geladeiras',
            'Freezers',
            'Ar condicionado',
            'Lavadoras',
            'Bebedouros',
            'Peças',
          ]"
          :key="category"
          class="aspect-square overflow-hidden rounded-md"
        >
          <ProductsPlaceholder :alt="category" :category-name="category" />
        </div>
      </div>
    </DesignExample>
  </DesignSection>
</template>
