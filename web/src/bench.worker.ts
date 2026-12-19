// Device speed test, run off the main thread so the page stays responsive.
// Integer work similar in spirit to an interpreter loop, for about 250 ms.
const DURATION_MS = 250;
let x = 0x12345678 | 0;
let ops = 0;
const end = performance.now() + DURATION_MS;
while (performance.now() < end) {
  for (let i = 0; i < 20000; i++) {
    x = (x ^ (x << 13)) | 0;
    x = (x ^ (x >>> 17)) | 0;
    x = (x ^ (x << 5)) | 0;
  }
  ops += 20000;
}
postMessage({ opsPerMs: ops / DURATION_MS, check: x });
