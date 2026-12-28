// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import { mount } from '@vue/test-utils';
import { noticedWait } from '../../src/utils/noticed-wait';

const host = (source: { value: boolean }) =>
  defineComponent({
    setup() {
      const waiting = noticedWait(() => source.value);
      return () => h('p', waiting.value ? 'waiting' : 'nothing said');
    },
  });

describe('a wait is said only once a reader would notice it', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('says nothing about a wait too short to read', async () => {
    const asked = ref(true);
    const page = mount(host(asked));

    await vi.advanceTimersByTimeAsync(200);
    await page.vm.$nextTick();
    expect(page.text()).toBe('nothing said');

    asked.value = false;
    await vi.advanceTimersByTimeAsync(400);
    await page.vm.$nextTick();
    expect(page.text()).toBe('nothing said');
  });

  it('says it once the wait has run long enough to be read', async () => {
    const page = mount(host(ref(true)));

    await vi.advanceTimersByTimeAsync(400);
    await page.vm.$nextTick();
    expect(page.text()).toBe('waiting');
  });

  it('stops saying it the moment the answer arrives', async () => {
    const asked = ref(true);
    const page = mount(host(asked));
    await vi.advanceTimersByTimeAsync(400);
    await page.vm.$nextTick();

    asked.value = false;
    await page.vm.$nextTick();
    expect(page.text()).toBe('nothing said');
  });

  it('counts each wait from its own start', async () => {
    const asked = ref(true);
    const page = mount(host(asked));
    await vi.advanceTimersByTimeAsync(200);
    asked.value = false;
    await page.vm.$nextTick();
    asked.value = true;
    await page.vm.$nextTick();

    // 200ms of the first wait and 200ms of the second are not 400ms of one.
    await vi.advanceTimersByTimeAsync(200);
    await page.vm.$nextTick();
    expect(page.text()).toBe('nothing said');
  });
});
