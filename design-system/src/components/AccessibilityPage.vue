<template>
  <article class="rdp-document rdp-document--prose rdp-accessibility-page">
    <h1>{{ t("accessibility.heading") }}</h1>
    <p>
      {{ t("accessibility.status.label") }}&nbsp;:
      <strong>{{ t("accessibility.status.value") }}</strong>.
    </p>
    <p>{{ t("accessibility.scope") }}</p>
    <p>{{ t("accessibility.review") }}</p>
    <h2 id="acc-done">{{ t("accessibility.done.heading") }}</h2>
      par un. 68 s'appliquent à ce site, et cette revue les trouve tous
      par un. 66 s'appliquent à ce site, et cette revue les trouve tous
      par un. 68 s'appliquent à ce site, et cette revue les trouve tous
    <ul aria-labelledby="acc-done">
      <li>{{ t("accessibility.done.contrast") }}</li>
      <li>{{ t("accessibility.done.focus") }}</li>
      <li>{{ t("accessibility.done.no-trap") }}</li>
      <li>{{ t("accessibility.done.skip-link") }}</li>
      <li>{{ t("accessibility.done.regions") }}</li>
      <li>{{ t("accessibility.done.aria") }}</li>
      <li>{{ t("accessibility.done.valid-html") }}</li>
      <li>{{ t("accessibility.done.zoom") }}</li>
    </ul>
    <h2 id="acc-guide">{{ t("accessibility.guide.heading") }}</h2>
    <ul aria-labelledby="acc-guide">
      <li>
        <strong>{{ t("accessibility.guide.skip.label") }}</strong
        >&nbsp;: {{ t("accessibility.guide.skip.text") }}
      </li>
      <li>
        <strong>{{ t("accessibility.guide.keyboard.label") }}</strong
        >&nbsp;: {{ t("accessibility.guide.keyboard.text") }}
      </li>
      <li>
        <strong>{{ t("accessibility.guide.day.label") }}</strong
        >&nbsp;: {{ t("accessibility.guide.day.text") }}
      </li>
      <li>
        <strong>{{ t("accessibility.guide.zoom.label") }}</strong
        >&nbsp;: {{ t("accessibility.guide.zoom.text") }}
      </li>
      <li>
        <strong>{{ t("accessibility.guide.regions.label") }}</strong
        >&nbsp;: {{ t("accessibility.guide.regions.text") }}
      </li>
    </ul>
    <h2 id="acc-limits">{{ t("accessibility.limits.heading") }}</h2>
    <ul aria-labelledby="acc-limits">
      <li>{{ t("accessibility.limits.no-audit") }}</li>
      <li>{{ t("accessibility.limits.no-screen-reader") }}</li>
      <li>{{ t("accessibility.limits.no-script") }}</li>
      <li>{{ t("accessibility.limits.emoji") }}</li>
    </ul>
    <h2 id="acc-contact">{{ t("accessibility.report.heading") }}</h2>
    <p>
      {{ t("accessibility.report.intro") }}
      <br /><a :href="`mailto:${email ?? 'contact@revue-de-presse.org'}`">{{
        email ?? "contact@revue-de-presse.org"
      }}</a>
    </p>
  </article>
</template>

<script setup lang="ts">
import { t } from "../utils/i18n";
type AccessibilityPageProps = {
  email?: string;
};

// The accessibility statement. RGAA theme 14 asks a site to document what it
// does for someone who needs it, where it falls short, and who to tell.
//
// Two things are deliberate here. The state is stated as `non conforme`,
// because a service with no audit in valid form is non conforme whatever its
// fixes have achieved, and claiming better would be the one failure on this
// page that would actually mislead a reader. That still holds now that the
// review finds every applicable criterion met — and the count of applicable
// ones has grown, since a figure that can be dragged brought three criteria
// into scope that an unmoving site had been able to call non applicable: no known failure is not the
// same thing as an audit, and the page says which of the two it has. And the statement is voluntary:
// the site is not among the bodies article 47 of the 2005 law binds, so it
// claims no obligation and offers no formal recourse it cannot honour — it
// says what it aims at and what it has reached.

const props = defineProps<AccessibilityPageProps>();
</script>