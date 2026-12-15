import { z } from 'zod';
import { estimatePayloadSchema } from './utils/estimateSchemas.js';

export type EstimateSaveRequest = z.infer<typeof estimatePayloadSchema>;
export type ApiResult<T> = { success: true; data: T } | { success: false; error: string };
export type ScheduleRates = EstimateSaveRequest['scheduleRates'];
