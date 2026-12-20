/**
 * Scale a test's waiting time on slower test machines. WASMR_SLOW is a factor (for example 4 on
 * the Windows runners, where file reads and writes are several times slower than on Linux).
 */
export const slow = (ms: number): number => ms * Number(process.env.WASMR_SLOW ?? 1);
