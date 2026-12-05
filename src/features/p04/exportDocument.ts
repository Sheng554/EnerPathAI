import type { ReportDTO } from '@/services/p04/reports';
import { observationSvg } from './exportObservationChart';
const escape = (v: unknown) =>
  String(v ?? 'N/A').replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ]!,
  );
export function reportHtml(dto: ReportDTO) {
  const statuses = { COMPLETED: 'Completed', NOT_APPLICABLE: 'Not applicable', REVIEW_REQUIRED: 'Review required', PENDING: 'Pending', RECORDED: 'Recorded' };
  const rows = [...Object.entries(dto.fields), ...(dto.milestones ?? []).map((milestone) => [`Implementation: ${milestone.title}`, `${statuses[milestone.status]}${milestone.at ? ' · ' + milestone.at : ''}`])]
    .map(
      ([k, v]) =>
        `<tr><th>${escape(k)}</th><td>${escape(typeof v === 'number' ? new Intl.NumberFormat('en-MY', { maximumFractionDigits: 2, minimumFractionDigits: k.includes('MYR') ? 2 : 0 }).format(v) : v)}</td></tr>`,
    )
    .join('');
  let chart = '';
  if (dto.cashflows) {
    const values = dto.cashflows,
      min = Math.min(0, ...values.filter((value): value is number => value != null)),
      max = Math.max(1, ...values.filter((value): value is number => value != null)),
      y = (v: number) => 12 + ((max - v) / (max - min)) * 118,
      zero = y(0);
    chart = `<h2>Annual equity cash flow (MYR)</h2><svg viewBox="0 0 600 160" role="img" aria-label="Year 0 to 25 cash flow"><line x1="0" x2="590" y1="${zero}" y2="${zero}" stroke="#87938b"/>${values.map((v, i) => v == null ? `<text x="${i * 22 + 10}" y="${zero - 4}" text-anchor="middle" font-size="8">N/A</text>` : `<rect x="${i * 22 + 4}" y="${Math.min(zero, y(v))}" width="15" height="${Math.max(1, Math.abs(zero - y(v)))}" fill="#2c7a14"><title>Year ${i}: MYR ${v.toFixed(2)}</title></rect><text x="${i * 22 + 10}" y="150" text-anchor="middle" font-size="8">${i}</text>`).join('')}</svg><p>Years 0–25. Equity basis; year 13 replacement included.</p>`;
  }
  if (dto.observations) {
    chart = `<h2>Recorded generation (kWh)</h2>${observationSvg(dto.observations)}<table><tr><th>Month</th><th>Original</th><th>Adjusted</th><th>Actual</th><th>Coverage</th></tr>${dto.observations.map((o) => `<tr><td>${escape(o.period)}</td><td>${o.baseline}</td><td>${escape(o.adjusted)}</td><td>${escape(o.actual)}</td><td>${o.coverage}%</td></tr>`).join('')}</table>`;
  }
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>EnerPath ${escape(dto.title)}</title><style>@page{size:A4;margin:14mm}body{font:13px system-ui;color:#0f1a13;max-width:850px;margin:28px auto;padding:16px}h1{font-size:25px;margin:8px 0}h2{font-size:15px;margin-top:18px}header{border-bottom:3px solid #7cf04a;padding-bottom:14px}small,p{font-size:11px;color:#5a675e;line-height:1.5}table{width:100%;border-collapse:collapse;margin:12px 0;font-size:12px}th,td{padding:8px;border-bottom:1px solid #dce2df;text-align:left;vertical-align:top}th{font-weight:500}svg{width:100%;max-height:170px}footer{border-top:1px solid #dce2df;margin-top:16px;padding-top:8px}tr,svg{break-inside:avoid}@media print{body{margin:0;padding:0}button{display:none}}</style></head><body><header><small>ENERPATH AI · DEMO</small><h1>${escape(dto.title)}</h1><p>${escape(dto.projectId)} · ${escape(dto.scenarioId)} r${dto.revision} · ${escape(dto.sourceId)}<br>${escape(dto.status)} · recipient: ${escape(dto.recipient)} · purpose: ${escape(dto.purpose)}</p></header><table>${rows}</table>${chart}<footer><p>${escape(dto.calculationVersion)} · ${escape(dto.assumptionSet)} · ${escape(dto.policyVersions.join(', '))} · ${escape(dto.tariffVersion)} · data ${escape(dto.dataDate)}</p>${dto.limitations.map((l) => `<p>${escape(l)}</p>`).join('')}<p>Static exports cannot be recalled. Only the previewed fields are included.</p></footer></body></html>`;
}
export function exportReport(dto: ReportDTO, format: 'html' | 'json') {
  const data =
      format === 'html' ? reportHtml(dto) : JSON.stringify(dto, null, 2),
    url = URL.createObjectURL(
      new Blob([data], {
        type:
          format === 'html' ? 'text/html;charset=utf-8' : 'application/json',
      }),
    );
  const a = document.createElement('a');
  a.href = url;
  a.download = `EnerPath-${dto.template}-${dto.sourceId}.${format}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function printReport(dto: ReportDTO) {
  const url = URL.createObjectURL(
      new Blob([reportHtml(dto)], { type: 'text/html;charset=utf-8' }),
    ),
    win = window.open(url, '_blank');
  if (!win) {
    URL.revokeObjectURL(url);
    throw new Error(
      'Allow a local print preview window, or export the HTML and print it.',
    );
  }
  win.onload = () => {
    win.focus();
    win.print();
  };
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
