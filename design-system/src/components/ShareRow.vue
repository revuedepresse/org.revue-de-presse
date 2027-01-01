<template>
  <nav v-if="ways.length > 0" class="rdp-share" :aria-label="t('share.label', {}, locale)">
    <p class="rdp-share__lead">{{ t('share.lead', { year: year ?? '' }, locale) }}</p>
    <ul class="rdp-share__ways" data-test="share-social">
      <li v-for="way in social" :key="way.key">
        <a
          :data-test="`share-${way.key}`"
          class="rdp-share__way"
          :href="way.href"
          :rel="way.away ? 'noreferrer noopener' : undefined"
          :target="way.away ? '_blank' : undefined"
        >
          <svg
            class="rdp-share__mark"
            :viewBox="way.box"
            fill="currentColor"
            aria-hidden="true"
            focusable="false"
            v-html="way.body"
          ></svg>
          <span>{{ way.name }}</span>
        </a>
      </li>
      <li>
        <button
          type="button"
          data-test="share-copy"
          class="rdp-share__way"
          :data-copied="copied ? 'true' : 'false'"
          @click="copy"
        >
          <svg
            class="rdp-share__mark"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
            focusable="false"
          >
            <path
              d="M16 1H4a2 2 0 0 0-2 2v14h2V3h12V1Zm3 4H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2Zm0 16H8V7h11v14Z"
            />
          </svg>
          <span>{{ copied ? t('share.copied', {}, locale) : t('share.copy', {}, locale) }}</span>
        </button>
      </li>
    </ul>
    <ul class="rdp-share__ways" data-test="share-direct">
      <li v-for="way in direct" :key="way.key">
        <a
          :data-test="`share-${way.key}`"
          class="rdp-share__way"
          :href="way.href"
          :rel="way.away ? 'noreferrer noopener' : undefined"
          :target="way.away ? '_blank' : undefined"
        >
          <svg
            class="rdp-share__mark"
            :viewBox="way.box"
            fill="currentColor"
            aria-hidden="true"
            focusable="false"
            v-html="way.body"
          ></svg>
          <span>{{ way.name }}</span>
        </a>
      </li>
    </ul>
  </nav>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { BLUESKY } from '../utils/bluesky';
import { t } from '../utils/i18n';
import type { Locale } from '../utils/i18n';

const props = defineProps<{ url: string; text: string; year?: number; locale?: Locale }>();

