<template>
  <div
    class="rdp-filters-sheet"
    role="dialog"
    aria-modal="true"
    :aria-label="t('filters.dialog.aria-label', undefined, locale)"
  >
    <div
      class="rdp-filters-sheet__scrim"
      aria-hidden="true"
      @click="async (event) => onDismiss?.()"
    ></div>
    <div class="rdp-filters-sheet__panel">
      <template v-if="lists.length > 1">
        <SnapshotsList
          :locale="locale"
          :items="lists"
          :disabled="listsDisabled"
          :selectedId="selectedListId"
          :hrefFor="hrefForList"
          :onSelect="(id) => onListSelect?.(id)"
        ></SnapshotsList>
      </template>

      <template v-if="rankings.length > 1">
        <SnapshotsList
          :locale="locale"
          headingKey="ranking-list.heading"
          :items="rankings"
          :disabled="rankingsDisabled"
          :selectedId="selectedRankingId"
          :hrefFor="hrefForRanking"
          :onSelect="(id) => onRankingSelect?.(id)"
        ></SnapshotsList>
      </template>
    </div>
    
  </div>
</template>

<script setup lang="ts">
import SnapshotsList from "./SnapshotsList.vue";
import { t, type Locale } from "../utils/i18n";

type ListItem = {
  id: string;
  label: string;
};
type FiltersSheetProps = {
  locale?: Locale;
  hrefForList?: (id: string) => string;
  hrefForRanking?: (id: string) => string;
  lists: ListItem[];
  selectedListId?: string;
  rankings: ListItem[];
  rankingsDisabled?: boolean;
  listsDisabled?: boolean;
  selectedRankingId?: string;
  onListSelect?: (id: string) => void;
  onRankingSelect?: (id: string) => void;
  onDismiss?: (event?: Event) => void;
};

// Mobile bottom sheet gathering the list and ranking pickers, opened from the
// bottom dock like the calendar.

const props = defineProps<FiltersSheetProps>();
</script>