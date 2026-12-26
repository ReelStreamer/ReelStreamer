import type { ApexOptions } from 'apexcharts'

export type Punt = { tijd: number; download: number; upload: number }

export const mb = (waarde: number) => `${waarde.toLocaleString('nl-NL', { maximumFractionDigits: 2 })} MB/s`

export const grafiekOpties = (compact: boolean): ApexOptions => ({
  chart: { animations: { enabled: false }, toolbar: { show: false }, sparkline: { enabled: compact } },
  colors: ['#198754', '#0d6efd'],
  stroke: { width: compact ? 1.5 : 2, curve: 'straight' },
  fill: { type: 'gradient', gradient: { opacityFrom: 0.3, opacityTo: 0.04 } },
  dataLabels: { enabled: false },
  legend: { show: !compact },
  xaxis: { type: 'datetime', labels: { datetimeUTC: false } },
  yaxis: { min: 0, labels: { formatter: mb } },
  tooltip: { shared: true, x: { format: 'HH:mm:ss' }, y: { formatter: mb } },
})

export const reeksen = (punten: Punt[]) => [
  { name: 'Download', data: punten.map((p) => [p.tijd, p.download]) },
  { name: 'Upload', data: punten.map((p) => [p.tijd, p.upload]) },
]

/** De laatste twee minuten, met het nieuwe punt erbij. */
export const metPunt = (punten: Punt[], punt: Punt) => [...punten.filter((p) => p.tijd >= punt.tijd - 120_000), punt].slice(-60)
