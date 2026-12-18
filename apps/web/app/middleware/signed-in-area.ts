/**
 * For pages open to visitors that also belong to the signed in area, like the cart: visitors see the public
 * site, while a signed in person keeps the area shell (sidebar or bottom bar) instead of switching to the
 * storefront header and footer. Waits for the session restored by plugins/session.client.ts.
 */
export default defineNuxtRouteMiddleware(async () => {
  const auth = useAuthStore();
  await auth.restore({ onlyWithHint: true });
  if (auth.signedIn) setPageLayout('area');
});
