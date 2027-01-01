<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>

<style>
@import '@tokens/tokens.css';
@import '@design-system-css';

@font-face {
  font-family: 'Signika';
  src: url('/fonts/signika-regular.woff2') format('woff2');
  font-weight: 400;
  font-style: normal;
  font-display: swap;
}
@font-face {
  font-family: 'Roboto';
  src: url('/fonts/roboto-regular.woff2') format('woff2');
  font-weight: 400;
  font-style: normal;
  font-display: swap;
}

/* Android's own Roboto, where Arial is missing: the later face of a name is
   tried first. */
@font-face {
  font-family: 'Signika Fallback';
  src: local('Roboto'), local('Roboto Regular'), local('Roboto-Regular');
  size-adjust: 95.94%;
  ascent-override: 94.103%;
  descent-override: 29.468%;
  line-gap-override: 0%;
}
@font-face {
  font-family: 'Roboto Fallback';
  src: local('Roboto'), local('Roboto Regular'), local('Roboto-Regular');
  size-adjust: 97.87%;
  ascent-override: 105.721%;
  descent-override: 29.087%;
  line-gap-override: 0%;
}
/* Arial standing in for each web font at that font's own metrics, so the swap
   font-display asks for changes glyphs without changing line boxes. The
   percentages are measured from the shipped woff2 files, not estimated. */
@font-face {
  font-family: 'Signika Fallback';
  src: local('Arial'), local('Liberation Sans'), local('Arimo');
  size-adjust: 94.68%;
  ascent-override: 95.374%;
  descent-override: 29.89%;
  line-gap-override: 0%;
}
@font-face {
  font-family: 'Roboto Fallback';
  src: local('Arial'), local('Liberation Sans'), local('Arimo');
  size-adjust: 97.48%;
  ascent-override: 106.176%;
  descent-override: 29.237%;
  line-gap-override: 0%;
}
html,
body,
#__nuxt {
  margin: 0;
  padding: 0;
  background: var(--color-taupe-grey);
  font-family: Roboto, 'Roboto Fallback', sans-serif;
}
</style>
