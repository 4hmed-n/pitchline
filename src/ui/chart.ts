/**
 * Pitch contour chart renderer.
 *
 * Draws pitch contours (in semitones) on a canvas, with optional reference contour.
 */

export interface ChartOptions {
  width: number;
  height: number;
  /** Reference contour (semitones, NaN for unvoiced). */
  reference?: number[];
  /** Recorded contour (semitones, NaN for unvoiced). */
  recorded?: number[];
  /** Time axis (seconds). */
  times?: number[];
}

export function drawPitchChart(canvas: HTMLCanvasElement, options: ChartOptions): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const { width, height, reference, recorded, times } = options;
  canvas.width = width;
  canvas.height = height;

  // Clear
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, width, height);

  // Find y-axis range
  const allValues = [...(reference ?? []), ...(recorded ?? [])].filter((v) => !isNaN(v));
  if (allValues.length === 0) return;

  const minY = Math.min(...allValues) - 2;
  const maxY = Math.max(...allValues) + 2;
  const yRange = maxY - minY || 1;

  const maxTime = times ? Math.max(...times) : 1;

  // Draw grid
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = (i / 4) * height;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Draw reference contour
  if (reference && reference.length > 0) {
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    let started = false;
    for (let i = 0; i < reference.length; i++) {
      const v = reference[i];
      if (isNaN(v)) {
        started = false;
        continue;
      }
      const x = times ? (times[i] / maxTime) * width : (i / reference.length) * width;
      const y = height - ((v - minY) / yRange) * height;
      if (!started) {
        ctx.moveTo(x, y);
        started = true;
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Draw recorded contour
  if (recorded && recorded.length > 0) {
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    let started = false;
    for (let i = 0; i < recorded.length; i++) {
      const v = recorded[i];
      if (isNaN(v)) {
        started = false;
        continue;
      }
      const x = times ? (times[i] / maxTime) * width : (i / recorded.length) * width;
      const y = height - ((v - minY) / yRange) * height;
      if (!started) {
        ctx.moveTo(x, y);
        started = true;
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
  }

  // Legend
  ctx.font = '12px sans-serif';
  ctx.fillStyle = '#64748b';
  ctx.fillText('— Reference', 10, 20);
  ctx.fillStyle = '#3b82f6';
  ctx.fillText('— Recorded', 10, 35);
}
