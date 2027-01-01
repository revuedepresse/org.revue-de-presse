type HeadTag = { name?: string; property?: string; content: string };

// Title, description and the social-card tags that mirror them. nuxt.config.ts
// supplies the same strings as a site-wide default, and Unhead replaces a meta
// tag of the same name or property, so naming them here is what stops every
// address sharing one title and one snippet.
export const headTextFor = (
  title: string,
  description: string,
  canonical: string,
): { title: string; meta: HeadTag[] } => ({
  title,
  meta: [
    { name: 'description', content: description },
    { property: 'og:title', content: title },
    { property: 'og:description', content: description },
    { property: 'og:url', content: canonical },
    { name: 'twitter:title', content: title },
    { name: 'twitter:description', content: description },
  ],
});
