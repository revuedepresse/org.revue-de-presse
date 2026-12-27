<script setup lang="ts">
import Tabs from './Tabs.vue';
import MetricsBar from './MetricsBar.vue';
import { t } from '../utils/i18n';
import { computed, ref } from 'vue';

type Article = {
  handle: string;
  quote: string;
  href: string;
  day: string;
  avatar?: string;
  reposts: number;
  likes: number;
};
type Side = { label: string; tally: string; width: number; articles: Article[] };
type Period = {
  index: number;
  label: string;
  height: number;
  leader?: 0 | 1;
  title: string;
  sides: [Side, Side];
  verdict: string;
  echo?: { label: string; sides: [Side, Side] };
};

type View = { grain: string; label: string; periods: Period[] };

const props = defineProps<{
  heading: string;
  note: string;
  views: View[];
  // The reading the page wants open. Given one, the page owns it and keeps
  // it in the address; left out, the tabs keep it to themselves.
  reading?: string;
}>();

const emit = defineEmits<{ read: [string]; moved: [] }>();

const grain = ref(props.views[0]?.grain ?? 'week');
const view = computed(() => props.views.find((v) => v.grain === grain.value) ?? props.views[0]);
const periods = computed(() => view.value?.periods ?? []);

const at = ref(0);
const current = computed(() => periods.value[at.value]);

const go = (to: number): void => {
  const next = Math.min(Math.max(to, 0), periods.value.length - 1);
  if (next === at.value) return;
  at.value = next;
  emit('moved');
};

// Changing grain keeps the reader near the same date rather than sending them
// back to the start of the collection.
const chooseGrain = (next: string): void => {
  const was = current.value?.label;
  grain.value = next;
  const moved = periods.value.findIndex((period) => period.label === was);
  at.value = moved >= 0 ? moved : Math.min(at.value, periods.value.length - 1);
};

const onKey = (event: KeyboardEvent): void => {
  if (event.key === 'ArrowRight') go(at.value + 1);
  if (event.key === 'ArrowLeft') go(at.value - 1);
};
</script>

