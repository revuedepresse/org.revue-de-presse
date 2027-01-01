<template>
  <article class="rdp-document rdp-sources-page">
    <h1>{{ t("sources.heading") }}</h1>
    <p>
      {{ t("sources.intro.before") }}&nbsp;
      <a
        class="rdp-sources-page__internal-link"
        href="#rdp-sources-page-footnote"
        >{{ t("sources.intro.link") }}</a
      >{{ t("sources.intro.after") }}

      <template v-if="!sources.originLink">{{ sources.origin + "." }}</template>

      <template v-if="sources.originLink">
        {{ sources.origin }}
        <a
          class="rdp-sources-page__external-link"
          rel="noreferrer noopener"
          target="_blank"
          :href="sources.originLink?.href"
          >{{ sources.originLink?.label }}</a
        >
        <span>.</span>
      </template>
    </p>
    <ul class="rdp-sources-page__list">
      <template :key="index" v-for="(row, index) in sortedRoster">
        <li class="rdp-sources-page__item">
          <a
            class="rdp-sources-page__row"
            rel="noreferrer nofollow noopener"
            target="_blank"
            :href="blueskyProfile(row.handle)"
            ><img
              class="rdp-sources-page__avatar"
              alt=""
              width="48"
              height="48"
              loading="lazy"
              @error="showDefaultFace"
              :src="row.avatar || DEFAULT_AVATAR"
            /><span class="rdp-sources-page__meta"
              ><span class="rdp-sources-page__name">{{ row.displayName }}</span
              ><span class="rdp-sources-page__handle"
                >@{{ row.handle }}</span
              ></span
            ></a
          >
        </li>
      </template>
    </ul>
    <p id="rdp-sources-page-footnote" class="rdp-sources-page__footnote">
      {{ t("sources.footnote") }}
      La popularité est déduite des partages des publications sur Bluesky :
      «&nbsp;Fin de journée&nbsp;» compte ceux de toute la journée de
      publication, «&nbsp;Première mesure&nbsp;» ceux relevés à la première
      collecte de chaque publication.
    </p>
    
  </article>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { blueskyProfile } from '../utils/bluesky';
import { DEFAULT_AVATAR, showDefaultFace } from '../utils/default-avatar';

import { t } from "../utils/i18n";
import type { SourceRow } from "../utils/sources";
import { sourcesOf } from "../utils/sources";

type SourcesPageProps = {
  // Publisher list whose sources are shown; French media when absent.
  listId?: string;
};

const props = defineProps<SourcesPageProps>();

const sources = computed(() => {
  return sourcesOf(props.listId);
});
const sortedRoster = computed(() => {
  return sourcesOf(props.listId).roster;
});
</script>