<script setup lang="ts">
import { PackagePlus } from 'lucide-vue-next';
import { CONDITION_LABELS } from '~/utils/catalog';
import { formatMoney } from '~/utils/masks';

/** UCs Listar e Buscar Produtos da equipe (RF-12): search, filters, archived products and low stock. */
definePageMeta({ layout: 'area', permission: 'products.manage', title: 'Produtos' });
useHead({ title: 'Produtos | Refrigeração Castro' });

const api = useApi();

const query = ref('');
const categoryId = ref('');
const condition = ref('');
const onlyAvailable = ref(false);
const includeArchived = ref(false);
const categories = ref<Category[]>([]);
const searched = ref(false);

const categoryOptions = computed<SelectOption[]>(() => [
  { value: '', label: 'Todas as categorias' },
  ...categories.value.map((category) => ({ value: String(category.id), label: category.name })),
]);
const conditionOptions: SelectOption[] = [{ value: '', label: 'Novos e usados' }, ...CONDITION_OPTIONS];

const columns: TableColumn[] = [
  { key: 'name', label: 'Produto' },
  { key: 'categoryName', label: 'Categoria', priority: 'low', phone: 'hidden' },
  { key: 'condition', label: 'Condição', priority: 'low', phone: 'hidden' },
  { key: 'priceCents', label: 'Preço', align: 'end', phone: 'trailing' },
  { key: 'stockAvailable', label: 'Estoque', align: 'end', phone: 'hidden' },
];

/** Filters other than the text search, for the count on the phone "Filtros" button. */
const activeFilters = computed(
  () =>
    [categoryId.value, condition.value, onlyAvailable.value, includeArchived.value].filter(Boolean).length,
);

function filterQuery(current: number) {
  const text = query.value.trim();
  const sort: 'relevance' | 'name' = text ? 'relevance' : 'name';
  return {
    q: text || undefined,
    categoryId: categoryId.value ? Number(categoryId.value) : undefined,
    condition: (condition.value || undefined) as Condition | undefined,
    available: onlyAvailable.value ? ('true' as const) : undefined,
    includeArchived: includeArchived.value ? ('true' as const) : undefined,
    sort,
    page: current,
    pageSize: PRODUCTS_PAGE_SIZE,
  };
}

/** Archived products are a view, not a search: they alone keep the "no products yet" message. */
function hasSearchFilters(): boolean {
  return Boolean(query.value.trim() || categoryId.value || condition.value || onlyAvailable.value);
}

async function fetchProducts(current: number) {
  const result = await unwrap(api.GET('/api/v1/products', { params: { query: filterQuery(current) } }));
  searched.value = hasSearchFilters();
  return result;
}

const { page, rows, total, pages, loading, failed, load, restart } = usePagedList(
  fetchProducts,
  PRODUCTS_PAGE_SIZE,
);

let timer: ReturnType<typeof setTimeout> | undefined;
watch(query, () => {
  clearTimeout(timer);
  timer = setTimeout(restart, SEARCH_DEBOUNCE_MS);
});
watch([categoryId, condition, onlyAvailable, includeArchived], restart);
onBeforeUnmount(() => clearTimeout(timer));

onMounted(async () => {
  void load();
  try {
    categories.value = await unwrap(api.GET('/api/v1/categories'));
  } catch {
    // The list still works without the category filter.
  }
});

function clearFilters(): void {
  query.value = '';
  categoryId.value = '';
  condition.value = '';
  onlyAvailable.value = false;
}

function clearSheetFilters(): void {
  clearFilters();
  includeArchived.value = false;
}
</script>

<template>
  <div class="mx-auto flex max-w-6xl flex-col gap-5">
    <div class="flex items-start gap-2">
      <BaseFilterBar
        v-model:search="query"
        class="min-w-0 flex-1"
        search-label="Buscar produtos"
        placeholder="Nome, marca ou modelo"
        :active-count="activeFilters"
        @clear="clearSheetFilters"
      >
        <template #filters>
          <FormSelect v-model="categoryId" class="md:w-56" label="Categoria" :options="categoryOptions" />
          <FormSelect v-model="condition" class="md:w-44" label="Condição" :options="conditionOptions" />
          <BaseSwitch v-model="onlyAvailable" label="Só com estoque" />
          <BaseSwitch v-model="includeArchived" label="Mostrar arquivados" />
        </template>
      </BaseFilterBar>
      <BaseButton to="/produtos/gerenciar/novo" aria-label="Cadastrar produto">
        <PackagePlus class="size-5" aria-hidden="true" />
        <span class="hidden sm:inline">Cadastrar produto</span>
      </BaseButton>
    </div>

    <p class="sr-only" role="status">
      {{ loading ? 'Carregando produtos…' : `${total} produtos encontrados` }}
    </p>

    <ErrorState v-if="failed" kind="server" :heading-level="2" @retry="load" />

    <BaseResponsiveTable
      v-else
      :columns="columns"
      :rows="rows"
      row-key="id"
      caption="Lista de produtos"
      :loading="loading"
      linked
    >
      <template #cell-name="{ row }">
        <span class="flex items-center gap-3">
          <span class="size-10 shrink-0 overflow-hidden rounded-md bg-surface-sunken md:size-12">
            <CatalogProductImage :image="row.cover" alt="" sizes="48px" :category-name="row.categoryName" />
          </span>
          <span class="flex min-w-0 flex-col gap-1">
            <NuxtLink
              :to="`/produtos/gerenciar/${row.id}`"
              class="font-semibold text-text underline-offset-4 hover:underline"
              >{{ row.name }}</NuxtLink
            >
            <ProductsBadges :product="row" />
            <span
              class="text-sm font-normal md:hidden"
              :class="row.lowStock ? 'text-on-warning-soft' : 'text-text-muted'"
              >Estoque: {{ row.stockAvailable }}</span
            >
          </span>
        </span>
      </template>
      <template #cell-condition="{ row }">{{ CONDITION_LABELS[row.condition] }}</template>
      <template #cell-priceCents="{ row }"
        ><span class="rc-money">{{ formatMoney(row.priceCents) }}</span></template
      >
      <template #cell-stockAvailable="{ row }">
        <span :class="row.lowStock ? 'font-semibold text-on-warning-soft' : ''">{{
          row.stockAvailable
        }}</span>
      </template>
      <template #empty>
        <BaseEmptyState
          v-if="searched"
          title="Nenhum produto com esses filtros"
          text="Confira a grafia ou limpe os filtros para ver tudo."
        >
          <template #action>
            <BaseButton variant="secondary" @click="clearFilters">Limpar filtros</BaseButton>
          </template>
        </BaseEmptyState>
        <BaseEmptyState
          v-else
          title="Nenhum produto cadastrado"
          text="Cadastre o primeiro produto e ele aparece no catálogo da loja na hora."
        >
          <template #action>
            <BaseButton to="/produtos/gerenciar/novo">Cadastrar produto</BaseButton>
          </template>
        </BaseEmptyState>
      </template>
    </BaseResponsiveTable>

    <BasePagination v-if="!failed" v-model:page="page" :total="pages" label="Páginas de produtos" />
  </div>
</template>