<template>
  <main id="contenu-principal" class="rdp-presses" data-test="weeks" tabindex="-1" @keydown="onKey">
    <header class="rdp-presses__head">
      <h1 class="rdp-presses__title">{{ heading }}</h1>
      <p class="rdp-presses__note">{{ note }}</p>
    </header>

    <Tabs
      :label="t('year-review.readings')"
      :tabs="[
        { id: 'chronologie', label: t('year-review.timeline') },
        { id: 'carte', label: t('year-review.map') },
        { id: 'sujets', label: t('year-review.topics') },
      ]"
      id-prefix="revue"
      :chosen="reading"
      @choose="(id: string) => emit('read', id)"
    >
      <template #chronologie>
        <p class="rdp-presses__position">{{ at + 1 }} / {{ periods.length }}</p>
        <fieldset class="rdp-presses__grains">
          <legend class="rdp-presses__grains-legend">Regrouper par</legend>
          <label v-for="option in views" :key="option.grain" class="rdp-presses__grain">
            <input
              type="radio"
              name="rdp-presses-grain"
              :value="option.grain"
              :checked="option.grain === grain"
              @change="chooseGrain(option.grain)"
            />
            <span>{{ option.label }}</span>
          </label>
        </fieldset>
      <p class="rdp-presses__live" role="status">{{ current?.label }}</p>

      <div class="rdp-presses__strip">
        <ol class="rdp-presses__sparks">
          <li v-for="(period, index) in periods" :key="period.title" class="rdp-presses__spark-slot">
            <button
              type="button"
              data-test="spark"
              tabindex="-1"
              class="rdp-presses__spark"
              :class="[
                period.leader === undefined ? '' : `rdp-presses__spark--${period.leader}`,
                index === at ? 'rdp-presses__spark--at' : '',
              ]"
              :style="{ '--spark-height': `${Math.max(period.height, 2)}%` }"
              :aria-current="index === at ? 'true' : undefined"
              :title="period.title"
              @click="go(index)"
            >
              <span class="rdp-presses__spark-name">{{ period.title }}</span>
            </button>
          </li>
        </ol>
        <input
          class="rdp-presses__slider"
          type="range"
          min="0"
          :max="periods.length - 1"
          :value="at"
          :aria-label="`${view?.label ?? ''} : ${current?.label ?? ''}`"
          @input="go(Number(($event.target as HTMLInputElement).value))"
        />
      </div>

      <section v-if="current" class="rdp-presses__week">
        <h2 class="rdp-presses__week-label">{{ current.label }}</h2>
        <p class="rdp-presses__verdict">{{ current.verdict }}</p>

        <div class="rdp-presses__columns">
          <article
            v-for="(side, index) in current.sides"
            :key="side.label"
            class="rdp-presses__side"
            :class="`rdp-presses__side--${index}`"
          >
            <h3 class="rdp-presses__side-label">{{ side.label }}</h3>
            <p class="rdp-presses__tally">{{ side.tally }}</p>
            <div class="rdp-presses__track">
              <div class="rdp-presses__bar" data-test="bar" :style="{ '--bar-width': `${side.width}%` }" />
            </div>
            <ol class="rdp-presses__articles">
              <li v-for="article in side.articles" :key="article.href + article.quote">
                <blockquote class="rdp-presses__quote">« {{ article.quote }} »</blockquote>
                <div class="rdp-presses__filed">
                  <a class="rdp-presses__source" :href="article.href">
                    <img
                      v-if="article.avatar"
                      data-test="quote-face"
                      class="rdp-presses__face"
                      :src="article.avatar"
                      alt=""
                      loading="lazy"
                      decoding="async"
                      width="28"
                      height="28"
                    />
                    <span>{{ article.handle }}</span>
                  </a>
                  <MetricsBar :replies="0" :reposts="article.reposts" :likes="article.likes" />
                </div>
              </li>
            </ol>
          </article>
        </div>

        <details v-if="current.echo" class="rdp-presses__echo" data-test="echo">
          <summary class="rdp-presses__echo-label">{{ current.echo.label }}</summary>
          <div class="rdp-presses__columns">
            <article
              v-for="side in current.echo.sides"
              :key="side.label"
              class="rdp-presses__side rdp-presses__side--echo"
            >
              <h4 class="rdp-presses__side-label">{{ side.label }}</h4>
              <p class="rdp-presses__tally">{{ side.tally }}</p>
              <ol class="rdp-presses__articles">
                <li v-for="article in side.articles" :key="article.href + article.quote">
                  <blockquote class="rdp-presses__quote">« {{ article.quote }} »</blockquote>
                  <div class="rdp-presses__filed">
                    <a class="rdp-presses__source" :href="article.href">
                      <img
                        v-if="article.avatar"
                        data-test="quote-face"
                        class="rdp-presses__face"
                        :src="article.avatar"
                        alt=""
                        loading="lazy"
                        decoding="async"
                        width="28"
                        height="28"
                      />
                      <span>{{ article.handle }}</span>
                    </a>
                    <MetricsBar :replies="0" :reposts="article.reposts" :likes="article.likes" />
                  </div>
                </li>
              </ol>
            </article>
          </div>
        </details>
      </section>

      <nav class="rdp-presses__nav" :aria-label="t('year-review.steps')">
        <button
          type="button"
          class="rdp-presses__step"
          data-test="previous"
          :disabled="at === 0"
          @click="go(at - 1)"
        >
          {{ view?.grain === 'month' ? 'Mois précédent' : 'Semaine précédente' }}
        </button>
        <button
          type="button"
          class="rdp-presses__step"
          data-test="next"
          :disabled="at === periods.length - 1"
          @click="go(at + 1)"
        >
          {{ view?.grain === 'month' ? 'Mois suivant' : 'Semaine suivante' }}
        </button>
      </nav>
      </template>

      <template #carte>
        <slot name="map" />
      </template>

      <template #sujets>
        <slot name="topics" />
      </template>
    </Tabs>

    <slot name="after" />
  </main>
</template>
