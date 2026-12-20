/**
 * Dates of the holiday list (GET /api/v1/holidays, from today on) as YYYY-MM-DD, loaded once per page view.
 * When the API cannot answer the list is empty: the API still refuses a holiday when the request is sent.
 */
export function useHolidays(): ComputedRef<string[]> {
  const api = useApi();
  const { data } = useAsyncData('holidays', () => unwrap(api.GET('/api/v1/holidays')).catch(() => []));
  return computed(() => (data.value ?? []).map((holiday) => holiday.date));
}
