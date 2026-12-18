import {
  AirVent,
  Cog,
  GlassWater,
  Package,
  Refrigerator,
  Snowflake,
  Store,
  WashingMachine,
} from 'lucide-vue-next';
import type { Component } from 'vue';

/** Icon drawn on a product without a photo, picked from a word of its category name. */
const ICONS_BY_KEYWORD: ReadonlyArray<readonly [string, Component]> = [
  ['geladeira', Refrigerator],
  ['refrigerador', Refrigerator],
  ['freezer', Snowflake],
  ['ar condicionado', AirVent],
  ['lavadora', WashingMachine],
  ['bebedouro', GlassWater],
  ['comercial', Store],
  ['peça', Cog],
];

export function placeholderIcon(categoryName?: string | null): Component {
  const name = categoryName?.toLocaleLowerCase('pt-BR') ?? '';
  return ICONS_BY_KEYWORD.find(([keyword]) => name.includes(keyword))?.[1] ?? Package;
}
