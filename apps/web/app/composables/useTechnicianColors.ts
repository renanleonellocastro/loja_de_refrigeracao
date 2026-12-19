import { can, type Actor } from '@rc/contracts';
import { dayRange, storeDay, technicianColors, type Person } from '~/utils/agenda';

/** The technicians of the team; empty for technicians themselves or when the API cannot answer. */
async function fetchTechnicians(api: Api, actor: Actor): Promise<Person[]> {
  if (!can(actor, 'appointments.manage')) return [];
  const query = dayRange(storeDay());
  const result = await unwrap(api.GET('/api/v1/employees/availability', { params: { query } })).catch(
    () => [],
  );
  return result.map((item) => item.employee);
}

/**
 * The technicians of the team and the color of each one, so no two share a color (found in the QA pass).
 * Only management lists the team; technicians see their own visits, where the color is just a marker.
 */
export function useTechnicianColors() {
  const api = useApi();
  const actor = useCurrentActor();
  const technicians = ref<Person[]>([]);
  const colorOf = computed(() => technicianColors(technicians.value.map((person) => person.id)));
  onMounted(async () => {
    technicians.value = await fetchTechnicians(api, actor.value);
  });
  return { technicians, colorOf };
}