// The marks of the 2025 review, drawn in the page: the review carries no
// third-party script and asks nothing of a reader's browser to show one.
const MARKS: Record<string, { box: string; body: string }> = {
  bluesky: {
    box: '0 0 600 530',
    body: `<path d="m135.72 44.03c66.496 49.921 138.02 151.14 164.28 205.46 26.262-54.316 97.782-155.54 164.28-205.46 47.98-36.021 125.72-63.892 125.72 24.795 0 17.712-10.155 148.79-16.111 170.07-20.703 73.984-96.144 92.854-163.25 81.433 117.3 19.964 147.14 86.092 82.697 152.22-122.39 125.59-175.91-31.511-189.63-71.766-2.514-7.3797-3.6904-10.832-3.7077-7.8964-0.0174-2.9357-1.1937 0.51669-3.7077 7.8964-13.714 40.255-67.233 197.36-189.63 71.766-64.444-66.128-34.605-132.26 82.697-152.22-67.108 11.421-142.55-7.4491-163.25-81.433-5.9562-21.282-16.111-152.36-16.111-170.07 0-88.687 77.742-60.816 125.72-24.795z"/>`,
  },
  mastodon: {
    box: '0 0 24 24',
    body: `<path d="M23.268 5.313c-.35-2.578-2.617-4.61-5.304-5.004C17.51.242 15.792 0 11.813 0h-.03c-3.98 0-4.835.242-5.288.309C3.882.692 1.496 2.518.917 5.127.64 6.412.61 7.837.661 9.143c.074 1.874.088 3.745.26 5.611.118 1.24.325 2.47.62 3.68.55 2.237 2.777 4.098 4.96 4.857 2.336.792 4.849.923 7.256.38.265-.061.527-.132.786-.213.585-.184 1.27-.39 1.774-.753a.057.057 0 0 0 .023-.043v-1.809a.052.052 0 0 0-.02-.041.053.053 0 0 0-.046-.01 20.282 20.282 0 0 1-4.709.545c-2.73 0-3.463-1.284-3.674-1.818a5.593 5.593 0 0 1-.319-1.433.053.053 0 0 1 .066-.054c1.517.363 3.072.546 4.632.546.376 0 .75 0 1.125-.01 1.57-.044 3.224-.124 4.768-.422.038-.008.077-.015.11-.024 2.435-.464 4.753-1.92 4.989-5.604.008-.145.03-1.52.03-1.67.002-.512.167-3.63-.024-5.545zm-3.748 9.195h-2.561V8.29c0-1.309-.55-1.976-1.67-1.976-1.23 0-1.846.79-1.846 2.35v3.403h-2.546V8.663c0-1.56-.617-2.35-1.848-2.35-1.112 0-1.668.668-1.668 1.977v6.218H4.822V8.102c0-1.31.337-2.35 1.011-3.12.696-.77 1.608-1.164 2.74-1.164 1.311 0 2.302.5 2.962 1.498l.638 1.06.638-1.06c.66-.999 1.65-1.498 2.96-1.498 1.13 0 2.043.395 2.74 1.164.675.77 1.012 1.81 1.012 3.12z"/>`,
  },
  whatsapp: {
    box: '0 0 24 24',
    body: `<path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>`,
  },
  signal: {
    box: '0 0 128 128',
    body: `<path d="M64 0c3.32 0 6.582.253 9.766.74l-.916 5.931A58.5 58.5 0 0 0 64 6c-3.009 0-5.964.23-8.85.67L54.235.74A64.5 64.5 0 0 1 64 0m15.188 1.813-1.424 5.83a57.7 57.7 0 0 1 16.352 6.779l3.115-5.13a63.6 63.6 0 0 0-18.043-7.479m22.635 10.554-3.545 4.84a58.3 58.3 0 0 1 12.514 12.516l4.841-3.546a64.4 64.4 0 0 0-13.81-13.81m16.885 18.403-5.129 3.115a57.7 57.7 0 0 1 6.778 16.351l5.83-1.423a63.6 63.6 0 0 0-7.479-18.044Zm8.552 23.465-5.931.915A58.4 58.4 0 0 1 122 64c0 3.01-.229 5.965-.671 8.85l5.931.916c.487-3.184.74-6.446.74-9.766s-.253-6.581-.74-9.765m-13.681 39.881a57.7 57.7 0 0 0 6.778-16.352l5.83 1.424a63.6 63.6 0 0 1-7.48 18.043zm-2.787 4.162 4.841 3.546a64.4 64.4 0 0 1-13.81 13.809l-3.546-4.841a58.3 58.3 0 0 0 12.515-12.514m-16.677 15.301 3.116 5.129a63.6 63.6 0 0 1-18.044 7.479l-1.423-5.83a57.7 57.7 0 0 0 16.351-6.778m-21.265 7.75.915 5.931c-3.184.487-6.445.74-9.765.74s-6.582-.253-9.766-.74l.916-5.93c2.884.441 5.84.67 8.85.67a58.4 58.4 0 0 0 8.85-.671m-22.614-.971-1.424 5.829a63.5 63.5 0 0 1-13.823-5.125l-6.074 1.418-1.363-5.843 8.208-1.916 1.953.995a57.5 57.5 0 0 0 12.523 4.642m-27.748-2.54 1.363 5.843-10.411 2.43C6.51 127.707.293 121.489 1.91 114.56l2.429-10.411 5.843 1.363-2.43 10.412c-.606 2.598 1.726 4.93 4.324 4.324zm-11.125-17.37L5.52 99.085l1.418-6.074a63.6 63.6 0 0 1-5.125-13.824l5.829-1.423a57.6 57.6 0 0 0 4.642 12.523l.994 1.953zM6.67 72.85l-5.93.915A64.5 64.5 0 0 1 0 64c0-3.32.253-6.582.74-9.766l5.931.916A58.5 58.5 0 0 0 6 64c0 3.01.229 5.966.67 8.85m.973-22.614-5.83-1.424a63.6 63.6 0 0 1 7.48-18.043l5.129 3.115a57.7 57.7 0 0 0-6.779 16.352m9.565-20.513-4.84-3.546a64.4 64.4 0 0 1 13.809-13.81l3.546 4.84a58.3 58.3 0 0 0-12.515 12.515Zm16.677-15.302-3.116-5.129a63.6 63.6 0 0 1 18.044-7.48l1.423 5.83a57.7 57.7 0 0 0-16.351 6.78Z"/><path d="M116 64c0 28.719-23.281 52-52 52-9.11 0-17.672-2.342-25.117-6.457a3.3 3.3 0 0 0-2.351-.341L13.4 114.599l5.397-23.13a3.3 3.3 0 0 0-.34-2.352C14.341 81.671 12 73.109 12 64c0-28.719 23.281-52 52-52s52 23.281 52 52"/>`,
  },
  deltachat: {
    box: '0 0 48 48',
    body: `<defs><linearGradient id="dc-grad" x1="31.957" x2="-45.041" y1="29.751" y2="-18.592" gradientTransform="matrix(.93766 0 0 .93766 1.5426 1.72)" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#364e59"/><stop offset="1" stop-color="#364e59" stop-opacity="0"/></linearGradient></defs><path fill="#fff" stroke="#000" stroke-linejoin="round" stroke-opacity=".439" stroke-width=".574" d="m24.015 1.287c-12.549 0-22.728 10.179-22.728 22.728s10.179 22.728 22.728 22.728c14.338-0.343 9.614-4.703 23.698 0.969-7.546-13.002-1.083-13.33-0.969-23.698 0-12.549-10.179-22.728-22.728-22.728z"/><path fill="url(#dc-grad)" d="m23.982 5.31c-10.336.126-18.72 8.62-18.72 18.965 0 10.346 8.384 18.635 18.72 18.51 9.828-.04 7.517-5.49 18.38-.443-5.95-9.296.202-10.534.34-18.522 0-10.346-8.384-18.635-18.72-18.51z"/><path fill="#fff" d="m21.689 23.636q-1.028-1.151-2.858-2.755-2.015-1.768-2.714-2.776-.699-1.028-.699-2.241 0-1.809 1.686-2.837 1.686-1.049 4.4-1.049t4.729.925q2.035.925 2.035 2.55 0 .78-.493 1.295-.493.514-1.151.514-.946 0-2.22-1.419-1.296-1.439-2.2-2.015-.884-.596-2.077-.596-1.521 0-2.508.678-.966.679-.966 1.727 0 .987.802 1.85t4.132 3.146q3.557 2.447 5.017 3.824 1.48 1.378 2.405 3.351.925 1.974.925 4.174 0 3.865-2.734 6.826-2.714 2.94-6.353 2.94-3.31 0-5.592-2.364-2.282-2.364-2.282-6.312 0-3.803 2.508-6.353 2.529-2.549 6.209-3.084zm.905.946q-5.901.966-5.901 8.1 0 3.68 1.46 5.716 1.48 2.035 3.433 2.035 2.036 0 3.351-1.953 1.316-1.974 1.316-5.325 0-4.852-3.66-8.573z" transform="scale(1.0 .90)"/>`,
  },
  linkedin: {
    box: '0 0 24 24',
    body: `<path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>`,
  },
  email: {
    box: '0 0 24 24',
    body: `<path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/>`,
  },
};

