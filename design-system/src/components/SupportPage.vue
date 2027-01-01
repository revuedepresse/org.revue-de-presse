<script setup lang="ts">
import { blueskyProfile } from "../utils/bluesky";
import { t } from "../utils/i18n";
</script>

<template>
  <article class="rdp-document rdp-support-page">
    <h1>{{ t("support.heading") }}</h1>
    <h2>{{ t("support.open.heading") }}</h2>
    <p>{{ t("support.open.what") }}</p>
    <p>{{ t("support.open.ranking") }}</p>
    <p>
      {{ t("support.open.licence") }}
      <br /><a
        class="rdp-support-page__external-link"
        href="https://github.com/revuedepresse"
        rel="noreferrer nofollow noopener"
      >
        github.com/revuedepresse
      </a>
    </p>
    <h2>{{ t("support.take-part.heading") }}</h2>
    <p>
      <strong>
        {{ t("support.take-part.contribute") }}
        <a href="https://revue-de-presse.org">{{
          t("support.take-part.contribute-link")
        }}</a></strong
      >
      {{ t("support.take-part.contribute-after") }}
    </p>
    <ul>
      <li>
        {{ t("support.take-part.follow") }}
        <a
          :href="blueskyProfile('revue-de-presse.org')"
          rel="noreferrer nofollow noopener"
          target="_blank"
          >@revue-de-presse.org</a
        >
        {{ t("support.take-part.follow-after") }}
      </li>
      <li>{{ t("support.take-part.share") }}</li>
      <li>{{ t("support.take-part.suggest") }}</li>
    </ul>
  </article>
</template>
