<script setup lang="ts">
import { computed, ref } from 'vue';

type Article = { handle: string; quote: string; href: string; day: string };
type Side = { label: string; tally: string; width: number; articles: Article[] };
type Week = {
  week: number;
  label: string;
  height: number;
  leader?: 0 | 1;
  title: string;
  sides: [Side, Side];
  verdict: string;
  echo?: { label: string; sides: [Side, Side] };
};

const props = defineProps<{ heading: string; note: string; weeks: Week[] }>();

const at = ref(0);
const current = computed(() => props.weeks[at.value]);

const go = (to: number): void => {
  at.value = Math.min(Math.max(to, 0), props.weeks.length - 1);
};

const onKey = (event: KeyboardEvent): void => {
  if (event.key === 'ArrowRight') go(at.value + 1);
  if (event.key === 'ArrowLeft') go(at.value - 1);
};
</script>

<template>
  <main class="rdp-presses" data-test="weeks" tabindex="-1" @keydown="onKey">
    <header class="rdp-presses__head">
      <h1 class="rdp-presses__title">{{ heading }}</h1>
      <p class="rdp-presses__note">{{ note }}</p>
      <p class="rdp-presses__position">{{ at + 1 }} / {{ weeks.length }}</p>
    </header>

    <p class="rdp-presses__live" role="status">{{ current?.label }}</p>

    <div class="rdp-presses__strip">
      <ol class="rdp-presses__sparks">
        <li v-for="(week, index) in weeks" :key="week.title" class="rdp-presses__spark-slot">
          <button
            type="button"
            data-test="spark"
            tabindex="-1"
            class="rdp-presses__spark"
            :class="[
              week.leader === undefined ? '' : `rdp-presses__spark--${week.leader}`,
              index === at ? 'rdp-presses__spark--at' : '',
            ]"
            :style="{ blockSize: `${Math.max(week.height, 2)}%` }"
            :aria-current="index === at ? 'true' : undefined"
            :title="week.title"
            @click="go(index)"
          >
            <span class="rdp-presses__spark-name">{{ week.title }}</span>
          </button>
        </li>
      </ol>
      <input
        class="rdp-presses__slider"
        type="range"
        min="0"
        :max="weeks.length - 1"
        :value="at"
        :aria-label="`Semaine : ${current?.label ?? ''}`"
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
            <div class="rdp-presses__bar" data-test="bar" :style="{ inlineSize: `${side.width}%` }" />
          </div>
          <ol class="rdp-presses__articles">
            <li v-for="article in side.articles" :key="article.href + article.quote">
              <blockquote class="rdp-presses__quote">« {{ article.quote }} »</blockquote>
              <a class="rdp-presses__source" :href="article.href">— {{ article.handle }}</a>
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
                <a class="rdp-presses__source" :href="article.href">— {{ article.handle }}</a>
              </li>
            </ol>
          </article>
        </div>
      </details>
    </section>

    <nav class="rdp-presses__nav">
      <button
        type="button"
        class="rdp-presses__step"
        data-test="previous"
        :disabled="at === 0"
        @click="go(at - 1)"
      >
        Semaine précédente
      </button>
      <button
        type="button"
        class="rdp-presses__step"
        data-test="next"
        :disabled="at === weeks.length - 1"
        @click="go(at + 1)"
      >
        Semaine suivante
      </button>
    </nav>
  </main>
</template>
