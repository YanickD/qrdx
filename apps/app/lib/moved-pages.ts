/**
 * Site pages (outside the docs, which have lib/docs-redirects.ts) that moved
 * to a new URL. next.config.ts serves each as a permanent (308) redirect on
 * QRdx's own hosts only, so a custom domain's short link with the same path
 * is never taken over. Keep an entry for as long as the old URL may be
 * linked from somewhere.
 */
export interface MovedPage {
  source: string;
  destination: string;
  permanent: true;
}

export const MOVED_PAGES: readonly MovedPage[] = [
  // Flam's story was a blog post (live from 2026-11-13) before customer
  // stories got their own section.
  {
    source: "/blog/flam-branded-qr-codes",
    destination: "/customers/flam",
    permanent: true,
  },
  // The 3D scenes moved under the playground (owner, 16 Dec 2026), in every
  // language, and their embed with them. Next keeps the query (the scene
  // and its look); the browser keeps the #link, which never reaches a server.
  {
    source: "/qr-scenes",
    destination: "/playground/scenes",
    permanent: true,
  },
  {
    source: "/qr-scenes/embed",
    destination: "/playground/scenes/embed",
    permanent: true,
  },
];

/**
 * Translated pages that moved: each language's old URL (/es/qr-scenes) to
 * the same language's new one (/es/playground/scenes), query kept, as a 308
 * on QRdx's own hosts (next.config.ts puts the languages in front).
 */
export const MOVED_TRANSLATED_PAGES: readonly MovedPage[] = [
  {
    source: "/qr-scenes",
    destination: "/playground/scenes",
    permanent: true,
  },
];
