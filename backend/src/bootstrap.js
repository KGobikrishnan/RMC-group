import './config/env.js';
import { startTelemetry } from './telemetry.js';

await startTelemetry();
await import('./server.js');
