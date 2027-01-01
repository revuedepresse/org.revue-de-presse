export type ViewKey =
  | 'main'
  | 'archive'
  | 'legal'
  | 'terms'
  | 'contact'
  | 'support'
  | 'sources'
  | 'newsletter'
  | 'newsletter-coop-medias'
  | 'newsletter-us'
  | 'accessibility'
  | 'sitemap'
  | 'year-review';

declare module '#app' {
  interface PageMeta {
    /** Panel the shared AppShell (layouts/default.vue) shows for this route. */
    view?: ViewKey;
    emptyMessageKey?: string;
  }
}

export {};
