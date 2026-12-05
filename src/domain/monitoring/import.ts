export interface ImportRow {
  period: string;
  generationKwh: number | null;
  coveragePct: number;
  source: string;
  unit: string;
  timezone: string;
}
export function parseObservations(
  csv: string,
  existing: string[],
  correction = false,
  installedCapacityKwp = 200,
) {
  const [header, ...lines] = csv.trim().split(/\r?\n/);
  if (header !== 'period,generationKwh,coveragePct,source,unit,timezone')
    throw new Error(
      'Use the exact mapping: period,generationKwh,coveragePct,source,unit,timezone',
    );
  const seen = new Set<string>();
  return lines.filter(Boolean).map((line, i) => {
    const [period, generation, coverage, source, unit, timezone, ...extra] =
      line.split(',').map((s) => s.trim());
    const row: ImportRow = {
      period,
      generationKwh: generation === '' ? null : Number(generation),
      coveragePct: coverage === '' ? NaN : Number(coverage),
      source,
      unit,
      timezone,
    };
    let error = '';
    if (extra.length || !/^\d{4}-(0[1-9]|1[0-2])$/.test(period))
      error = 'Invalid monthly period or column count';
    else if (unit !== 'kWh' || timezone !== 'Asia/Kuala_Lumpur')
      error = 'Require kWh and Asia/Kuala_Lumpur';
    else if (!['DEMO_INVERTER', 'DEMO_METER'].includes(source))
      error =
        'PV generation requires a labelled demo inverter or generation meter; bills cannot establish PV generation';
    else if (
      !Number.isFinite(row.coveragePct) ||
      row.coveragePct < 0 ||
      row.coveragePct > 100 ||
      (row.generationKwh !== null &&
        (!Number.isFinite(row.generationKwh) ||
          row.generationKwh < 0 ||
          row.generationKwh > installedCapacityKwp * 24 * 31))
    )
      error = 'Invalid coverage or impossible generation';
    else if (seen.has(period))
      error = 'Duplicate / overlapping period in this import';
    else if (existing.includes(period) && !correction)
      error = 'Existing observation: explicit correction is required';
    else if (!existing.includes(period))
      error =
        'No approved expectation for this month. Provide an approved monthly expectation before importing.';
    seen.add(period);
    return { line: i + 2, row, error };
  });
}
