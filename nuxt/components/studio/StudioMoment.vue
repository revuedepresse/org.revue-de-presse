<script setup lang="ts">
// A date and an hour on the person's own clock, as one moment.
import { computed, ref, useId, watch } from 'vue';
import { dayAndHourOf, daysOfReach, mayBeScheduled, momentOf } from '~/utils/studio';

const props = defineProps<{ zone: string; from?: number }>();
const emit = defineEmits<{ change: [moment: number | null] }>();
const { w, problem } = useStudio();

const start = props.from === undefined ? { day: '', hour: '' } : dayAndHourOf(props.from, props.zone);
const day = ref(start.day);
const hour = ref(start.hour);
const id = useId();
const reach = daysOfReach(Date.now() / 1_000, props.zone);

const moment = computed(() => momentOf(day.value, hour.value, props.zone));
const fault = computed(() => {
  if (day.value === '' || hour.value === '') return null;
  if (moment.value === null) return w('skippedHour');

  return mayBeScheduled(moment.value, Date.now() / 1_000) ? null : problem('bad-time');
});
watch([moment, fault], () => emit('change', fault.value === null ? moment.value : null), { immediate: true });
</script>

<template>
  <div class="studio-moment">
    <label>{{ w('date') }} <input v-model="day" type="date" required :min="reach.min" :max="reach.max" :aria-describedby="id" /></label>
    <label>{{ w('hour') }} <input v-model="hour" type="time" required :aria-describedby="id" /></label>
    <p :id="id" class="studio-hint">{{ w('zone', { zone }) }}</p>
    <p v-if="fault" class="studio-problem" role="alert">{{ fault }}</p>
  </div>
</template>
