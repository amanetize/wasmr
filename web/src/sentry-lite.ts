// The only Sentry functions wasmr uses, imported by name so the bundle leaves out the rest
// of the SDK (session replay, feedback widgets, tracing). Loaded on demand by errors.ts.
export { captureException, captureMessage, init } from "@sentry/browser";
