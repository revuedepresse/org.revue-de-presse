<template>
  <article
    class="rdp-document rdp-newsletter-page"
    :data-edition="sole ?? choice"
  >
    <h1>
      {{ t(soleKey("heading")) }}
    </h1>
    <p>
      {{ t(soleKey("intro")) }}
    </p>
    <form
      class="rdp-newsletter-page__form"
      method="post"
      :action="action ?? 'https://api.revue-de-presse.org/newsletter/subscribe'"
    >
      <template v-if="sole !== undefined">
        <input type="hidden" name="edition" :value="sole" />
      </template>

      <template v-if="sole === undefined">
        <fieldset class="rdp-newsletter-page__choice">
          <legend class="rdp-newsletter-page__label">
            {{ t("newsletter.choice.legend") }}
          </legend>
          <template :key="edition" v-for="(edition, index) in editions">
            <label class="rdp-newsletter-page__option"
              ><input
                class="rdp-newsletter-page__radio"
                type="radio"
                name="edition"
                :value="edition"
                :checked="choice === edition"
                @change="async (event) => choose(edition)"
              /><span class="rdp-newsletter-page__option-text"
                ><span class="rdp-newsletter-page__option-label">{{
                  t("newsletter.choice." + edition)
                }}</span
                ><span class="rdp-newsletter-page__option-hint">{{
                  t("newsletter.choice." + edition + ".hint")
                }}</span></span
              ></label
            >
          </template>
        </fieldset>
        <div class="rdp-newsletter-page__details" aria-live="polite">
          <template :key="edition" v-for="(edition, index) in editions">
            <p
              class="rdp-newsletter-page__detail"
              :data-edition="edition"
              :aria-hidden="choice === edition ? 'false' : 'true'"
            >
              {{ t("newsletter." + edition + ".details") }}
            </p>
          </template>
        </div>
      </template>

      <p class="rdp-newsletter-page__required-note">
        {{ t("newsletter.required-note") }}
      </p>
      <label class="rdp-newsletter-page__label" for="newsletter-email">{{
        t("newsletter.form.email.label")
      }}</label>
      <div class="rdp-newsletter-page__row">
        <input
          id="newsletter-email"
          class="rdp-newsletter-page__input"
          type="email"
          name="email"
          autocomplete="email"
          :placeholder="t('newsletter.form.email.placeholder')"
          :required="true"
        /><button class="rdp-newsletter-page__submit" type="submit">
          {{ t("newsletter.form.submit") }}
        </button>
      </div>
      <details class="rdp-newsletter-page__openpgp">
        <summary>OpenPGP</summary>
        <label class="rdp-newsletter-page__label" for="newsletter-openpgp">{{
          t("newsletter.form.openpgp.label")
        }}</label>
        <textarea
          id="newsletter-openpgp"
          class="rdp-newsletter-page__input rdp-newsletter-page__key"
          name="openpgp"
          rows="4"
          maxlength="65536"
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
          aria-describedby="newsletter-openpgp-help"
        ></textarea>
        <p id="newsletter-openpgp-help">
          {{ t("newsletter.form.openpgp.help") }}
        </p>
      </details>
      <div class="rdp-newsletter-page__trap" aria-hidden="true">
        <label for="newsletter-website">{{
          t("newsletter.form.trap.label")
        }}</label
        ><input
          id="newsletter-website"
          type="text"
          name="website"
          tabindex="-1"
          autocomplete="off"
        />
      </div>
    </form>
    <h2>{{ t("newsletter.how.heading") }}</h2>
    <ul>
      <li>
        {{
          t(soleKey("how.confirm"))
        }}
      </li>
      <li>
        {{
          t(soleKey("how.delivery"))
        }}
      </li>
      <li>
        {{
          t(soleKey("how.unsubscribe"))
        }}
      </li>
    </ul>
    <p class="rdp-newsletter-page__fine-print">
      {{
        t(soleKey("fine-print"))
      }}&nbsp;<a :href="privacyPolicyHref ?? '/mentions-legales'">{{
        t("newsletter.fine-print.privacy-policy")
      }}</a
      >.
    </p>
    
  </article>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";

import { t } from "../utils/i18n";
const EDITIONS: NewsletterEdition[] = [
  "fr",
  "coop-medias",
  "fr-coop-medias",
  "both",
];

export type NewsletterEdition =
  | "fr"
  | "coop-medias"
  | "fr-coop-medias"
  | "both"
  | "us";
type NewsletterPageProps = {
  // Endpoint of the API's public sign-up route. The form is a plain HTML
  // POST (no fetch) so it works without JavaScript and the API sees the
  // visitor's own IP for rate limiting; the API renders the follow-up page.
  action?: string;
  // Letter checked when the page opens; the reader picks another one with
  // the radio buttons, posted as the `edition` field:
  //  - 'fr': top 10 posts by French media
  //  - 'coop-medias': top 10 posts by Coop-médias members
  //    (preselected on /lettre-quotidienne-coop-medias)
  //  - 'fr-coop-medias': one letter, the top 10 of both lists together
  //  - 'both' (default, /lettre-quotidienne): both letters, two a day,
  //    confirmed with a single email
  edition?: NewsletterEdition;
  privacyPolicyHref?: string;
  // The French media letter alone: no choice of letters, and no other list
  // named. Used where only that letter is offered.
  frenchMediaOnly?: boolean;
  // One letter and no choice, named. The US edition follows a single list,
  // so its page offers that letter rather than a menu of French ones.
  soleEdition?: NewsletterEdition;
};

const props = defineProps<NewsletterPageProps>();
// Both ways in meet here, so the template asks one question: is there a
// single letter on offer, and which one?
const sole = computed<NewsletterEdition | undefined>(() =>
  props.soleEdition ?? (props.frenchMediaOnly === true ? "fr" : undefined),
);
const soleKey = (suffix: string): string =>
  sole.value === undefined
    ? `newsletter.${suffix}`
    : `newsletter.${sole.value}-only.${suffix}`;
const choice = ref(
  props.edition && EDITIONS.includes(props.edition) ? props.edition : "both"
);
const editions = ref(EDITIONS);

watch(
  () => [props.edition],
  () => {
    if (props.edition && EDITIONS.includes(props.edition)) {
      choice.value = props.edition;
    }
  },
  { immediate: true }
);
function choose(edition: NewsletterEdition) {
  choice.value = edition;
}
</script>