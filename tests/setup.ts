if (typeof window === 'undefined') {
  Object.defineProperty(globalThis, 'window', { configurable: true, value: {
    location: { origin: 'http://127.0.0.1:4173' },
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
    setInterval: globalThis.setInterval.bind(globalThis),
    clearInterval: globalThis.clearInterval.bind(globalThis),
  } });
}
