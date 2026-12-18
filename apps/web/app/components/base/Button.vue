<script setup lang="ts">
import { NuxtLink } from '#components';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

const props = withDefaults(
  defineProps<{
    variant?: ButtonVariant;
    size?: ButtonSize;
    /** Internal route or external URL; renders a link instead of a button. */
    to?: string;
    type?: 'button' | 'submit' | 'reset';
    loading?: boolean;
    disabled?: boolean;
    block?: boolean;
  }>(),
  { variant: 'primary', size: 'md', to: undefined, type: 'button' },
);

// Flat fills: elevation is reserved for menus, toasts and dialogs (docs/DESIGN.md, "Elevação").
const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-on-primary hover:bg-primary-hover',
  secondary: 'border border-border bg-transparent text-link hover:border-primary hover:bg-info-soft',
  ghost: 'text-link hover:bg-info-soft',
  danger: 'bg-danger text-on-danger hover:brightness-110',
};

// Small buttons keep a 44 px hit area through the ::after overlay (RNF-03) and grow to 40 px on touch screens.
const SIZES: Record<ButtonSize, string> = {
  sm: 'h-9 gap-1.5 px-3 text-sm pointer-coarse:h-10 after:absolute after:-inset-x-0 after:-inset-y-1',
  md: 'h-11 gap-2 px-5 text-[0.9375rem]',
  lg: 'h-13 gap-2.5 px-7 text-base',
};

const inactive = computed(() => props.disabled || props.loading);

const classes = computed(() => [
  'relative inline-flex shrink-0 select-none items-center justify-center rounded-md font-semibold whitespace-nowrap',
  'transition-[background-color,border-color,color,box-shadow,transform,filter] duration-150 ease-brand',
  'active:scale-[0.98] focus-visible:outline-offset-2',
  VARIANTS[props.variant],
  SIZES[props.size],
  props.block ? 'w-full' : '',
  inactive.value ? 'pointer-events-none opacity-60' : 'cursor-pointer',
]);
</script>

<template>
  <NuxtLink
    v-if="to"
    :to="to"
    :class="classes"
    :aria-disabled="inactive || undefined"
    :tabindex="inactive ? -1 : undefined"
  >
    <span v-if="$slots.icon" class="flex size-5 items-center justify-center" aria-hidden="true">
      <slot name="icon" />
    </span>
    <slot />
  </NuxtLink>
  <button v-else :type="type" :class="classes" :disabled="inactive" :aria-busy="loading || undefined">
    <!-- While loading the content turns transparent instead of leaving, so the button keeps its width and name. -->
    <span
      v-if="loading"
      class="absolute inset-0 flex items-center justify-center"
      data-testid="button-spinner"
    >
      <BaseSpinner class="size-5" />
    </span>
    <span class="inline-flex items-center gap-[inherit]" :class="{ 'opacity-0': loading }">
      <span v-if="$slots.icon" class="flex size-5 items-center justify-center" aria-hidden="true">
        <slot name="icon" />
      </span>
      <slot />
    </span>
  </button>
</template>
