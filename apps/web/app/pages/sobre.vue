<script setup lang="ts">
import { CalendarPlus, ReceiptText } from 'lucide-vue-next';
import { cityLine, FOUNDED_ON, streetLine, yearsInBusiness } from '~/utils/store';

/**
 * About the store (RF-37): the history of docs/LOJA.md with the photo of the three founders and the real
 * storefront photo.
 */
usePageSeo({
  title: 'Sobre a loja | Refrigeração Castro',
  description: `A Refrigeração Castro foi fundada em Mogi Mirim pelos três irmãos Castro em ${FOUNDED_ON.year}. Hoje a loja é de Eduardo Castro.`,
  path: '/sobre',
});

const store = useStoreInfo();

/** The approved montage of the three founders, left to right: Eduardo, Carlos and Marcos. */
const FOUNDERS_PHOTO = '/brand/irmaos-castro.jpg';
const FOUNDERS_WIDTHS = [640, 960, 1344];
const FOUNDERS_SIZES = '(max-width: 1023px) 100vw, 680px';
const FACADE_PHOTO = '/brand/fachada-foto.jpg';
const FACADE_WIDTHS = [640, 1280, 1920];
const FACADE_SIZES = '(max-width: 1023px) 100vw, 592px';

const FACTS = [
  { value: String(yearsInBusiness()), label: 'anos no mercado' },
  { value: '3', label: 'irmãos fundadores' },
  { value: '1', label: 'loja, em Mogi Mirim' },
];
</script>

<template>
  <div>
    <section class="rc-wall relative overflow-hidden">
      <FrostLines class="pointer-events-none absolute -right-24 bottom-4 w-[40rem] text-frost-300/30" />
      <div class="rc-container relative py-12 sm:py-16 lg:py-20">
        <p class="rc-eyebrow text-frost-200">Nossa história</p>
        <h1 class="rc-relief mt-3 text-4xl leading-tight font-extrabold sm:text-5xl">Sobre a loja</h1>
        <p class="mt-4 max-w-2xl text-lg text-castro-100">
          Uma loja de família que cuida do frio de Mogi Mirim desde {{ FOUNDED_ON.year }}.
        </p>
      </div>
    </section>

    <section class="rc-container flex flex-col gap-12 py-12 sm:py-16 lg:gap-20">
      <div class="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center lg:gap-12">
        <div class="flex flex-col gap-4 text-lg leading-relaxed text-text">
          <p class="rc-eyebrow text-link">Desde 29 de maio de {{ FOUNDED_ON.year }}</p>
          <h2 class="-mt-2 text-3xl font-extrabold">Feita pelos irmãos Castro</h2>
          <p>
            A Refrigeração Castro foi fundada em Mogi Mirim pelos três irmãos Castro em {{ FOUNDED_ON.year }}.
            Com o tempo, cada irmão seguiu com a sua própria refrigeração, de forma independente.
          </p>
        </div>
        <StorePhoto
          :src="FOUNDERS_PHOTO"
          alt="Da esquerda para a direita, os irmãos Eduardo, Carlos e Marcos Castro, abraçados e sorrindo em frente a uma porta azul"
          :caption="`Eduardo, Carlos e Marcos Castro, os três irmãos que fundaram a loja em ${FOUNDED_ON.year}.`"
          :width="1344"
          :height="756"
          :widths="FOUNDERS_WIDTHS"
          :sizes="FOUNDERS_SIZES"
        />
      </div>

      <div class="grid gap-8 lg:grid-cols-2 lg:items-center lg:gap-12">
        <div class="flex flex-col gap-4 text-lg leading-relaxed text-text lg:order-last">
          <p>
            Esta é a loja de <strong>Eduardo Castro</strong>, na {{ streetLine(store.address) }}, no
            {{ store.address.district }}. Ela não tem vínculo com as outras refrigerações da família: é aqui
            que você encontra o nosso balcão, a nossa oficina e a nossa equipe.
          </p>
          <p>
            Consertamos geladeiras, freezers, lavadoras e bebedouros, instalamos e cuidamos de ar condicionado
            e atendemos refrigeração comercial. Também vendemos eletrodomésticos novos e usados revisados.
          </p>
        </div>
        <StorePhoto
          :src="FACADE_PHOTO"
          alt="Fachada azul da Refrigeração Castro com o letreiro prateado"
          :caption="`A nossa fachada: ${streetLine(store.address)}, ${cityLine(store.address)}.`"
          :width="1920"
          :height="944"
          :widths="FACADE_WIDTHS"
          :sizes="FACADE_SIZES"
        />
      </div>
    </section>

    <section class="bg-surface-sunken py-12 sm:py-16" aria-labelledby="numeros-titulo">
      <div class="rc-container">
        <h2 id="numeros-titulo" class="sr-only">A Castro em números</h2>
        <dl class="grid gap-4 sm:grid-cols-3">
          <div
            v-for="fact in FACTS"
            :key="fact.label"
            class="flex flex-col rounded-lg border border-border bg-surface p-6 text-center"
          >
            <dt class="text-text-muted">{{ fact.label }}</dt>
            <dd class="order-first text-4xl font-extrabold text-link">{{ fact.value }}</dd>
          </div>
        </dl>
        <div class="mt-10 flex flex-wrap justify-center gap-3">
          <BaseButton to="/agendar">
            <CalendarPlus class="size-5" aria-hidden="true" />
            Agendar visita
          </BaseButton>
          <BaseButton to="/orcamento" variant="secondary">
            <ReceiptText class="size-5" aria-hidden="true" />
            Pedir orçamento
          </BaseButton>
        </div>
      </div>
    </section>
  </div>
</template>
