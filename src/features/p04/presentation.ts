/** Display-only labels. Never use these in requests, persisted records or exports. */
export const businessName = (value: string) => value
  .replace(/^Demo (?=Installer|Bank)/i, '')
  .replace(/\s*\(fictional\)/gi, '')
  .replace(/\s*[—–-]\s*synthetic SME/gi, '')
  .replace(/\s*[—–-]\s*simulated installed lifecycle/gi, '')
  .replace(/\bsynthetic\s+/gi, '');

export function scenarioName(id: string | undefined): string {
  if (!id) return 'Selected plan';
  const labels: Record<string, string> = {
    'P-BASE': 'Current operations', 'P-LOAN': 'Solar with financing',
    'P-CASH': 'Cash purchase', 'P-PPA': 'Solar power purchase agreement',
    'P-GET': 'Renewable electricity procurement', 'P-LOAN-150': 'Phased solar installation',
    'P-QUOTE-B': 'Alternative supplier', 'P-LOAN-WORST': 'Lower-generation case',
    'C-ORIGINAL': 'Installed solar system', 'P-FUTURE': 'Planned development',
  };
  return labels[id] ?? 'Selected plan';
}

export function businessStatus(value: string): string {
  const labels: Record<string, string> = {
    PENDING_P02: 'Awaiting evaluation', PENDING_P03: 'Awaiting Studio review',
    PENDING_P02_EVALUATION: 'Awaiting evaluation',
    SAVED_DEMO_PROJECTION: 'Saved plan',
    OWNED_VERIFIED_DEMO: 'Ownership recorded (simulated)',
    RECEIVED_DEMO: 'Received', PASS_DEMO: 'Passed (simulated)',
    CONDITIONAL_DEMO: 'Conditional (simulated)', FAIL_DEMO: 'Failed (simulated)',
  };
  if (labels[value]) return labels[value];
  const label = value.replace(/_DEMO\b/g, '').replaceAll('_', ' ').toLowerCase();
  return /DEMO/.test(value) && /approv|offer|accept|declin|submit|review/.test(label)
    ? `${label} (simulated)` : label;
}

export function citationLabel(source: string): string {
  if (/FIN-A/i.test(source)) return 'Loan application';
  if (/expansionCases|REV-C/i.test(source)) return 'Demand-growth scenario';
  if (/OBS-|observations|correction overlay/i.test(source)) return 'Energy records';
  if (/LAND-A/i.test(source)) return 'Property consent proposal';
  if (/ASSUME|TARIFF/i.test(source)) return 'Energy price assumptions';
  if (/ATAP|policy/i.test(source)) return 'Policy screening';
  if (/human review/i.test(source)) return 'Assigned review requirements';
  return 'Saved plan and supporting records';
}

/** Hide implementation-only rows in previews; the original DTO remains intact for export. */
export function isBusinessField(label: string): boolean {
  return !/snapshot|fixture|adapter|source.?id|project.?id|scenario.?id|workflow record|calculation version|assumption set|policy versions|tariff version|internal|synthetic|version reference|proposal version|scenario version|RFQ ID|RFQ version|^Baseline$/i.test(label);
}

export function businessFieldValue(label: string, value: string): string {
  if (label === 'Site' && /^SITE-/.test(value)) return 'Solar site';
  if (label === 'Recipient' && /^QUOTE-/.test(value)) return value.replace('QUOTE-', 'Installer ');
  if (/status|state|screening|decision/i.test(label)) return businessStatus(value);
  return businessName(value)
    .replace(/original canonical observations/gi, 'original energy records')
    .replace(/current correction overlay/gi, 'corrected energy records')
    .replace(/the fixture provisional factor/gi, 'the provisional grid factor')
    .replace(/\b(?:RULE|CHECK)-[A-Z0-9-]+:\s*/g, '');
}
