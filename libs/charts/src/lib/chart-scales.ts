export interface ChartPoint {
  label: string;
  value: number;
}

export interface ChartSeries {
  id: string;
  name: string;
  color: string;
  points: ChartPoint[];
}

export interface ChartPadding {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export const DEFAULT_PADDING: ChartPadding = { top: 12, right: 16, bottom: 28, left: 56 };

export interface LinearScale {
  (value: number): number;
  invert: (px: number) => number;
  ticks: (count: number) => number[];
}

export function linearScale(domain: [number, number], range: [number, number]): LinearScale {
  const [d0, d1] = domain;
  const [r0, r1] = range;
  const span = d1 - d0 === 0 ? 1 : d1 - d0;
  const scale = ((value: number) => r0 + ((value - d0) / span) * (r1 - r0)) as LinearScale;
  scale.invert = (px: number) => d0 + ((px - r0) / (r1 - r0 || 1)) * span;
  scale.ticks = (count: number) => niceTicks(d0, d1, count);
  return scale;
}

export function niceTicks(min: number, max: number, count: number): number[] {
  if (min === max) {
    return [min];
  }
  const rawStep = (max - min) / Math.max(1, count);
  const magnitude = Math.pow(10, Math.floor(Math.log10(Math.abs(rawStep))));
  const normalized = rawStep / magnitude;
  const niceStep = (normalized >= 5 ? 5 : normalized >= 2 ? 2 : 1) * magnitude;
  const start = Math.ceil(min / niceStep) * niceStep;
  const ticks: number[] = [];
  for (let v = start; v <= max + niceStep / 1000; v += niceStep) {
    ticks.push(Math.round(v * 1000) / 1000);
  }
  return ticks;
}

export function linePath(points: Array<[number, number]>): string {
  if (!points.length) {
    return '';
  }
  return points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
}

export function areaPath(points: Array<[number, number]>, baselineY: number): string {
  if (!points.length) {
    return '';
  }
  const line = linePath(points);
  const first = points[0];
  const last = points[points.length - 1];
  return `${line} L${last[0].toFixed(1)} ${baselineY.toFixed(1)} L${first[0].toFixed(1)} ${baselineY.toFixed(1)} Z`;
}

export function bandPositions(labels: number, rangeWidth: number, innerPadding = 0.2): { x: (i: number) => number; bandwidth: number } {
  if (labels <= 0) {
    return { x: () => 0, bandwidth: 0 };
  }
  const step = rangeWidth / labels;
  const bandwidth = step * (1 - innerPadding);
  const offset = (step - bandwidth) / 2;
  return { x: (i: number) => i * step + offset, bandwidth };
}

export interface PieSlice {
  id: string;
  label: string;
  value: number;
  color: string;
}

export interface PieDatum {
  data: PieSlice;
  startAngle: number;
  endAngle: number;
  value: number;
}

export function pieLayout(slices: PieSlice[]): PieDatum[] {
  const positive = slices.filter((s) => s.value > 0);
  const total = positive.reduce((sum, s) => sum + s.value, 0);
  if (total <= 0) {
    return [];
  }
  let angle = 0;
  return positive.map((data) => {
    const sweep = (data.value / total) * Math.PI * 2;
    const datum: PieDatum = { data, startAngle: angle, endAngle: angle + sweep, value: data.value };
    angle += sweep;
    return datum;
  });
}

export interface PieArc {
  d: string;
  slice: PieSlice;
}

export function pieArcPaths(slices: PieSlice[], innerRadius: number, outerRadius: number): PieArc[] {
  return pieLayout(slices).map((datum) => ({ d: arcPath(innerRadius, outerRadius, datum.startAngle, datum.endAngle), slice: datum.data }));
}

function arcPath(r0: number, r1: number, start: number, end: number): string {
  const sweep = end - start;
  if (sweep <= 0) {
    return '';
  }
  const largeArc = sweep > Math.PI ? 1 : 0;
  const p = (radius: number, angle: number): [number, number] => [
    radius * Math.sin(angle),
    -radius * Math.cos(angle),
  ];
  const [x0, y0] = p(r1, start);
  const [x1, y1] = p(r1, end);
  const [x2, y2] = p(r0, end);
  const [x3, y3] = p(r0, start);
  if (r0 <= 0) {
    return `M0 0 L${x0.toFixed(2)} ${y0.toFixed(2)} A${r1} ${r1} 0 ${largeArc} 1 ${x1.toFixed(2)} ${y1.toFixed(2)} Z`;
  }
  return [
    `M${x0.toFixed(2)} ${y0.toFixed(2)}`,
    `A${r1} ${r1} 0 ${largeArc} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`,
    `L${x2.toFixed(2)} ${y2.toFixed(2)}`,
    `A${r0} ${r0} 0 ${largeArc} 0 ${x3.toFixed(2)} ${y3.toFixed(2)}`,
    'Z',
  ].join(' ');
}

export function yDomainForSeries(series: ChartSeries[], includeZero = true): [number, number] {
  const values = series.flatMap((s) => s.points.map((p) => p.value));
  if (!values.length) {
    return includeZero ? [0, 1] : [0, 1];
  }
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (includeZero) {
    min = Math.min(0, min);
    max = Math.max(0, max);
  }
  if (min === max) {
    max = min + 1;
  }
  return [min, max];
}
