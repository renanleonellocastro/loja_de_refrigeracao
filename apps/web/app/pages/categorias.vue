<script setup lang="ts">
import type { Component } from 'vue';
import { ArrowDown, ArrowUp, FolderPlus, MoreVertical, Pencil, Trash2 } from 'lucide-vue-next';
import { holdWhile, runOrToast } from '~/composables/useScreenAction';
import { countLabel } from '~/utils/catalog';
import { moveItem } from '~/utils/products';

/**
 * UCs Cadastrar, Renomear, Ordenar e Excluir Categoria (RF-15). A category in use is deleted only after
 * choosing where its products go (DELETE /categories/{id}?moveTo=).
 */
definePageMeta({ layout: 'area', permission: 'categories.manage', title: 'Categorias' });
useHead({ title: 'Categorias | Refrigeração Castro' });

const CATEGORY_IN_USE = 'category-in-use';

const api = useApi();
const toast = useToast();
const { confirm } = useConfirm();

const categories = ref<Category[]>([]);
const loading = ref(true);
const failed = ref(false);
const reordering = ref(false);

/** Category being created (null id) or renamed, or null when the dialog is closed. */
const editing = ref<{ id: number | null; name: string } | null>(null);
const dialogOpen = computed({
  get: () => editing.value !== null,
  // The dialog only writes false (closing); opening goes through startCreate and startRename.
  set: () => {
    editing.value = null;
  },
});
const form = useForm(
  { name: '' },
  {
    validate: (values): FieldErrors => {
      const name = values.name.trim();
      if (name.length < 2) return { name: 'Informe o nome, com pelo menos 2 letras.' };
      return name.length > 60 ? { name: 'Use até 60 letras no nome.' } : {};
    },
  },
);

const removing = ref<Category | null>(null);
const moveTo = ref('');
const moveError = ref('');
const deleting = ref(false);
const removeOpen = computed({
  get: () => removing.value !== null,
  set: () => {
    removing.value = null;
  },
});
const removeDescription = computed(() => {
  const count = removing.value?.productCount ?? 0;
  const owned =
    count > 0 ? `Ela tem ${countLabel(count, 'produto', 'produtos')}` : 'Ela tem produtos arquivados';
  return `${owned}. Escolha para onde eles vão antes de excluir.`;
});
const moveOptions = computed<SelectOption[]>(() =>
  categories.value
    .filter((category) => category.id !== removing.value?.id)
    .map((category) => ({ value: String(category.id), label: category.name })),
);

