import { useState } from 'react';
import { Action, inputClass } from './ui';
import { useShares, type Recipient } from '@/services/p04/shares';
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
                  `${scope}; ${amount ? `${amount} MYR; ` : ''}${reason}`,
                )
            }
          />
        ))}
      </div>
    </div>
  );
}
