import type { ReportDTO } from '@/services/p04/reports';
export function observationSvg(rows: NonNullable<ReportDTO['observations']>) {
  const xml = (s: string) =>
    s
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;');
  const max = Math.max(
    1,
    ...rows.flatMap((o) => [o.baseline, o.adjusted ?? 0, o.actual ?? 0]),
  );
  const x = (i: number) => 50 + (i * 480) / Math.max(1, rows.length - 1),
    y = (v: number) => 140 - (v / max) * 120;
  const series = [
    {
      label: 'Original',
      color: '#87938b',
      values: rows.map((o) => o.baseline),
    },
    {
      label: 'Adjusted',
      color: '#1d4ed8',
      values: rows.map((o) => o.adjusted),
    },
    {
      label: 'Actual demo',
      color: '#0f766e',
      values: rows.map((o) => o.actual),
    },
  ];
  const paths = series
    .map(
      (s) =>
        '<path fill="none" stroke="' +
        s.color +
        '" stroke-width="2" d="' +
        s.values
          .map((v, i) =>
            v == null
              ? ''
              : (i === 0 || s.values[i - 1] == null ? 'M' : 'L') +
                x(i) +
                ',' +
                y(v),
          )
          .join(' ') +
        '"/>' +
        s.values
          .map((v, i) =>
            v == null
              ? ''
              : '<circle cx="' +
                x(i) +
                '" cy="' +
                y(v) +
                '" r="3" fill="' +
                s.color +
                '"><title>' +
                xml(rows[i].period) +
                ' · ' +
                s.label +
                ': ' +
                v +
                ' kWh</title></circle>',
          )
          .join(''),
    )
    .join('');
  const labels = rows
    .map(
      (o, i) =>
        '<text x="' +
        x(i) +
        '" y="165" text-anchor="middle" font-size="10">' +
        xml(o.period) +
        '</text>',
    )
    .join('');
  return (
    '<svg viewBox="0 0 600 175" role="img" aria-label="Monthly original adjusted and actual generation, kWh"><line x1="40" x2="560" y1="140" y2="140" stroke="#dce2df"/>' +
    paths +
    labels +
    '</svg><p>Original (grey) · Adjusted (blue) · Actual demo (teal). Missing readings remain gaps.</p>'
  );
}
