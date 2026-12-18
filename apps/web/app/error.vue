<script setup lang="ts">
import type { NuxtError } from '#app';

const props = defineProps<{ error: NuxtError }>();

const online = useOnline();
const route = useRoute();
const auth = useAuthStore();

/** The signed in area shell only makes sense with a person; a visitor sees the error inside the public site. */
const layout = computed(() => (auth.signedIn ? undefined : 'default'));

const kind = computed(() => errorKindFor(props.error.statusCode, online.value));

useHead({ title: computed(() => `Erro ${props.error.statusCode} | Refrigeração Castro`) });

function retry(): void {
  void clearError({ redirect: route.fullPath });
}
</script>

<template>
  <NuxtLayout :name="layout">
    <ErrorState :kind="kind" :status-code="error.statusCode" @retry="retry" />
  </NuxtLayout>
</template>
