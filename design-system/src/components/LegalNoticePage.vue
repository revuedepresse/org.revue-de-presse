<template>
  <article class="rdp-document rdp-document--prose rdp-legal-notice">
    <h1>{{ t("legal.heading") }}</h1>
    <p>{{ t("legal.effective-at", { date: effectiveAt ?? t("legal.effective-date") }) }}</p>
    <p>
      {{ t("legal.preamble", { site: site ?? "revue-de-presse.org" }) }}
      <br />
      {{ t("legal.acceptance") }}
    </p>
    <h2>{{ t("legal.editor.heading") }}</h2>
    <p>
      {{
        t("legal.editor.body", {
          editor: editor ?? "Thierry Marianne",
          email: email ?? "contact@revue-de-presse.org",
        })
      }}
    </p>
    <h2>{{ t("legal.hosts.heading") }}</h2>
    <p>{{ t("legal.hosts.body") }}</p>
    <h2>{{ t("legal.access.heading") }}</h2>
    <p>{{ t("legal.access.body") }}</p>
    <h2>{{ t("legal.collected.heading") }}</h2>
    <p>
      {{ t("legal.collected.none") }}
      <br />
      {{ t("legal.collected.newsletter") }}
    </p>
    <p>
      {{ t("legal.collected.page-errors") }}
      <br />
      {{ t("legal.collected.page-errors-use") }}
    </p>
    <h2>{{ t("legal.platforms.heading") }}</h2>
    <p>
      {{ t("legal.platforms.intro") }}
      <br />
      {{ t("legal.platforms.authorisation") }}
    </p>
    <p>{{ t("legal.platforms.studio.bluesky") }}</p>
    <p>
      {{ t("legal.platforms.tiktok.scopes") }}
      <br />
      {{ t("legal.platforms.tiktok.use") }}
    </p>
    <p>
      {{ t("legal.platforms.threads.scopes") }}
      <br />
      {{ t("legal.platforms.threads.use") }}
    </p>
    <h2>{{ t("legal.retention.heading") }}</h2>
    <p>
      {{ t("legal.retention.newsletter") }}
      <br />
      {{ t("legal.retention.page-errors") }}
      <br />
      {{ t("legal.retention.tokens") }}
      <br />
      {{ t("legal.retention.studio") }}
    </p>
    <h2 id="suppression-des-donnees">{{ t("legal.rights.heading") }}</h2>
    <p>
      {{ t("legal.rights.gdpr", { email: email ?? "contact@revue-de-presse.org" }) }}
      <br />
      {{ t("legal.rights.revoke") }}
      <br />
      {{ t("legal.rights.studio") }}
      <br />
      {{ t("legal.rights.erasure", { email: email ?? "contact@revue-de-presse.org" }) }}
    </p>
  </article>
</template>

<script setup lang="ts">
import { t } from "../utils/i18n";
type LegalNoticePageProps = {
  site?: string;
  editor?: string;
  email?: string;
  effectiveAt?: string;
};

const props = defineProps<LegalNoticePageProps>();
</script>