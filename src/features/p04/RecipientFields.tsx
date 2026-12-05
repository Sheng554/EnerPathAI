import { useState } from 'react';
import { Action, inputClass } from './ui';
import { useShares, type Recipient } from '@/services/p04/shares';
import { useJourneys, type QuotationInput } from '@/services/p04/journeys';
export function RecipientFields({
  shareId,
  version,
  recipient,
  allowed,
}: {
  shareId: string;
  version: string;
  recipient: Recipient;
  allowed: boolean;
}) {
  const [amount, setAmount] = useState(''),
    [scope, setScope] = useState('');
  const [tenure, setTenure] = useState(''),
    [rate, setRate] = useState('');
  const [quote, setQuote] = useState<QuotationInput>({
    capexRm: null,
    equipment: '',
    maintenance: '',
    annualOmRm: null,
    includedOmYears: null,
    warranty: '',
    exclusions: '',
    missingScope: '',
    payment: '',
  });
  const rfq = useJourneys((s) => s.rfqs.find((r) => r.shareId === shareId));
  if (recipient === 'PROVIDER' && rfq)
    return (
      <div className="space-y-4">
        <p className="text-sm text-muted">
          Responding to {rfq.id} · {rfq.recipient} · {rfq.scenarioVersion}.
          Unknown scope must be identified explicitly.
        </p>
        {(['capexRm', 'annualOmRm', 'includedOmYears'] as const).map((key) => (
          <label key={key} className="block text-sm">
            {
              {
                capexRm: 'CAPEX (MYR)',
                annualOmRm:
                  'Annual O&M after included period (MYR) — leave empty if unknown',
                includedOmYears: 'Included O&M years — leave empty if unknown',
              }[key]
            }
            <input
              type="number"
              min="0"
              className={`${inputClass} mt-2`}
              value={quote[key] ?? ''}
              onChange={(e) =>
                setQuote({
                  ...quote,
                  [key]: e.target.value === '' ? null : Number(e.target.value),
                })
              }
            />
          </label>
        ))}
        {(
          [
            'equipment',
            'maintenance',
            'warranty',
            'exclusions',
            'missingScope',
            'payment',
          ] as const
        ).map((key) => (
          <label key={key} className="block text-sm">
            {
              {
                equipment: 'Equipment specifications',
                maintenance: 'Maintenance terms',
                warranty: 'Warranty',
                exclusions: 'Exclusions',
                missingScope: 'Missing scope / unknowns',
                payment: 'Payment conditions',
              }[key]
            }
            <textarea
              className={`${inputClass} mt-2 min-h-20`}
              value={quote[key]}
              maxLength={600}
              onChange={(e) => setQuote({ ...quote, [key]: e.target.value })}
            />
          </label>
        ))}
        <Action
          label="Submit structured quotation"
          disabled={
            !allowed ||
            quote.capexRm == null ||
            quote.capexRm <= 0 ||
            [
              quote.equipment,
              quote.maintenance,
              quote.warranty,
              quote.exclusions,
              quote.missingScope,
              quote.payment,
            ].some((v) => !v.trim())
          }
          description={`${rfq.id} · ${version} · ${rfq.recipient}. Submit the entered quotation for business review; economics remain pending evaluation.`}
          onConfirm={(reason) =>
            useShares
              .getState()
              .respond(shareId, version, 'QUOTE_SCOPE_RECEIVED', reason, quote)
          }
        />
        <Action
          label="Request more RFQ information"
          disabled={!allowed}
          description={`${rfq.id}. A new request version will be required after this response.`}
          onConfirm={(reason) =>
            useShares
              .getState()
              .respond(shareId, version, 'MORE_INFORMATION_REQUIRED', reason)
          }
        />
      </div>
    );
  const choices =
    recipient === 'PROVIDER'
      ? ['QUOTE_SCOPE_RECEIVED', 'MORE_INFORMATION_REQUIRED']
      : [
          'INDICATIVE_OFFER_DEMO',
          'ADDITIONAL_DOCUMENTS_REQUESTED',
          'DECLINED_DEMO',
        ];
  return (
    <div className="space-y-4">
      <label className="block text-sm">
        {recipient === 'PROVIDER'
          ? 'Indicative CAPEX (MYR)'
          : 'Indicative amount (MYR)'}
        <input
          type="number"
          min="0"
          className={`${inputClass} mt-2`}
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="Optional; pending evaluation"
        />
      </label>
      {recipient === 'FINANCE' && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">
            Indicative tenure (months)
            <input
              className={`${inputClass} mt-2`}
              type="number"
              min="1"
              value={tenure}
              onChange={(e) => setTenure(e.target.value)}
            />
          </label>
          <label className="text-sm">
            Indicative annual rate (%)
            <input
              className={`${inputClass} mt-2`}
              type="number"
              min="0"
              step="0.01"
              value={rate}
              onChange={(e) => setRate(e.target.value)}
            />
          </label>
        </div>
      )}
      <label className="block text-sm">
        {recipient === 'PROVIDER'
          ? 'Equipment, O&M, warranties and exclusions'
          : 'Tenure, rate, conditions or additional evidence'}
        <textarea
          className="mt-2 min-h-24 w-full rounded-md border border-border p-3"
          value={scope}
          onChange={(e) => setScope(e.target.value)}
          maxLength={120}
        />
      </label>
      <div className="flex flex-wrap gap-2">
        {choices.map((choice) => (
          <Action
            key={choice}
            label={choice.replaceAll('_', ' ').toLowerCase()}
            disabled={
              !allowed ||
              !scope.trim() ||
              (amount !== '' &&
                (!Number.isFinite(Number(amount)) || Number(amount) < 0))
            }
            description={`${recipient} · ${version}. Response details are indicative and do not change the evaluated financial model.`}
            onConfirm={(reason) =>
              useShares
                .getState()
                .respond(
                  shareId,
                  version,
                  choice,
                  reason,
                  undefined,
                  recipient === 'FINANCE'
                    ? {
                        amountRm: amount === '' ? null : Number(amount),
                        tenureMonths: tenure === '' ? null : Number(tenure),
                        annualRatePct: rate === '' ? null : Number(rate),
                        conditions: scope,
                      }
                    : undefined,
                )
            }
          />
        ))}
      </div>
    </div>
  );
}
