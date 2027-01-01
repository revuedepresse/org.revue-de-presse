<template>
  <footer id="project" class="rdp-banner-about">
    <h2 class="rdp-banner-about__title rdp-banner-about__title--sharing">
      <Icon name="sharing" :size="24" :decorative="true"></Icon
      ><span>{{ t("footer.social.heading") }}</span>
    </h2>
    <p class="rdp-banner-about__paragraph rdp-banner-about__paragraph--sharing">
      {{ t("footer.sharing.body") }}<br /><br /><a
        class="rdp-banner-about__subscribe-to"
        rel="noreferrer nofollow noopener"
        target="_blank"
        :href="subscribeHref ?? blueskyProfile('revue-de-presse.org')"
        ><span class="rdp-banner-about__subscription-label">{{
          t("footer.subscribe-to.label")
        }}</span></a
      ><a
        class="rdp-banner-about__play-store"
        href="https://play.google.com/store/apps/details?id=org.revue_2_presse"
        rel="noreferrer nofollow noopener"
        target="_blank"
        ><img
          class="rdp-banner-about__play-store-badge"
          alt="Disponible sur Google Play"
          width="193"
          height="75"
          :src="googlePlayBadge"
          loading="lazy"
          decoding="async"
      /></a>
      <template v-if="showNewsletter === true">
        <span class="rdp-banner-about__newsletter"
          ><span class="rdp-banner-about__newsletter-pitch">{{
            t(
              singleNewsletter === true
                ? "footer.newsletter.pitch.us"
                : "footer.newsletter.pitch"
            )
          }}</span
          ><a
            class="rdp-banner-about__newsletter-link"
            data-testid="view-button"
            data-view="newsletter"
            :href="newsletterHref ?? '/lettre-quotidienne'"
            @click="async (event) => handleNewsletterClick(event)"
            >{{ t("footer.newsletter.label") }}</a
          ></span
        >
      </template>
    </p>
    <h2 class="rdp-banner-about__title rdp-banner-about__title--introducing">
      <Icon name="introducing" :size="24" :decorative="true"></Icon
      ><span>{{ t("footer.about.heading") }}</span>
    </h2>
    <nav
      class="rdp-banner-about__nav"
      :aria-label="t('footer.about.nav-label')"
    >
      <p class="rdp-banner-about__paragraph">
        <a
          class="rdp-banner-about__outer-link"
          data-testid="view-button"
          data-view="legal"
          :href="legalNoticeHref ?? '/mentions-legales'"
          @click="async (event) => handleLegalClick(event)"
          >{{ t("footer.about.privacy-policy") }}</a
        ><br /><a
          class="rdp-banner-about__outer-link"
          data-testid="view-button"
          data-view="terms"
          :href="termsOfServiceHref ?? '/conditions-utilisation'"
          @click="async (event) => handleTermsClick(event)"
          >{{ t("footer.about.terms-of-service") }}</a
        ><br /><a
          class="rdp-banner-about__outer-link"
          data-testid="view-button"
          data-view="contact"
          :href="contactHref ?? '/nous-contacter'"
          @click="async (event) => handleContactClick(event)"
          >{{ t("footer.about.contact") }}</a
        ><br /><a
          class="rdp-banner-about__outer-link"
          data-testid="view-button"
          data-view="support"
          :href="supportHref ?? '/nous-soutenir'"
          @click="async (event) => handleSupportClick(event)"
          >{{ t("footer.about.support") }}</a
        ><br /><a
          class="rdp-banner-about__outer-link"
          data-testid="view-button"
          data-view="sources"
          :href="sourcesHref ?? '/sources'"
          @click="async (event) => handleSourcesClick(event)"
          >{{ t("footer.about.sources") }}</a
        ><br />
        <template v-if="!!yearReviewHref">
          <a class="rdp-banner-about__outer-link" :href="yearReviewHref">{{
            yearReviewLabel
          }}</a>
          <br />
        </template>

        <a
          class="rdp-banner-about__outer-link"
          data-testid="view-button"
          data-view="accessibility"
          :href="accessibilityHref ?? '/accessibilite'"
          @click="async (event) => handleAccessibilityClick(event)"
          >{{ t("footer.about.accessibility") }}</a
        ><br /><a
          class="rdp-banner-about__outer-link"
          data-testid="view-button"
          data-view="sitemap"
          :href="sitemapHref ?? '/plan-du-site'"
          @click="async (event) => handleSitemapClick(event)"
          >{{ t("footer.about.sitemap") }}</a
        ><br />
      </p>
    </nav>
    <h2 class="rdp-banner-about__title rdp-banner-about__title--funding">
      <Icon name="funding" :size="24" :decorative="true"></Icon
      ><span>{{ t("footer.pro-bono.heading") }}</span>
    </h2>
    <p class="rdp-banner-about__paragraph">
      {{ t("footer.pro-bono.body.before-author1")
      }}<a
        class="rdp-banner-about__outer-link"
        :href="blueskyProfile('sylvainegarderet.bsky.social')"
        rel="noreferrer nofollow noopener"
        target="_blank"
      >
        @sylvainegarderet.bsky.social </a
      >{{ t("footer.pro-bono.body.between-authors")
      }}<a
        class="rdp-banner-about__outer-link"
        :href="blueskyProfile('thierry.marianne.io')"
        rel="noreferrer nofollow noopener"
        target="_blank"
      >
        @thierry.marianne.io </a
      >{{ t("footer.pro-bono.body.after-author2") }}<br /><img
        class="rdp-banner-about__netlify-mark"
        width="20"
        height="20"
        alt="Netlify"
        :src="netlifyMark"
        loading="lazy"
        decoding="async"
      /><a
        class="rdp-banner-about__outer-link"
        href="https://netlify.com"
        rel="noreferrer nofollow noopener"
        target="_blank"
      >
        Netlify </a
      >{{ t("footer.pro-bono.body.netlify-suffix")
      }}<a
        class="rdp-banner-about__outer-link"
        href="https://www.netlify.com/legal/open-source-policy/"
        rel="noreferrer nofollow noopener"
        target="_blank"
        >{{ t("footer.pro-bono.body.netlify-program") }}</a
      >{{ t("footer.pro-bono.body.tail") }}
    </p>
    <div class="rdp-banner-about__copyright-footer">
      <div class="rdp-banner-about__copyright">
        {{
          t("footer.copyright.prefix", {
            year: year,
          })
        }}<a
          class="rdp-banner-about__outer-link"
          href="https://twitter.com/CcelestinC"
          rel="noreferrer nofollow noopener"
          target="_blank"
        >
          @CcelestinC
        </a>
      </div>
    </div>
    
  </footer>
