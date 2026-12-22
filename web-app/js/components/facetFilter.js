/**
 * Shared collection stats + checkbox facet filters (creator / language
 * pages). Facet values are aggregated from the works already loaded on
 * the page (counts are therefore "in loaded works", never presented as
 * archive-wide totals), shown top-10 first with a Show more expand.
 * Multiple values inside one facet combine with OR (standard faceted
 * search: ticking more tags broadens), while different facets combine
 * with AND in the caller's query.
 */
import { escapeHtml, formatCount, icon } from '../utils/format.js?v=20261222c';

/** 1.2K / 1.2M / 1.2B short count (formatCount stops at M). */
export function formatApproxCount(num) {
  const n = Number(num);
  if (!Number.isFinite(n) || n <= 0) return '0';
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}B`;
  return formatCount(n);
}

/**
 * Aggregate facet values from loaded docs.
 * pick(doc) -> string | string[] of raw values. Per-doc duplicates and
 * case variants count once; display keeps the first-seen casing.
 * Returns [{ value, count }] sorted by count desc, then value asc.
 */
export function aggregateFacetValues(docs, pick, { limit = 40, maxLength = 60 } = {}) {
  const byKey = new Map();
  (docs || []).forEach((doc) => {
    const raw = pick(doc);
    const values = Array.isArray(raw) ? raw : [raw];
    const seenInDoc = new Set();
    values.forEach((v) => {
      const value = String(v || '').trim();
      if (!value || value.length > maxLength) return;
      const key = value.toLowerCase();
      if (seenInDoc.has(key)) return;
      seenInDoc.add(key);
      const entry = byKey.get(key) || { value, count: 0 };
      entry.count += 1;
      byKey.set(key, entry);
    });
  });
  return [...byKey.values()]
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value))
    .slice(0, limit);
}

/**
 * Checkbox list HTML for one facet. Selected values that are not in
 * the aggregated list (e.g. arrived via URL / custom text) are pinned
 * first with no count, so they can always be unticked. Rows past the
 * first 10 start hidden behind a Show more button.
 */
export function facetCheckboxListHtml({
  name,
  items = [],
  selected = [],
  labelFor = (v) => v,
  emptyText = 'No options in the loaded works yet — type one below.'
} = {}) {
  const selectedKeys = new Set(selected.map((v) => String(v).toLowerCase()));
  const itemKeys = new Set(items.map((i) => i.value.toLowerCase()));
  const pinned = selected
    .filter((v) => !itemKeys.has(String(v).toLowerCase()))
    .map((value) => ({ value: String(value), count: null }));
  const rows = [...pinned, ...items];
  if (!rows.length) return `<p class="facet-empty">${escapeHtml(emptyText)}</p>`;
  const rowHtml = (item, idx) => `
    <label class="facet-check"${idx >= 10 ? ' hidden' : ''}>
      <input type="checkbox" data-facet="${escapeHtml(name)}" value="${escapeHtml(item.value)}"${selectedKeys.has(item.value.toLowerCase()) ? ' checked' : ''} />
      <span class="facet-check-label">${escapeHtml(labelFor(item.value))}</span>
      ${item.count === null ? '' : `<span class="facet-check-count" title="${item.count} of the loaded works">${item.count}</span>`}
    </label>`;
  const extra = rows.length - 10;
  return `
    <div class="facet-check-list" data-facet-list="${escapeHtml(name)}">
      ${rows.map(rowHtml).join('')}
      ${extra > 0 ? `<button type="button" class="facet-more" data-facet-more="${escapeHtml(name)}" aria-expanded="false">Show more (${extra} more)</button>` : ''}
    </div>`;
}

/** Delegated Show more / Show less for every facet list in scope. Bind once. */
export function bindFacetExpand(scope) {
  if (!scope || scope.dataset.facetExpandBound) return;
  scope.dataset.facetExpandBound = '1';
  scope.addEventListener('click', (e) => {
    const btn = e.target.closest?.('[data-facet-more]');
    if (!btn || !scope.contains(btn)) return;
    const list = btn.closest('[data-facet-list]');
    if (!list) return;
    const expanding = btn.getAttribute('aria-expanded') !== 'true';
    list.querySelectorAll('.facet-check').forEach((row, idx) => {
      if (idx >= 10) row.hidden = !expanding;
    });
    btn.setAttribute('aria-expanded', String(expanding));
    const extra = list.querySelectorAll('.facet-check').length - 10;
    btn.textContent = expanding ? 'Show less' : `Show more (${extra} more)`;
  });
}

/** Currently ticked values for one facet inside scope. */
export function readFacetSelection(scope, name) {
  if (!scope) return [];
  return [...scope.querySelectorAll(`input[type="checkbox"][data-facet="${name}"]:checked`)]
    .map((input) => input.value.trim())
    .filter(Boolean);
}

/**
 * Solr clause for one facet: values OR-ed together, e.g.
 * (subject:("fiction") OR subject:("history")). Empty when no values.
 */
export function facetClause(field, values, sanitize) {
  const clauses = (values || [])
    .map((v) => sanitize(v))
    .filter(Boolean)
    .map((v) => `${field}:("${v}")`);
  return clauses.length ? `(${clauses.join(' OR ')})` : '';
}

/** Repeated URL params (?tag=a&tag=b) -> deduped, capped value list. */
export function parseMultiParam(query, key, { maxLength = 80, maxCount = 8 } = {}) {
  if (!query?.getAll) return [];
  const out = [];
  const seen = new Set();
  query.getAll(key).forEach((raw) => {
    const value = String(raw || '').trim().slice(0, maxLength);
    const k = value.toLowerCase();
    if (value && !seen.has(k) && out.length < maxCount) {
      seen.add(k);
      out.push(value);
    }
  });
  return out;
}

/** Add a custom typed value to a selection (deduped, capped). */
export function withCustomValue(selected, custom, { maxLength = 80, maxCount = 8 } = {}) {
  const value = String(custom || '').trim().slice(0, maxLength);
  if (!value) return selected;
  if (selected.some((v) => v.toLowerCase() === value.toLowerCase())) return selected;
  return [...selected, value].slice(0, maxCount);
}

/**
 * Header stats pills: live total item count (searchArchive numFound)
 * plus an honestly-labelled approximate downloads figure — the sum of
 * the top/loaded works' downloads only, never a claimed grand total.
 * Downloads pill is omitted when no download data came back.
 */
export function renderCollectionStats(el, { numFound, docs = [], worksLabel = 'works' } = {}) {
  if (!el) return;
  const total = Number(numFound);
  if (!Number.isFinite(total) || total < 0) { el.innerHTML = ''; return; }
  const sum = (docs || []).reduce((acc, d) => acc + (Number(d?.downloads) || 0), 0);
  const topN = (docs || []).length;
  const coversAll = total > 0 && topN >= total;
  el.innerHTML = `
    <span class="stat-pill mono-tabular">${icon('books', 14)} ${total.toLocaleString()} ${escapeHtml(worksLabel)}</span>
    ${sum > 0 ? `<span class="stat-pill mono-tabular" title="Approximate: downloads of the ${coversAll ? 'loaded' : `top ${topN}`} works added together (${sum.toLocaleString()}). The full total across every work is higher.">${icon('download', 14)} ≈${formatApproxCount(sum)} downloads <span class="stat-note">approx.${coversAll ? '' : ` · top ${topN}`}</span></span>` : ''}
  `;
}
