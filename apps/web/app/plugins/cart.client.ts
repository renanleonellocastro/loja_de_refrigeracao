/**
 * Keeps the cart in step with the session: the visitor cart once the first page finished hydrating (so the badge
 * and the product page buttons do not break hydration), the account cart after signing in (merging the visitor
 * cart) and back again after signing out. app:mounted is too early: pages that await data still hydrate inside
 * Suspense after it, so the cart waits for the first app:suspense:resolve, which also fires on later navigations.
 */
export default defineNuxtPlugin((nuxtApp) => {
  let watching = false;
  nuxtApp.hook('app:suspense:resolve', () => {
    if (watching) return;
    watching = true;
    followSession();
  });
});

function followSession(): void {
  const cart = useCartStore();
  const auth = useAuthStore();
  watch(
    () => auth.signedIn,
    (signedIn) => {
      if (signedIn) void cart.syncAfterSignIn();
      else cart.switchToGuest();
    },
    { immediate: true },
  );
}
