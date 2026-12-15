import { z } from 'zod';

// Keep older estimate fields intact while validating the API boundary.
export const estimatePayloadSchema = z.object({
  title: z.string().trim().min(1).max(255),
  estimateData: z.record(z.string(), z.unknown()),
  scheduleRates: z.record(z.string(), z.number().finite().nonnegative()),
}).passthrough();
