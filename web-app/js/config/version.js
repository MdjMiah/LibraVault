/**
 * LibraVault app version — single source of truth.
 *
 * Kept in its own tiny module (not js/data/updates.js) so the shell
 * can show the version badge without downloading the whole update
 * history on first paint; js/data/updates.js re-exports this for the
 * /updates page. On a release bump: update APP_VERSION here AND add
 * the matching entry at the top of UPDATES in js/data/updates.js.
 */
export const APP_VERSION = '1.11.3';