</template>

<script setup lang="ts">
import googlePlayBadge from "../images/google-play-badge.webp?no-inline";
import netlifyMark from "../images/netlify-mark.webp?no-inline";
import { computed } from "vue";

import { blueskyProfile } from "../utils/bluesky";
import { t } from "../utils/i18n";
import Icon from "./Icon.vue";

type BannerAboutProps = {
  legalNoticeHref?: string;
  termsOfServiceHref?: string;
  contactHref?: string;
  supportHref?: string;
  sourcesHref?: string;
  accessibilityHref?: string;
  yearReviewHref?: string;
  yearReviewLabel?: string;
  sitemapHref?: string;
  /** The site's year, which the reader's clock may not agree with. */
  year?: number;
  subscribeHref?: string;
  newsletterHref?: string;
  // The US edition follows one list, so the pitch names that letter rather
  // than the menu of French ones the default text describes.
  singleNewsletter?: boolean;
  /** The invitation to the newsletter under the Google Play badge, only shown when true (until its release). */
  showNewsletter?: boolean;
  onLegalNoticeClick?: (event?: Event) => void;
  onTermsOfServiceClick?: (event?: Event) => void;
  onContactClick?: (event?: Event) => void;
  onSupportClick?: (event?: Event) => void;
  onSourcesClick?: (event?: Event) => void;
  onAccessibilityClick?: (event?: Event) => void;
  onSitemapClick?: (event?: Event) => void;
  onNewsletterClick?: (event?: Event) => void;
};

const props = defineProps<BannerAboutProps>();

const year = computed(() => props.year ?? new Date().getFullYear());

function handleLegalClick(event: MouseEvent) {
  if (props.onLegalNoticeClick) {
    event.preventDefault();
    props.onLegalNoticeClick();
  }
}
function handleTermsClick(event: MouseEvent) {
  if (props.onTermsOfServiceClick) {
    event.preventDefault();
    props.onTermsOfServiceClick();
  }
}
function handleContactClick(event: MouseEvent) {
  if (props.onContactClick) {
    event.preventDefault();
    props.onContactClick();
  }
}
function handleSupportClick(event: MouseEvent) {
  if (props.onSupportClick) {
    event.preventDefault();
    props.onSupportClick();
  }
}
function handleSourcesClick(event: MouseEvent) {
  if (props.onSourcesClick) {
    event.preventDefault();
    props.onSourcesClick();
  }
}
function handleAccessibilityClick(event: MouseEvent) {
  if (props.onAccessibilityClick) {
    event.preventDefault();
    props.onAccessibilityClick();
  }
}
function handleSitemapClick(event: MouseEvent) {
  if (props.onSitemapClick) {
    event.preventDefault();
    props.onSitemapClick();
  }
}
function handleNewsletterClick(event: MouseEvent) {
  if (props.onNewsletterClick) {
    event.preventDefault();
    props.onNewsletterClick();
  }
}
</script>