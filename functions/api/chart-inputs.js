import { privateChart } from '../_chartGuard.js';
import { chartInputs } from '../_chartInputs.js';

// The chart uses its own staff check. Do not change membership or daily access.
export function onRequestGet(context) {
  return privateChart(context, chartInputs);
}
export const onRequest = onRequestGet;
