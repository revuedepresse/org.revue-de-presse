<template>
  <section class="rdp-cards" tabindex="-1" @keydown="onKey">
    <header class="rdp-cards__header">
      <h1 class="rdp-cards__title">{{ heading }}</h1>
      <p class="rdp-cards__note">{{ note }}</p>
      <p class="rdp-cards__score">
        {{ right }} / {{ answered }} <span class="rdp-cards__score-label">{{ t('theme-cards.score') }}</span>
      </p>
    </header>

    <p class="rdp-cards__live" role="status">{{ liveMessage }}</p>

    <article class="rdp-card" v-if="!!card" :key="card.topic">
      <p class="rdp-card__position">{{ card.position }}</p>
      <h2 class="rdp-card__topic">{{ card.topic }}</h2>

      <div class="rdp-card__quiz" v-if="!shown">
        <p class="rdp-card__question">{{ card.question }}</p>
        <div class="rdp-card__choices">
          <button
            type="button"
            class="rdp-card__choice"
            :key="choice.label"
            v-for="choice in card.choices"
            @click="answer(choice.label)"
          >
            {{ choice.label }}
          </button>
        </div>
        <button type="button" class="rdp-card__skip" @click="skip">{{ t('theme-cards.reveal') }}</button>
      </div>

      <div class="rdp-card__reveal" v-else>
        <p class="rdp-card__judgement" v-if="!!judgement">{{ judgement }}</p>

        <div
          class="rdp-card__side"
          :key="side.year"
          v-for="(side, index) in card.sides"
          :data-side="index === 0 ? 'left' : 'right'"
        >
          <p class="rdp-card__side-head">
            <span class="rdp-card__year">{{ side.year }}</span>
            <span class="rdp-card__count">{{ side.count }}</span>
            <span class="rdp-card__articles">{{ side.articles }}</span>
          </p>
          <span
            class="rdp-card__bar"
            :style="`--bar: ${side.width}`"
            aria-hidden="true"
          ></span>
          <figure class="rdp-card__headline" v-if="!!side.headline">
            <blockquote class="rdp-card__quote">{{ side.headline.quote }}</blockquote>
            <figcaption class="rdp-card__source">
              <a :href="side.headline.href">{{ side.headline.source }}</a>
            </figcaption>
          </figure>
        </div>

        <p class="rdp-card__verdict">{{ card.verdict }}</p>
      </div>

      <nav class="rdp-card__nav" aria-label="Thèmes">
        <button
          type="button"
          class="rdp-card__previous"
          :disabled="at === 0"
          @click="move(-1)"
        >
          ← Précédent
        </button>
        <button
          type="button"
          class="rdp-card__next"
          :disabled="at >= cards.length - 1"
          @click="move(1)"
        >
          Suivant →
        </button>
      </nav>
    </article>
  </section>
</template>

<script setup lang="ts">
import { t } from '../utils/i18n';
import { computed, ref } from 'vue';

type CardHeadline = { quote: string; source: string; href: string; day: string };

type CardSide = {
  year: string;
  count: string;
  articles: string;
  width: number;
  headline?: CardHeadline;
};

type CardChoice = { label: string; correct: boolean };

type ThemeCard = {
  topic: string;
  position: string;
  question: string;
  choices: CardChoice[];
  answer: 'left' | 'right' | 'level';
  sides: CardSide[];
  verdict: string;
};

export type ThemeCardsProps = {
  heading: string;
  note: string;
  cards: ThemeCard[];
};

const props = defineProps<ThemeCardsProps>();

const at = ref(0);
// What the reader answered, per card. A card that was skipped is revealed
// without an answer, so skipping never counts against the score.
const answers = ref(new Map<number, string>());
const skipped = ref(new Set<number>());

const card = computed(() => props.cards[at.value]);
const shown = computed(() => answers.value.has(at.value) || skipped.value.has(at.value));

const answered = computed(() => answers.value.size);
const right = computed(() => {
  let count = 0;
  for (const [index, label] of answers.value) {
    if (props.cards[index]?.choices.find((choice) => choice.label === label)?.correct) count += 1;
  }
  return count;
});

const judgement = computed(() => {
  const given = answers.value.get(at.value);
  if (given === undefined || !card.value) return '';
  const choice = card.value.choices.find((candidate) => candidate.label === given);
  if (choice?.correct) {
    return card.value.answer === 'level'
      ? 'Bien vu : les deux années sont au coude à coude.'
      : 'Bien vu.';
  }
  const correct = card.value.choices.find((candidate) => candidate.correct);
  return `Raté : c’était ${correct?.label}.`;
});

// Present on load and never swapped out, so a reader using a screen reader
// hears the reveal rather than finding it by hunting.
const liveMessage = computed(() => {
  if (!card.value) return '';
  if (!shown.value) return `${card.value.topic}. ${card.value.question}`;
  const [left, rightSide] = card.value.sides;
  return `${card.value.topic} : ${left?.year} ${left?.count}, ${rightSide?.year} ${rightSide?.count}. ${card.value.verdict}. ${judgement.value}`;
});

const answer = (label: string): void => {
  answers.value = new Map(answers.value).set(at.value, label);
};

const skip = (): void => {
  skipped.value = new Set(skipped.value).add(at.value);
};

const move = (by: number): void => {
  at.value = Math.min(Math.max(at.value + by, 0), props.cards.length - 1);
};

const onKey = (event: KeyboardEvent): void => {
  if (event.key === 'ArrowRight') {
    event.preventDefault();
    move(1);
  }
  if (event.key === 'ArrowLeft') {
    event.preventDefault();
    move(-1);
  }
};
</script>
