/**
 * Dynamic Time Warping (DTW) for comparing pitch contours.
 *
 * Computes the optimal alignment between two sequences and returns the
 * normalized DTW distance.
 */

export interface DtwResult {
  /** Normalized DTW distance (Euclidean in semitone space). */
  distance: number;
  /** Alignment path as [i, j] pairs. */
  path: Array<[number, number]>;
}

/**
 * Compute DTW distance between two pitch contours.
 *
 * @param x - First contour (array of semitones, NaN for unvoiced).
 * @param y - Second contour (array of semitones, NaN for unvoiced).
 * @returns DTW result with normalized distance and alignment path.
 */
export function dtw(x: number[], y: number[]): DtwResult {
  const n = x.length;
  const m = y.length;

  // Cost matrix
  const cost = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(Infinity));
  cost[0][0] = 0;

  // Fill cost matrix
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const xi = x[i - 1];
      const yj = y[j - 1];

      // Skip NaN values (unvoiced frames)
      if (isNaN(xi) || isNaN(yj)) {
        cost[i][j] = Infinity;
        continue;
      }

      const localCost = Math.abs(xi - yj); // Euclidean distance in semitone space
      cost[i][j] = localCost + Math.min(cost[i - 1][j], cost[i][j - 1], cost[i - 1][j - 1]);
    }
  }

  // Backtrack to find optimal path
  const path: Array<[number, number]> = [];
  let i = n;
  let j = m;

  while (i > 0 && j > 0) {
    path.unshift([i - 1, j - 1]);

    const minPrev = Math.min(cost[i - 1][j], cost[i][j - 1], cost[i - 1][j - 1]);
    if (cost[i - 1][j - 1] === minPrev) {
      i -= 1;
      j -= 1;
    } else if (cost[i - 1][j] === minPrev) {
      i -= 1;
    } else {
      j -= 1;
    }
  }

  // Normalize by path length
  const distance = cost[n][m] / path.length;

  return { distance, path };
}

/**
 * Generate a plain-language summary comparing two pitch contours.
 */
export function summarizeComparison(x: number[], y: number[], dtwResult: DtwResult): string {
  const { distance } = dtwResult;

  // Find the timing of the largest rise in each contour
  const findLargestRise = (contour: number[]): { index: number; rise: number } | null => {
    let maxRise = 0;
    let maxIndex = -1;
    for (let i = 1; i < contour.length; i++) {
      if (!isNaN(contour[i]) && !isNaN(contour[i - 1])) {
        const rise = contour[i] - contour[i - 1];
        if (rise > maxRise) {
          maxRise = rise;
          maxIndex = i;
        }
      }
    }
    return maxIndex >= 0 ? { index: maxIndex, rise: maxRise } : null;
  };

  const riseX = findLargestRise(x);
  const riseY = findLargestRise(y);

  let summary = `DTW distance: ${distance.toFixed(2)} semitones. `;

  if (riseX && riseY) {
    const timingDiff = riseX.index - riseY.index;
    if (timingDiff > 0) {
      summary += `Your contour rises later than the reference. `;
    } else if (timingDiff < 0) {
      summary += `Your contour rises earlier than the reference. `;
    } else {
      summary += `Both contours rise at similar times. `;
    }
  }

  // Compare overall range
  const validX = x.filter((v) => !isNaN(v));
  const validY = y.filter((v) => !isNaN(v));
  if (validX.length > 0 && validY.length > 0) {
    const rangeX = Math.max(...validX) - Math.min(...validX);
    const rangeY = Math.max(...validY) - Math.min(...validY);
    if (Math.abs(rangeX - rangeY) > 2) {
      summary += rangeX > rangeY ? `Your pitch range is wider. ` : `Your pitch range is narrower. `;
    }
  }

  return summary.trim();
}