// Where a review is posted for everyone, and where it is handed to someone:
// two different gestures, and two rows.
const POSTED = ['bluesky', 'mastodon', 'linkedin'];

const WAYS: { key: string; name: string; away: boolean }[] = [
  { key: 'bluesky', name: 'Bluesky', away: true },
  { key: 'mastodon', name: 'Mastodon', away: true },
  { key: 'whatsapp', name: 'WhatsApp', away: true },
  { key: 'signal', name: 'Signal', away: false },
  { key: 'deltachat', name: 'Delta Chat', away: false },
  { key: 'linkedin', name: 'LinkedIn', away: true },
  { key: 'email', name: 'E-mail', away: false },
];

const ways = computed(() => {
  const url = props.url.trim();
  if (url === '') return [];
  const said = encodeURIComponent(`${props.text}\n\n${url}`);
  const subject = encodeURIComponent(props.text);
  const addresses: Record<string, string> = {
    bluesky: `${BLUESKY}/intent/compose?text=${said}`,
    mastodon: `https://mastodonshare.com/?text=${said}`,
    whatsapp: `https://wa.me/?text=${said}`,
    // Signal and Delta Chat have no web intent: these open the app where it
    // is installed, and the system's own share sheet where it is not.
    signal: `sgnl://send?text=${said}`,
    deltachat: `mailto:?subject=${subject}&body=${said}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`,
    email: `mailto:?subject=${subject}&body=${said}`,
  };
  return WAYS.map((way) => ({
    ...way,
    href: addresses[way.key]!,
    box: MARKS[way.key]!.box,
    body: MARKS[way.key]!.body,
  }));
});

const social = computed(() => ways.value.filter((way) => POSTED.includes(way.key)));

const direct = computed(() => ways.value.filter((way) => !POSTED.includes(way.key)));

const copied = ref(false);

const copy = async (): Promise<void> => {
  const said = `${props.text}\n\n${props.url}`;
  try {
    await navigator.clipboard.writeText(said);
    copied.value = true;
    window.setTimeout(() => {
      copied.value = false;
    }, 2000);
  } catch {
    copied.value = false;
  }
};
</script>
