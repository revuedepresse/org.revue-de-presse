<template>
  <article class="rdp-document rdp-document--prose rdp-terms-of-service">
    <h1>{{ t("terms.heading") }}</h1>
    <p>{{ t("terms.effective-at", { date: effectiveAt ?? t("terms.effective-date") }) }}</p>
    <p>
      {{
        t("terms.preamble", {
          site: site ?? "revue-de-presse.org",
          editor: editor ?? "Thierry Marianne",
        })
      }}&nbsp;
      <a :href="`mailto:${email ?? 'contact@revue-de-presse.org'}`">{{
        email ?? "contact@revue-de-presse.org"
      }}</a
      >. {{ t("terms.acceptance") }}
    </p>
    <h2>{{ t("terms.purpose.heading") }}</h2>
    <p>{{ t("terms.purpose.body") }}</p>
    <h2>{{ t("terms.access.heading") }}</h2>
    <p>{{ t("terms.access.body") }}</p>
    <h2>{{ t("terms.accounts.heading") }}</h2>
    <p>{{ t("terms.accounts.intro") }}</p>
    <ul>
      <li>
        {{ t("terms.accounts.bluesky") }}&nbsp;:
        <a
          :href="blueskyProfile('revue-de-presse.org')"
          rel="noreferrer nofollow noopener"
          target="_blank"
        >
          @revue-de-presse.org
        </a>
        .
      </li>
    </ul>
    <p>{{ t("terms.accounts.operated-by-editor") }}</p>
    <p>{{ t("terms.accounts.studio") }}</p>
    <p>{{ t("terms.accounts.own-work") }}</p>
    <p>{{ t("terms.accounts.report") }}</p>
    <h2>{{ t("terms.fair-use.heading") }}</h2>
    <p>{{ t("terms.fair-use.body") }}</p>
    <h2>{{ t("terms.ip.heading") }}</h2>
    <p>{{ t("terms.ip.editorial") }}</p>
    <p>{{ t("terms.ip.pictures") }}</p>
    <p>{{ t("terms.ip.database") }}</p>
    <p>
      <strong>{{ t("terms.ip.tdm.label") }}</strong> {{ t("terms.ip.tdm.body") }}
      <a href="/.well-known/tdmrep.json">/.well-known/tdmrep.json</a>.
    </p>
    <p>
      {{ t("terms.ip.free-uses.before") }}
      <a href="/llms.txt">/llms.txt</a>
      {{ t("terms.ip.free-uses.after") }}
      <a :href="legalHref ?? '/mentions-legales'">{{
        t("terms.ip.free-uses.legal-link")
      }}</a
      >.
    </p>
    <p>{{ t("terms.ip.publishers-rights") }}</p>
    <h2>{{ t("terms.personal-data.heading") }}</h2>
    <p>
      {{ t("terms.personal-data.before") }}
      <a :href="`${legalHref ?? '/mentions-legales'}#confidentialite`">{{
        t("terms.personal-data.link")
      }}</a>
      {{ t("terms.personal-data.after") }}
    </p>
    <h2>{{ t("terms.changes.heading") }}</h2>
    <p>{{ t("terms.changes.body") }}</p>
    <h2>{{ t("terms.law.heading") }}</h2>
    <p>{{ t("terms.law.body") }}</p>
  </article>
</template>

<script setup lang="ts">
import { blueskyProfile } from "../utils/bluesky";
import { t } from "../utils/i18n";

type TermsOfServicePageProps = {
  site?: string;
  editor?: string;
  email?: string;
  effectiveAt?: string;
  // The legal notice's address in the edition being served. This package
  // knows no addresses, so the edition that renders it supplies one.
  legalHref?: string;
};

const props = defineProps<TermsOfServicePageProps>();
</script>