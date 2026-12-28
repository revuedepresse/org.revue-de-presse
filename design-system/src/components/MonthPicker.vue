<template>
  <ul
    class="rdp-month-picker"
    role="listbox"
    :aria-label="
      t('calendar.heading.year', {
        year: year,
      })
    "
  >
    <template :key="index" v-for="(name, index) in months">
      <li
        role="option"
        :aria-selected="index === selectedMonth ? 'true' : 'false'"
        :aria-disabled="isDisabled(index) ? 'true' : undefined"
        :data-future="isDisabled(index) ? 'true' : undefined"
        :class="`rdp-month-picker__item${
          index === selectedMonth ? ' rdp-month-picker__item--selected' : ''
        }`"
        @click="
          async (event) => {
            if (!isDisabled(index)) onSelect?.(index);
          }
        "
      >
        {{ name }}
      </li> </template
    >
  </ul>
</template>

<script setup lang="ts">
import { computed } from "vue";

import { t, getLocale } from "../utils/i18n";
import { localizedMonthLong } from "../utils/intl";
import type { Locale } from "../utils/i18n";

type MonthPickerProps = {
  year: number;
  selectedMonth: number; // 0..11
  minDate?: Date;
  locale?: Locale;
  onSelect?: (monthIndex: number) => void;
  // The day the site considers current. The calendar gates which days can be
  // chosen, and judging that by the browser's clock is wrong: the server and
  // the visitor do not share a timezone, so a visitor far enough west saw the
  // latest published day drawn as unavailable, and one far enough east could
  // reach a day that had not been published. Falls back to the ambient clock,
  // so standalone use is unchanged.
  today?: Date;
};

const props = defineProps<MonthPickerProps>();

const months = computed(() => {
  return Array.from(
    {
      length: 12,
    },
    (_, i) => localizedMonthLong(i, props.locale ?? getLocale())
  );
});

function isFuture(monthIndex: number) {
  const today = props.today ? new Date(props.today) : new Date();
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth();
  if (props.year > currentYear) return true;
  if (props.year < currentYear) return false;
  return monthIndex > currentMonth;
}
function isBeforeMin(monthIndex: number) {
  if (!props.minDate) return false;
  const minYear = props.minDate.getFullYear();
  const minMonth = props.minDate.getMonth();
  if (props.year < minYear) return true;
  if (props.year > minYear) return false;
  return monthIndex < minMonth;
}
function isDisabled(monthIndex: number) {
  return isFuture(monthIndex) || isBeforeMin(monthIndex);
}
</script>