async function load(): Promise<void> {
  loading.value = true;
  failed.value = false;
  try {
    categories.value = await unwrap(api.GET('/api/v1/categories'));
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

function startCreate(): void {
  form.reset({ name: '' });
  editing.value = { id: null, name: '' };
}

function startRename(category: Category): void {
  form.reset({ name: category.name });
  editing.value = { id: category.id, name: category.name };
}

async function createCategory(body: { name: string }): Promise<void> {
  await unwrap(api.POST('/api/v1/categories', { body }));
  toast.success({ title: `Categoria ${body.name} criada.` });
}

async function renameCategory(id: number, body: { name: string }): Promise<void> {
  await unwrap(api.PATCH('/api/v1/categories/{id}', { params: { path: { id } }, body }));
  toast.success({ title: 'Categoria renomeada.' });
}

async function save(): Promise<void> {
  const target = editing.value!;
  const done = await form.submit((values) => {
    const body = { name: values.name.trim() };
    return target.id === null ? createCategory(body) : renameCategory(target.id, body);
  });
  if (!done) return;
  editing.value = null;
  await load();
}

async function saveOrder(ids: number[]): Promise<void> {
  categories.value = await unwrap(api.PUT('/api/v1/categories/order', { body: { ids } }));
}

async function move(index: number, to: number): Promise<void> {
  const ids = moveItem(categories.value, index, to).map((category) => category.id);
  await holdWhile(reordering, true, false, () => runOrToast(() => saveOrder(ids)));
}

function openMove(category: Category): void {
  moveTo.value = '';
  moveError.value = '';
  removing.value = category;
}

async function startRemove(category: Category): Promise<void> {
  if (category.productCount > 0) {
    openMove(category);
    return;
  }
  const confirmed = await confirm({
    title: `Excluir a categoria ${category.name}?`,
    description: 'Ela não tem produtos, então nada mais muda.',
    confirmLabel: 'Excluir categoria',
    danger: true,
  });
  if (confirmed) await remove(category, undefined);
}

async function deleteCategory(category: Category, target: number | undefined): Promise<void> {
  await unwrap(
    api.DELETE('/api/v1/categories/{id}', {
      params: { path: { id: category.id }, query: { moveTo: target } },
    }),
  );
  toast.success({ title: `Categoria ${category.name} excluída.` });
  await load();
}

/** Archived products are not counted but still belong to the category: ask where they go. */
function showRemovalFailure(category: Category, target: number | undefined, error: unknown): void {
  const failure = toApiError(error);
  if (failure.code === CATEGORY_IN_USE && target === undefined) openMove(category);
  else toast.error({ title: failure.message });
}

async function remove(category: Category, target: number | undefined): Promise<boolean> {
  return holdWhile(deleting, true, false, async () => {
    try {
      await deleteCategory(category, target);
      return true;
    } catch (error) {
      showRemovalFailure(category, target, error);
      return false;
    }
  });
}

async function confirmMove(): Promise<void> {
  if (!moveTo.value) {
    moveError.value = 'Escolha a categoria que recebe os produtos.';
    return;
  }
  if (await remove(removing.value!, Number(moveTo.value))) removing.value = null;
}

function moveAction(label: string, icon: Component, from: number, to: number): MenuAction {
  const outside = to < 0 || to >= categories.value.length;
  return { label, icon, disabled: outside || reordering.value, onSelect: () => void move(from, to) };
}

/** Move, rename and delete live in one menu per row, so long names keep the room. */
function actionsOf(category: Category, index: number): MenuAction[] {
  return [
    moveAction('Subir', ArrowUp, index, index - 1),
    moveAction('Descer', ArrowDown, index, index + 1),
    { label: 'Renomear', icon: Pencil, onSelect: () => startRename(category) },
    {
      label: 'Excluir',
      icon: Trash2,
      danger: true,
      separated: true,
      onSelect: () => void startRemove(category),
    },
  ];
}

onMounted(load);
</script>

<template>
  <div class="mx-auto flex max-w-3xl flex-col gap-5">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p class="text-text-muted">A ordem desta lista é a mesma dos filtros do catálogo.</p>
      <BaseButton @click="startCreate">
        <FolderPlus class="size-5" aria-hidden="true" />
        Nova categoria
      </BaseButton>
    </div>

    <ErrorState v-if="failed" kind="server" :heading-level="2" @retry="load" />
    <div v-else-if="loading" role="status">
      <span class="sr-only">Carregando categorias…</span>
      <BaseSkeleton preset="list" :rows="4" />
    </div>
    <BaseEmptyState
      v-else-if="categories.length === 0"
      title="Nenhuma categoria ainda"
      text="Crie as categorias para organizar o catálogo, como Compressores ou Gás refrigerante."
    />
    <ol
      v-else
      class="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface"
      aria-label="Categorias em ordem"
    >
      <li
        v-for="(category, index) in categories"
        :key="category.id"
        class="flex min-h-(--rc-row-min) items-center gap-3 py-2 pr-2 pl-4"
      >
        <span class="w-6 text-center text-sm font-semibold text-text-muted tabular-nums">{{
          index + 1
        }}</span>
        <div class="min-w-0 flex-1">
          <p class="font-medium break-words text-text">{{ category.name }}</p>
          <p class="text-sm text-text-muted">
            {{ countLabel(category.productCount, 'produto', 'produtos') }}
          </p>
        </div>
        <BaseMenu :items="actionsOf(category, index)" :heading="category.name">
          <template #trigger>
            <BaseIconButton :label="`Ações de ${category.name}`" size="sm">
              <MoreVertical class="size-5" aria-hidden="true" />
            </BaseIconButton>
          </template>
        </BaseMenu>
      </li>
    </ol>

    <BaseDialog
      v-model:open="dialogOpen"
      :title="editing?.id ? `Renomear ${editing.name}` : 'Nova categoria'"
      size="sm"
    >
      <form id="category-form" novalidate @submit.prevent="save">
        <BaseTextField
          v-model="form.values.name"
          label="Nome da categoria"
          :error="form.error('name')"
          required
        />
      </form>
      <template #footer>
        <BaseButton variant="secondary" @click="dialogOpen = false">Cancelar</BaseButton>
        <BaseButton type="submit" form="category-form" :loading="form.pending.value">
          {{ editing?.id ? 'Salvar nome' : 'Criar categoria' }}
        </BaseButton>
      </template>
    </BaseDialog>

    <BaseDialog
      v-model:open="removeOpen"
      :title="`Excluir a categoria ${removing?.name ?? ''}?`"
      :description="removeDescription"
      size="sm"
    >
      <FormSelect
        v-model="moveTo"
        label="Mover produtos para"
        placeholder="Escolha a categoria"
        :options="moveOptions"
        :error="moveError"
        required
      />
      <template #footer>
        <BaseButton variant="secondary" @click="removeOpen = false">Cancelar</BaseButton>
        <BaseButton variant="danger" :loading="deleting" @click="confirmMove">Mover e excluir</BaseButton>
      </template>
    </BaseDialog>
  </div>
</template>
