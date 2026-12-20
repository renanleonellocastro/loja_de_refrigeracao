import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearNuxtData } from '#imports';
import WindowPicker from '~/components/service/WindowPicker.vue';
import { availableDays } from '~/utils/service-requests';
import { mockApi } from '../support/api';
import { storeData } from '../support/home';

const ALL_WEEK = Object.fromEntries(
  ['0', '1', '2', '3', '4', '5', '6'].map((day) => [day, { opens: '09:00', closes: '18:00' }]),
);

function weekdaysOffered(): number[] {
  const options = [...document.querySelectorAll<HTMLOptionElement>('select')[0]!.options];
  return [...new Set(options.map((option) => new Date(`${option.value}T12:00:00Z`).getUTCDay()))].sort();
}

afterEach(() => {
  clearNuxtData('store');
  clearNuxtData('holidays');
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('visit window picker', () => {
  it('offers only the weekdays the store opens, by the hours of the settings', async () => {
    mockApi().on('GET /api/v1/store', { body: storeData({ openingHours: { ...ALL_WEEK, 0: null } }) });
    await mountSuspended(WindowPicker, { props: { modelValue: [] }, attachTo: document.body });
    await flushPromises();
    expect(weekdaysOffered()).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('leaves out the days of the holiday list', async () => {
    const tomorrow = availableDays()[0]!;
    mockApi()
      .on('GET /api/v1/store', { body: storeData({ openingHours: ALL_WEEK }) })
      .on('GET /api/v1/holidays', { body: [{ id: 1, date: tomorrow, name: 'Feriado' }] });
    await mountSuspended(WindowPicker, { props: { modelValue: [] }, attachTo: document.body });
    await flushPromises();
    const offered = [...document.querySelectorAll<HTMLOptionElement>('select')[0]!.options].map(
      (o) => o.value,
    );
    expect(offered).not.toContain(tomorrow);
    expect(offered).toContain(availableDays()[1]);
  });

  it('closes weekends when the store hours cannot be loaded', async () => {
    mockApi().on('GET /api/v1/store', new Error('offline'));
    await mountSuspended(WindowPicker, { props: { modelValue: [] }, attachTo: document.body });
    await flushPromises();
    expect(weekdaysOffered()).toEqual([1, 2, 3, 4, 5]);
  });

  it('offers no day and cannot add when the store opens on no day', async () => {
    const closed = Object.fromEntries(Object.keys(ALL_WEEK).map((day) => [day, null]));
    mockApi().on('GET /api/v1/store', { body: storeData({ openingHours: closed }) });
    const wrapper = await mountSuspended(WindowPicker, {
      props: { modelValue: [] },
      attachTo: document.body,
    });
    await flushPromises();
    expect(document.querySelectorAll('select')[0]!.options).toHaveLength(0);
    expect(wrapper.find('button').attributes('disabled')).toBeDefined();
    // Opened again with the closed hours already loaded, the picker starts without a day.
    const again = await mountSuspended(WindowPicker, { props: { modelValue: [] } });
    expect(again.find('button').attributes('disabled')).toBeDefined();
  });
});
