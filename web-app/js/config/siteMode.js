/**
 * LibraVault — site mode switch (SINGLE PLACE, client side).
 *
 * ════════════════════════════════════════════════════════════════════
 *  SAFE MODE — HOW TO TURN IT ON FOR EVERY VISITOR (e.g. AdSense review)
 * ════════════════════════════════════════════════════════════════════
 *  1. Change SAFE_MODE_DEFAULT below from `false` to `true`.
 *  2. Change the mirror constant SAFE_MODE_SERVER_DEFAULT in
 *     `functions/_safeMode.js` (repo root, next to web-app/) to `true`
 *     as well — that is what guards the /dl/ download proxy and the
 *     /sitemap-items.xml item sitemap on the server.
 *  3. Deploy (push). Both changes take effect for every visitor on
 *     the next page load — no per-browser setting can override them.
 *
 *  To go back to Full Mode, set both constants back to `false` and
 *  deploy again. Visitors keep whatever Safe/Full choice was saved
 *  in their own browser before (see "semantics" below).
 *
 *  ── Semantics ────────────────────────────────────────────────────
 *  SAFE_MODE_DEFAULT = false  (current, FULL MODE default)
 *    • Fresh visitors see the complete catalogue.
 *    • Admin → Site Mode toggle still works, but until Firebase is
 *      connected it is stored per browser (localStorage), so it only
 *      affects that one browser — it does NOT change the site for
 *      other visitors. Once Firebase is connected the toggle writes
 *      settings/site in Firestore and applies to everyone.
 *  SAFE_MODE_DEFAULT = true   (SAFE MODE forced site-wide)
 *    • Every visitor gets Safe Mode: only items with an explicit
 *      Creative Commons / public-domain license URL are searchable,
 *      viewable, playable, readable or downloadable. Direct links
 *      (/watch/:id, /audio/:id, /read/:id, /image/:id, /item/:id,
 *      /book/:id, /download, /dl/…) to unlicensed items show a
 *      "removed in Safe Mode" notice instead of the work.
 *    • The stored per-browser / Firestore safeMode value is NOT
 *      overwritten — it is simply overridden while this is `true`
 *      (dataService.getSettings applies the floor at read time), so
 *      flipping back to `false` restores the previous behaviour
 *      exactly. The admin toggle will appear ON and cannot turn Safe
 *      Mode off until this constant is set back to `false` + deploy.
 *
 *  Why a code constant instead of only the admin toggle? Until
 *  Firebase is connected there is no shared server-side settings
 *  store, so a deployed constant is the only switch that reaches
 *  every visitor (and the Cloudflare Functions in functions/).
 * ════════════════════════════════════════════════════════════════════
 */

/** false = Full Mode default · true = Safe Mode forced for everyone. */
export const SAFE_MODE_DEFAULT = false;

/**
 * Effective Safe Mode for a stored settings value: the deployed
 * constant is a floor — `true` here wins over any stored `false`,
 * while a stored `true` (admin toggle / Firestore) turns Safe Mode
 * on even when the deployed default is Full Mode.
 */
export function resolveSafeMode(storedSafeMode) {
  return SAFE_MODE_DEFAULT === true || storedSafeMode === true;
}
