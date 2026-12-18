import type { Ref } from 'vue';
import { holdWhile, runOrToast } from '~/composables/useScreenAction';

type StockProblem = { productId: number; requested: number; available: number };
type CartStore = ReturnType<typeof useCartStore>;

const INSUFFICIENT_STOCK = 'insufficient-stock';

/**
 * Places the order of the account cart (RF-22, D2), which reserves the stock. The Idempotency-Key makes a retry
 * after a dropped connection safe; a 409 lists the items without stock, and each one stays marked until its
 * quantity fits what is left.
 */
class CheckoutDesk {
  readonly notes = ref('');
  readonly placing = ref(false);
  /** Available quantity of each item refused by the last attempt. */
  readonly shortages: Ref<Record<number, number>> = ref({});
  private idempotencyKey = crypto.randomUUID();
  private readonly api = useApi();
  private readonly cart: CartStore;

  constructor(cart: CartStore) {
    this.cart = cart;
  }

  /** Units left of an item that asks for more than the store has, or undefined when it fits. */
  shortageOf(line: CartLine): number | undefined {
    const reported = this.shortages.value[line.product.id];
    if (reported !== undefined && line.quantity > reported) return reported;
    return line.problem ? line.product.stockAvailable : undefined;
  }

  /** Takes the item out when nothing is left, otherwise lowers it to what is left. */
  async fix(line: CartLine, available: number): Promise<void> {
    if (available === 0) await this.cart.remove(line.product.id);
    else await this.cart.setQuantity(line.product, available);
  }

  /** No answer keeps the same key, so trying again cannot create a second order. */
  async place(): Promise<void> {
    this.shortages.value = {};
    await holdWhile(this.placing, true, false, () => runOrToast(() => this.sendOrder()));
  }

  private async sendOrder(): Promise<void> {
    const text = this.notes.value.trim();
    const result = await this.api.POST('/api/v1/orders', {
      body: text ? { notes: text } : {},
      headers: { 'Idempotency-Key': this.idempotencyKey },
    });
    if (result.data) return this.openOrder(result.data.id);
    // The API answered: this attempt is over, the next one is a new order request.
    this.idempotencyKey = crypto.randomUUID();
    await this.showRefusal(result.response.status, result.error);
  }

  private async openOrder(orderId: number): Promise<void> {
    this.cart.clearAfterOrder();
    await navigateTo(`/carrinho/pedido/${orderId}`);
  }

  private async showRefusal(status: number, problemBody: unknown): Promise<void> {
    const error = problemToError(status, problemBody);
    if (error.code === INSUFFICIENT_STOCK) await this.showShortages(problemBody);
    else useToast().error({ title: error.message });
  }

  /** Marks each refused item with the quantity left and reloads the cart with the current stock. */
  private async showShortages(problemBody: unknown): Promise<void> {
    const items = (problemBody as { items?: StockProblem[] }).items ?? [];
    this.shortages.value = Object.fromEntries(items.map((item) => [item.productId, item.available]));
    useToast().error({ title: 'Alguns itens não têm a quantidade pedida. Ajuste e tente de novo.' });
    await this.cart.load();
  }
}

/** UC Comprar Produto, closing the order right in the cart: notes, stock problems and "Confirmar pedido". */
export function useCheckout() {
  const cart = useCartStore();
  const desk = new CheckoutDesk(cart);
  const blocked = computed(() => cart.items.some((line) => desk.shortageOf(line) !== undefined));
  return { desk, blocked };
}
