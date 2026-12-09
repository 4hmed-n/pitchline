// voice comparison feature - compare two recordings side by side
// not sure if this is useful but seemed like a cool idea

import { dtw, summarizeComparison } from './dtw';
import { hzToSemitones } from './yin';

export interface ComparisonResult {
  dtwDistance: number;
  summary: string;
  correlation: number;
  avgPitchDiff: number;
}

/**
 * Compare two pitch contours.
 *
 * Returns DTW distance, summary, and some basic stats.
 */
export function compareContours(
  contour1: number[],
  contour2: number[]
): ComparisonResult {
  // filter out NaN values
  const valid1 = contour1.filter(f => !isNaN(f));
  const valid2 = contour2.filter(f => !isNaN(f));

  if (valid1.length === 0 || valid2.length === 0) {
    return {
      dtwDistance: Infinity,
      summary: 'Not enough data to compare',
      correlation: 0,
      avgPitchDiff: 0,
    };
  }

  // DTW distance
  const dtwResult = dtw(contour1, contour2);

  // correlation (simple pearson)
  const minLen = Math.min(valid1.length, valid2.length);
  const sliced1 = valid1.slice(0, minLen);
  const sliced2 = valid2.slice(0, minLen);

  const correlation = pearsonCorrelation(sliced1, sliced2);

  // average pitch difference
  const avg1 = sliced1.reduce((a, b) => a + b, 0) / sliced1.length;
  const avg2 = sliced2.reduce((a, b) => a + b, 0) / sliced2.length;
  const avgPitchDiff = Math.abs(avg1 - avg2);

  const summary = summarizeComparison(contour1, contour2, dtwResult);

  return {
    dtwDistance: dtwResult.distance,
    summary,
    correlation,
    avgPitchDiff,
  };
}

// simple pearson correlation
function pearsonCorrelation(x: number[], y: number[]): number {
  const n = x.length;
  if (n === 0) return 0;

  const sumX = x.reduce((a, b) => a + b, 0);
  const sumY = y.reduce((a, b) => a + b, 0);
  const sumXY = x.reduce((sum, xi, i) => sum + xi * y[i], 0);
  const sumX2 = x.reduce((sum, xi) => sum + xi * xi, 0);
  const sumY2 = y.reduce((sum, yi) => sum + yi * yi, 0);

  const numerator = n * sumXY - sumX * sumY;
  const denominator = Math.sqrt((n * sumX2 - sumX * sumX) * (n * sumY2 - sumY * sumY));

  if (denominator === 0) return 0;
  return numerator / denominator;
}
