<script setup lang="ts">
import { ROLE_LABELS, type ApiSchemas } from '@rc/contracts';
import { BadgeCheck } from 'lucide-vue-next';
import { formatShortDate } from '~/utils/masks';

/** UCs Consultar e Editar Perfil, Alterar Senha, Exportar e Excluir (RF-03, RF-06, RF-10). */
definePageMeta({ layout: 'area', permission: 'profile.manage', title: 'Meu perfil' });
useHead({ title: 'Meu perfil | Refrigeração Castro' });

type Profile = ApiSchemas['UserDetail'];

const api = useApi();
const auth = useAuthStore();
const route = useRoute();
const router = useRouter();

const profile = ref<Profile | null>(null);
const failed = ref(false);

const tabs = computed<TabItem[]>(() => [
  { value: 'dados', label: 'Dados' },
  { value: 'endereco', label: 'Endereço' },
  { value: 'seguranca', label: 'Segurança' },
  // Only customers delete their own account; team accounts are removed by the super user.
  ...(auth.actor === 'CLIENT' ? [{ value: 'privacidade', label: 'Privacidade' }] : []),
]);

// The tab lives in the address (?aba=seguranca), so links and the back button land on it.
const tab = computed<string>({
  get: () => {
    const asked = route.query.aba;
    return tabs.value.some((item) => item.value === asked) ? (asked as string) : 'dados';
  },
  set: (value) =>
    void router.replace({ query: { ...route.query, aba: value === 'dados' ? undefined : value } }),
});

async function load(): Promise<void> {
  failed.value = false;
  try {
    profile.value = await unwrap(api.GET('/api/v1/me'));
  } catch {
    failed.value = true;
  }
}

function onSaved(next: Profile): void {
  profile.value = next;
  auth.updateUser({ name: next.name, email: next.email });
}

onMounted(load);
</script>

<template>
  <div class="mx-auto flex max-w-4xl flex-col gap-(--rc-section-gap)">
    <ErrorState v-if="failed" kind="server" :heading-level="2" @retry="load" />

    <template v-else-if="!profile">
      <div class="flex items-center gap-4" role="status">
        <span class="sr-only">Carregando seu perfil…</span>
        <BaseSkeleton class="size-16 rounded-full" />
        <div class="flex flex-1 flex-col gap-2">
          <BaseSkeleton class="h-6 w-48 rounded-sm" />
          <BaseSkeleton class="h-4 w-64 max-w-full rounded-sm" />
        </div>
      </div>
      <BaseSkeleton class="h-11 w-full rounded-md" />
      <BaseSkeleton class="h-80 w-full rounded-lg" />
    </template>

    <template v-else>
      <section class="flex items-center gap-4" aria-labelledby="perfil-nome">
        <BaseAvatar :name="profile.name" size="lg" class="size-16! text-xl!" />
        <div class="flex min-w-0 flex-1 flex-col gap-1">
          <h2 id="perfil-nome" class="truncate font-sans text-h2 font-semibold text-text">
            {{ profile.name }}
          </h2>
          <p class="truncate text-sm text-text-muted">{{ profile.email }}</p>
          <p class="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-text-muted">
            <span class="inline-flex items-center gap-1 font-semibold text-link">
              <BadgeCheck class="size-4" aria-hidden="true" />
              {{ ROLE_LABELS[profile.role] }}
            </span>
            <span>Conta criada em {{ formatShortDate(profile.createdAt) }}</span>
          </p>
        </div>
      </section>

      <div v-if="auth.actor === 'CLIENT'" class="grid items-start gap-4 xl:grid-cols-3">
        <ProfileRecentOrders />
        <ProfileRecentServiceRequests />
        <ProfileRecentQuotes />
      </div>

      <BaseTabs v-model="tab" :tabs="tabs" label="Seções do perfil">
        <template #dados><ProfileDataTab :profile="profile" @saved="onSaved" /></template>
        <template #endereco><ProfileAddressTab :profile="profile" @saved="onSaved" /></template>
        <template #seguranca><ProfileSecurityTab /></template>
        <template #privacidade><ProfilePrivacyTab /></template>
      </BaseTabs>
    </template>
  </div>
</template>
