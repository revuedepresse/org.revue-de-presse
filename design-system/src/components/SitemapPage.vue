<template>
  <article class="rdp-document rdp-document--prose rdp-sitemap-page">
    <h1>{{ t("sitemap.heading") }}</h1>
    <h2 id="map-publications">{{ t("sitemap.publications.heading") }}</h2>
    <ul aria-labelledby="map-publications">
      <li>
        <a :href="links?.home ?? '/'">{{ t("sitemap.publications.today.label") }}</a>
        — {{ t("sitemap.publications.today.text") }}
      </li>
      <li>
        {{ t("sitemap.publications.by-day.before") }}
        <code>{{ t("sitemap.publications.by-day.pattern") }}</code
        >. {{ t("sitemap.publications.by-day.after") }}
      </li>
      <li>
        {{ t("sitemap.publications.recent") }}&nbsp;:
        <ul class="rdp-sitemap-page__days">
          <template v-if="recentDays">
            <template :key="day.href" v-for="(day, index) in recentDays">
              <li>
                <a :href="day.href">{{ day.label }}</a>
              </li>
            </template>
          </template>
        </ul>
      </li>
      <li>
        {{ t("sitemap.publications.lists") }}
        <ul class="rdp-sitemap-page__days">
          <template v-if="lists">
            <template :key="list.href" v-for="(list, index) in lists">
              <li>
                <a :href="list.href">{{ list.label }}</a>
              </li>
            </template>
          </template>
        </ul>
      </li>
    </ul>
    <h2 id="map-about">{{ t("sitemap.about.heading") }}</h2>
    <ul aria-labelledby="map-about">
      <li>
        <a :href="links?.sources ?? '/sources'">{{ t("sitemap.about.sources.label") }}</a>
        — {{ t("sitemap.about.sources.text") }}
      </li>
      <li v-if="links?.newsletter !== null">
        <a :href="links?.newsletter ?? '/lettre-quotidienne'">{{
          t("sitemap.about.newsletter.label")
        }}</a>
        — {{ t("sitemap.about.newsletter.text") }}
      </li>
      <li>
        <a :href="links?.support ?? '/nous-soutenir'">{{ t("sitemap.about.support.label") }}</a>
        — {{ t("sitemap.about.support.text") }}
      </li>
      <li>
        <a :href="links?.contact ?? '/nous-contacter'">{{ t("sitemap.about.contact.label") }}</a>
        — {{ t("sitemap.about.contact.text") }}
      </li>
    </ul>
    <h2 id="map-legal">{{ t("sitemap.legal.heading") }}</h2>
    <ul aria-labelledby="map-legal">
      <li>
        <a :href="links?.legal ?? '/mentions-legales'">{{ t("sitemap.legal.notice") }}</a>
      </li>
      <li>
        <a :href="links?.terms ?? '/conditions-utilisation'">{{ t("sitemap.legal.terms") }}</a>
      </li>
      <li>
        <a :href="links?.accessibility ?? '/accessibilite'">{{
          t("sitemap.legal.accessibility.label")
        }}</a>
        — {{ t("sitemap.legal.accessibility.text") }}
      </li>
    </ul>
  </article>
</template>
          </template>
        </ul>
      </li>
      <li>
        Trois listes sont proposées pour chaque journée&nbsp;: médias français,
        Coop-médias, et les deux réunies. Le sélecteur de listes se trouve sous
        le calendrier — et, sur un téléphone, derrière le bouton des filtres,
        qu'un script ouvre. Les voici donc en clair&nbsp;:
        <ul class="rdp-sitemap-page__days">
          <template v-if="lists">
            <template :key="list.href" v-for="(list, index) in lists">
              <li>
                <a :href="list.href">{{ list.label }}</a>
              </li>
            </template>
          </template>
        </ul>
      </li>
    </ul>
    <h2 id="map-about">À propos du site</h2>
    <ul aria-labelledby="map-about">
      <li>
        <a href="/sources">Sources des brèves</a> — les comptes suivis et d'où
        vient chaque liste.
      </li>
      <li>
        <a href="/lettre-quotidienne">La lettre quotidienne</a> — s'abonner au
        résumé du jour.
      </li>
      <li>
        <a href="/nous-soutenir">Nous soutenir</a> — comment le site est
        financé.
      </li>
      <li>
        <a href="/nous-contacter">Nous contacter</a> — signaler une erreur ou
        poser une question.
      </li>
    </ul>
    <h2 id="map-legal">Mentions et conformité</h2>
    <ul aria-labelledby="map-legal">
      <li>
        <a href="/mentions-legales"
          >Mentions légales et politique de confidentialité</a
        >
      </li>
      <li><a href="/conditions-utilisation">Conditions d'utilisation</a></li>
      <li>
        <a href="/accessibilite">Accessibilité</a> — état de conformité,
        fonctionnalités disponibles et comment signaler un problème.
      </li>
    </ul>
    
  </article>
</template>

<script setup lang="ts">
import { t } from "../utils/i18n";
// The site map, and the second navigation system criterion 12.1 asks for: it
// wants two of {menu, plan du site, moteur de recherche}, and the footer menu
// was the only one.
//
// It is also the one page that says out loud what the site contains. The
// dated pages are the bulk of it — three lists times every day since the
// first — so the map names the entry points to that archive rather than
// pretending to list it: the sitemap.xml exists for machines, and a page that
// printed tens of thousands of links would be a worse answer than one that
// explains where they are.
//
// It does carry the recent editions, though. Pointing at the calendar alone
// assumed the calendar was there, and on a phone it sits behind a sheet a
// script opens: with JavaScript off, nothing in the served page led to any
// other day. A bounded list of the latest days is a way in that needs no
// script, and someone can walk back from any of them.
export type SitemapDay = {
  href: string;
  label: string;
};
// The site map, and the second navigation system criterion 12.1 asks for: it
// wants two of {menu, plan du site, moteur de recherche}, and the footer menu
// was the only one.
//
// It is also the one page that says out loud what the site contains. The
// dated pages are the bulk of it — three lists times every day since the
// first — so the map names the entry points to that archive rather than
// pretending to list it: the sitemap.xml exists for machines, and a page that
// printed tens of thousands of links would be a worse answer than one that
// explains where they are.
//
// It does carry the recent editions, though. Pointing at the calendar alone
// assumed the calendar was there, and on a phone it sits behind a sheet a
// script opens: with JavaScript off, nothing in the served page led to any
// other day. A bounded list of the latest days is a way in that needs no
// script, and someone can walk back from any of them.

export type SitemapList = {
  href: string;
  label: string;
};
// The addresses of the pages this map names, in the edition being served.
// This package knows no addresses, so whoever renders it supplies them; a
// null newsletter marks an edition that has none.
export type SitemapLinks = {
  home?: string;
  sources?: string;
  newsletter?: string | null;
  support?: string;
  contact?: string;
  legal?: string;
  terms?: string;
  accessibility?: string;
};

export interface SitemapPageProps {
  recentDays?: SitemapDay[];
  lists?: SitemapList[];
  links?: SitemapLinks;
}

const props = defineProps<SitemapPageProps>();
</script>