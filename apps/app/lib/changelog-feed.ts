// The changelog's anchors. The entries (content/changelog/*.mdx) are shown
// on qrdx.dev/changelogs by the marketing site, which compiles them and this
// file from the core. Pure and client-safe.

/** An entry's id on /changelogs, so a link lands on it. */
export function changelogAnchor(slugs: readonly string[]): string {
  return slugs.join("-");
}
