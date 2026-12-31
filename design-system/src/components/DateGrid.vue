<template>
  <table class="rdp-date-grid">
    <caption class="rdp-date-grid__caption">
      {{
        t(
          "calendar.caption",
          {
            month: monthLabel,
          },
          locale ?? getLocale()
        )
      }}
    </caption>
    <thead>
      <tr>
        <template :key="index" v-for="(w, index) in weekdays">
          <th scope="col" class="rdp-date-grid__weekday">
            {{
              t(`calendar.weekdays.short.${w}`, undefined, locale ?? getLocale())
            }}
          </th>
        </template>
      </tr>
    </thead>
    <tbody>
      <template :key="index" v-for="(row, index) in rows">
        <tr>
          <template :key="index" v-for="(d, index) in row">
            <td
              data-testid="calendar-date"
              :aria-current="isSelected(d) ? 'date' : undefined"
              :data-other-month="d.getMonth() !== month ? 'true' : undefined"
              :data-future="isDisabled(d) ? 'true' : undefined"
              :data-date="ymd(d)"
              :class="`rdp-date-grid__cell${
                isSelected(d) ? ' rdp-date-grid__cell--selected' : ''
              }`"
              @click="
                async (event) => {
                  if (isDisabled(d)) return; // The cell is a link now. Let the handler answer and
                  // stop the browser following the href, or every click
                  // would be a full page load instead of a view swap.
                  event.preventDefault();
                  onSelect?.(d);
                }
              "
            >
              <template v-if="!isDisabled(d)">
                <a
                  class="rdp-date-grid__link"
                  :href="hrefFor ? hrefFor(d) : undefined"
                  >{{ d.getDate() }}</a
                >
              </template>
              <template v-else-if="isUnavailable(d)">
                <span
                  class="rdp-date-grid__link rdp-date-grid__link--unavailable"
                  :title="unavailableLabel"
                  >{{ d.getDate()
                  }}<span class="rdp-date-grid__unavailable-note">{{
                    unavailableLabel
                  }}</span></span
                >
              </template>
            </td>
          </template>
        </tr>
      </template>
    </tbody>
    
  </table>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";

import { t, getLocale } from "../utils/i18n";
import { formatDate } from "../utils/intl";
import type { Locale } from "../utils/i18n";
const ymd = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

type DateGridProps = {
  year: number;
  month: number; // 0..11
  selectedDate?: Date;
  minDate?: Date;
  locale?: Locale;
  onSelect?: (date: Date) => void;
  // The day the site considers current. The calendar gates which days can be
  // chosen, and judging that by the browser's clock is wrong: the server and
  // the visitor do not share a timezone, so a visitor far enough west saw the
  // latest published day drawn as unavailable, and one far enough east could
  // reach a day that had not been published. Falls back to the ambient clock,
  // so standalone use is unchanged.
  today?: Date;
  /** A day to show greyed with an explanation rather than leaving blank. */
  unavailableDate?: Date;
  unavailableLabel?: string;
  // The address a day cell points at. Supplied, each selectable day is a real
  // <a href> rather than a cell with a click handler, so the archive is a
  // connected graph: nothing on the site linked to a dated page, which left
  // every one of them an orphan that only the sitemap mentioned. A sitemap
  // says a page exists; a link is what says it matters. The click handler
  // still runs and still cancels the navigation, so choosing a day is the
  // same in-page move it has always been — the href is there for readers who
  // open it in a new tab, and for crawlers, which do not click.
  hrefFor?: (date: Date) => string;
};

const props = defineProps<DateGridProps>();
const weekdays = ref([
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
]);

const monthLabel = computed(() => {
  return formatDate(
    new Date(props.year, props.month, 1),
    "monthYear",
    props.locale ?? getLocale()
  );
});
const rows = computed(() => {
  const first = new Date(props.year, props.month, 1);
  const offset = (first.getDay() + 6) % 7;
  const start = new Date(props.year, props.month, 1 - offset);
  const all = Array.from(
    {
      length: 42,
    },
    (_, i) =>
      new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)
  );
  return [0, 1, 2, 3, 4, 5].map((row) => all.slice(row * 7, row * 7 + 7));
});

function isSelected(d: Date) {
  const sel = props.selectedDate;
  return (
    !!sel &&
    sel.getFullYear() === d.getFullYear() &&
    sel.getMonth() === d.getMonth() &&
    sel.getDate() === d.getDate()
  );
}
function isUnavailable(d: Date) {
  const marked = props.unavailableDate;

  return (
    !!marked &&
    marked.getFullYear() === d.getFullYear() &&
    marked.getMonth() === d.getMonth() &&
    marked.getDate() === d.getDate()
  );
}
function isFuture(d: Date) {
  const today = props.today ? new Date(props.today) : new Date();
  today.setHours(0, 0, 0, 0);
  const cell = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  return cell.getTime() >= today.getTime();
}
function isBeforeMin(d: Date) {
  if (!props.minDate) return false;
  const min = new Date(
    props.minDate.getFullYear(),
    props.minDate.getMonth(),
    props.minDate.getDate()
  );
  const cell = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  return cell.getTime() < min.getTime();
}
function isDisabled(d: Date) {
  return isFuture(d) || isBeforeMin(d);
}
</script>