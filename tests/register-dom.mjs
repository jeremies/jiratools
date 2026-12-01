import { JSDOM } from 'jsdom';

if (typeof globalThis.document === 'undefined') {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', {
    url: 'http://localhost/',
  });

  const { window } = dom;
  const skipKeys = new Set(['undefined', 'Infinity', 'NaN', 'globalThis', 'navigator']);

  for (const key of Object.getOwnPropertyNames(window)) {
    if (skipKeys.has(key) || key in globalThis) continue;
    try {
      Object.defineProperty(globalThis, key, {
        configurable: true,
        enumerable: true,
        get: () => window[key],
      });
    } catch {
      // Skip restricted properties
    }
  }

  for (const [key, value] of Object.entries({
    window,
    document: window.document,
    localStorage: window.localStorage,
    sessionStorage: window.sessionStorage,
    getComputedStyle: window.getComputedStyle.bind(window),
  })) {
    try {
      Object.defineProperty(globalThis, key, {
        configurable: true,
        enumerable: true,
        writable: true,
        value,
      });
    } catch {
      // Skip read-only globals
    }
  }
}
