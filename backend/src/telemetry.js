import { context, propagation, trace, SpanStatusCode } from '@opentelemetry/api';

let sdk = null;

export async function startTelemetry() {
  if (process.env.OTEL_ENABLED !== 'true') return;
  const { NodeSDK } = await import('@opentelemetry/sdk-node');
  sdk = new NodeSDK();
  await sdk.start();
}

export async function stopTelemetry() {
  if (sdk) await sdk.shutdown();
}

// Record request duration and status without capturing bodies, tokens or query strings.
export function requestTelemetry(req, res, next) {
  if (!sdk) return next();
  const tracer = trace.getTracer('rmc-api');
  const parent = propagation.extract(context.active(), req.headers);
  const span = tracer.startSpan(`HTTP ${req.method}`, {
    attributes: { 'http.request.method': req.method },
  }, parent);
  res.once('finish', () => {
    span.setAttribute('http.response.status_code', res.statusCode);
    if (res.statusCode >= 500) span.setStatus({ code: SpanStatusCode.ERROR });
    span.end();
  });
  res.once('close', () => { if (!res.writableFinished) span.end(); });
  return context.with(trace.setSpan(parent, span), next);
}
