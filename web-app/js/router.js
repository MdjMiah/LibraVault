/**
 * Clean History API Router with automatic file:// hash fallback
 * Supports semantic SEO routes: /, /books, /audio, /video, /images,
 * /search, /item/:id, /watch/:id, /audio/:id, /read/:id, /image/:id,
 * /creator/:name, /library, /tools, /settings
 */

const useHashMode = window.location.protocol === 'file:';

export class Router {
  constructor() {
    this.routes = [];
    this.currentCleanup = null;
    this.onRouteChange = null;
    this.notFoundHandler = null;
    this.scrollPositions = new Map();
    this.entrySeq = 0;
    this.currentEntry = 0;
    this.started = false;
  }

  add(pattern, handler) {
    const paramNames = [];
    const regexStr = pattern
      .replace(/\//g, '\\/')
      .replace(/:([A-Za-z0-9_]+)/g, (_, name) => {
        paramNames.push(name);
        return '([^/]+)';
      });
    this.routes.push({
      pattern,
      regex: new RegExp(`^${regexStr}\\/?$`),
      paramNames,
      handler
    });
  }

  getCurrentPath() {
    if (useHashMode) {
      const h = window.location.hash.replace(/^#/, '');
      return h || '/';
    }
    return (window.location.pathname || '/') + (window.location.search || '');
  }

  setNotFound(handler) { this.notFoundHandler = handler; }

  navigate(path, { replace = false } = {}) {
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    if (!replace && cleanPath === this.getCurrentPath()) return; // same page: no-op
    if (useHashMode) {
      if (replace) window.location.replace(`#${cleanPath}`);
      else window.location.hash = cleanPath;
    } else {
      this.scrollPositions.set(this.currentEntry, window.scrollY);
      if (replace) window.history.replaceState({ lvEntry: this.currentEntry }, '', cleanPath);
      else { this.currentEntry = ++this.entrySeq; window.history.pushState({ lvEntry: this.currentEntry }, '', cleanPath); }
      this.resolve();
    }
  }

  start(onRouteChange) {
    this.onRouteChange = onRouteChange;

    if (useHashMode) {
      window.addEventListener('hashchange', () => this.resolve());
    } else {
      if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
      window.addEventListener('popstate', (e) => {
        this.scrollPositions.set(this.currentEntry, window.scrollY);
        this.currentEntry = e.state?.lvEntry ?? 0;
        this.resolve({ restoreScroll: true });
      });
    }

    // Intercept internal links marked with data-nav
    document.addEventListener('click', (e) => {
      const anchor = e.target.closest('a[data-nav]');
      if (!anchor) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      const href = anchor.getAttribute('href');
      if (!href || href.startsWith('http') || href.startsWith('mailto:')) return;
      e.preventDefault();
      this.navigate(href);
    });

    this.resolve();
  }

  async resolve({ restoreScroll = false } = {}) {
    if (typeof this.currentCleanup === 'function') {
      try { this.currentCleanup(); } catch {}
      this.currentCleanup = null;
    }

    const fullPath = this.getCurrentPath();
    const [pathname, searchStr = ''] = fullPath.split('?');
    const query = new URLSearchParams(searchStr);

    let matched = null;
    let params = {};

    for (const route of this.routes) {
      const m = route.regex.exec(pathname || '/');
      if (m) {
        matched = route;
        route.paramNames.forEach((name, idx) => {
          // Safe decode: a malformed % escape in a shared link
          // (/tag/100%zz) must not throw and blank the page.
          const raw = m[idx + 1] || '';
          try { params[name] = decodeURIComponent(raw); } catch { params[name] = raw; }
        });
        break;
      }
    }

    const isNotFound = !matched;
    if (!matched) {
      matched = this.notFoundHandler ? { handler: this.notFoundHandler } : this.routes[0];
    }

    const pageRoot = document.getElementById('page-root');
    if (pageRoot) {
      pageRoot.classList.remove('full-bleed');
      const y = restoreScroll ? (this.scrollPositions.get(this.currentEntry) || 0) : 0;
      window.scrollTo({ top: y, behavior: 'instant' });
    }

    if (this.onRouteChange) this.onRouteChange(pathname || '/', query);

    if (matched && pageRoot) {
      const maybeCleanup = await matched.handler({
        root: pageRoot,
        params,
        query,
        pathname: pathname || '/',
        isNotFound,
        navigate: (p, opts) => this.navigate(p, opts)
      });
      if (typeof maybeCleanup === 'function') {
        this.currentCleanup = maybeCleanup;
      }
      // Move keyboard/screen-reader focus to the new page (not on first load)
      if (this.started) { pageRoot.setAttribute('tabindex', '-1'); pageRoot.focus({ preventScroll: true }); }
      this.started = true;
      if (restoreScroll) window.scrollTo({ top: this.scrollPositions.get(this.currentEntry) || 0, behavior: 'instant' });
    }
  }
}
