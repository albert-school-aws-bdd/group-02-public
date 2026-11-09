// Safari cannot iterate a ReadableStream with "for await"; pdf.js does it in its worker. Add the missing iterator, then load the worker.
if (typeof ReadableStream !== "undefined" && !ReadableStream.prototype[Symbol.asyncIterator]) {
  const iter = async function* () {
    const reader = this.getReader();
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) return;
        yield value;
      }
    } finally {
      reader.releaseLock();
    }
  };
  Object.defineProperty(ReadableStream.prototype, Symbol.asyncIterator, { value: iter, writable: true, configurable: true });
}
await import("./pdf.worker.legacy.min.mjs");
