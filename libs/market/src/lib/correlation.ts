import type { FxPoint } from './fx-models';

/** Дневные логарифмические доходности: сравнение волатильных валют по уровню некорректно. */
export function dailyReturns(points: FxPoint[]): number[] {
  const returns: number[] = [];
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1]?.value ?? 0;
    const current = points[index]?.value ?? 0;
    if (previous > 0 && current > 0) {
      returns.push(Math.log(current / previous));
    }
  }
  return returns;
}

export function pearson(first: number[], second: number[]): number {
  const length = Math.min(first.length, second.length);
  if (length < 2) {
    return 0;
  }
  let sumA = 0;
  let sumB = 0;
  for (let index = 0; index < length; index += 1) {
    sumA += first[index] ?? 0;
    sumB += second[index] ?? 0;
  }
  const meanA = sumA / length;
  const meanB = sumB / length;
  let covariance = 0;
  let varianceA = 0;
  let varianceB = 0;
  for (let index = 0; index < length; index += 1) {
    const diffA = (first[index] ?? 0) - meanA;
    const diffB = (second[index] ?? 0) - meanB;
    covariance += diffA * diffB;
    varianceA += diffA * diffA;
    varianceB += diffB * diffB;
  }
  const denominator = Math.sqrt(varianceA * varianceB);
  if (denominator === 0) {
    return 0;
  }
  return Math.max(-1, Math.min(1, covariance / denominator));
}

export interface CorrelationMatrix {
  codes: string[];
  values: number[][];
}

export function correlationMatrix(
  series: Array<{ code: string; points: FxPoint[] }>,
): CorrelationMatrix {
  const returns = series.map((item) => dailyReturns(item.points));
  const values = series.map((_, row) =>
    series.map((__, column) => (row === column ? 1 : pearson(returns[row] ?? [], returns[column] ?? []))),
  );
  return { codes: series.map((item) => item.code), values };
}

/** Небольшая выборка дает шумные оценки: подпись честно называет период. */
export function isReliableWindow(points: number): boolean {
  return points >= 20;
}
