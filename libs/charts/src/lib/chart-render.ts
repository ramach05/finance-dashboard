import type { Selection } from 'd3-selection';
import { bandPositions, linearScale, type LinearScale } from './chart-scales';

type SvgSelection = Selection<SVGSVGElement, unknown, null, undefined>;

export interface AxisOptions {
  width: number;
  height: number;
  labels: string[];
  minY: number;
  maxY: number;
  formatValue: (value: number) => string;
  mode: 'band' | 'point';
  bandPadding?: number;
  tickCount?: number;
}

export interface AxisLayout {
  left: number;
  top: number;
  innerW: number;
  innerH: number;
  y: LinearScale;
  band: { x: (index: number) => number; bandwidth: number };
  pointX: (index: number) => number;
  step: number;
}

let measureContext: CanvasRenderingContext2D | null | undefined;

/** Ширина подписи в пикселях, чтобы отступ оси считался по фактическому тексту. */
export function textWidth(text: string, fontSize = 10): number {
  if (measureContext === undefined) {
    measureContext =
      typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null;
  }
  if (measureContext) {
    measureContext.font = `${fontSize}px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`;
    return measureContext.measureText(text).width;
  }
  return text.length * fontSize * 0.55;
}

/** Рисует сетку, подписи осей и возвращает геометрию для рядов и подсказок. */
export function drawAxes(svg: SvgSelection, options: AxisOptions): AxisLayout {
  const { width, height, labels, minY, maxY, formatValue, mode } = options;
  const top = 12;
  const right = 12;
  const bottom = 34;
  const innerH = Math.max(10, height - top - bottom);

  const provisional = linearScale([minY, maxY], [top + innerH, top]);
  const ticks = provisional.ticks(options.tickCount ?? (width < 480 ? 3 : 4));
  const tickLabels = ticks.map((tick) => formatValue(tick));
  const widestTick = tickLabels.reduce((widest, label) => Math.max(widest, textWidth(label)), 0);

  const left = Math.min(Math.round(width * 0.36), Math.max(40, Math.ceil(widestTick) + 14));
  const innerW = Math.max(10, width - left - right);

  const y = linearScale([minY, maxY], [top + innerH, top]);
  const band = bandPositions(labels.length, innerW, options.bandPadding ?? 0.35);
  const step = labels.length > 1 ? innerW / (labels.length - 1) : innerW;
  const pointX = (index: number) => (labels.length > 1 ? index * step : innerW / 2);

  const axis = svg.select<SVGGElement>('g.fd-axis');
  axis.attr('transform', `translate(${left},0)`);
  axis.selectAll('*').remove();

  for (const tick of ticks) {
    const tickY = y(tick);
    const group = axis.append('g').attr('transform', `translate(0,${tickY})`);
    group
      .append('line')
      .attr('x1', 0)
      .attr('x2', innerW)
      .attr('stroke', 'currentColor')
      .attr('opacity', 0.1);
    group
      .append('text')
      .attr('x', -8)
      .attr('dy', '0.32em')
      .attr('text-anchor', 'end')
      .attr('font-size', 10)
      .attr('fill', 'currentColor')
      .attr('opacity', 0.55)
      .text(formatValue(tick));
  }

  const labelWidth = labels.reduce((widest, label) => Math.max(widest, textWidth(label)), 0);
  const spacing =
    mode === 'band' ? innerW / Math.max(1, labels.length) : labels.length > 1 ? step : innerW;
  const every = Math.max(1, Math.ceil((labelWidth + 14) / Math.max(1, spacing)));

  const drawLabel = (label: string, index: number): void => {
    const x = mode === 'band' ? band.x(index) + band.bandwidth / 2 : pointX(index);
    const anchor = x < labelWidth / 2 ? 'start' : x > innerW - labelWidth / 2 ? 'end' : 'middle';
    axis
      .append('text')
      .attr('x', Math.min(innerW, Math.max(0, x)))
      .attr('y', height - 10)
      .attr('text-anchor', anchor)
      .attr('font-size', 10)
      .attr('fill', 'currentColor')
      .attr('opacity', 0.55)
      .text(label);
  };

  const lastIndex = labels.length - 1;
  const isShown = (index: number): boolean =>
    mode === 'point' ? (lastIndex - index) % every === 0 : index % every === 0;

  labels.forEach((label, index) => {
    if (!isShown(index)) {
      return;
    }
    drawLabel(label, index);
  });

  if (mode === 'band' && lastIndex > 0 && !isShown(lastIndex)) {
    const lastShown = lastIndex - (lastIndex % every);
    const lastX = mode === 'band' ? band.x(lastIndex) + band.bandwidth / 2 : pointX(lastIndex);
    const shownX = mode === 'band' ? band.x(lastShown) + band.bandwidth / 2 : pointX(lastShown);
    if (lastX - shownX >= labelWidth + 12) {
      drawLabel(labels[lastIndex]!, lastIndex);
    }
  }

  return { left, top, innerW, innerH, y, band, pointX, step };
}

export function clampIndex(index: number, length: number): number {
  return Math.min(Math.max(0, index), Math.max(0, length - 1));
}
