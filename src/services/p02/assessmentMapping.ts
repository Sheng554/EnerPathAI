import type { AssessmentDraft } from '@/stores/assessment';
import type { Answer } from '@/domain/assessment/fields';
import type { ConsentState, Ownership } from '@/contracts/domain';
import type { ScenarioDraftInput } from '@/services/contracts/ServiceAdapter';

function answerValue(answers: AssessmentDraft['answers'], key: string): Answer | undefined {
  return answers[key];
}

function knownValue<T>(answer: Answer | undefined, fallback: T | null): T | null {
  if (!answer) return fallback;
  if (answer.unknown || answer.value === null) return null;
  return answer.value as T;
}

function yesNo(answer: Answer | undefined, fallback: boolean | null): boolean | null {
  const value = knownValue<string | boolean>(answer, fallback === null ? null : fallback ? 'YES' : 'NO');
  if (value === true || value === 'YES') return true;
  if (value === false || value === 'NO') return false;
  return null;
}

function ownership(answer: Answer | undefined, fallback: Ownership): Ownership {
  const value = knownValue<Ownership>(answer, fallback);
  return value === 'OWNED' || value === 'RENTED' ? value : 'UNKNOWN';
}

function consent(answer: Answer | undefined, fallback: ConsentState): ConsentState {
  const value = knownValue<ConsentState>(answer, fallback);
  return value === 'GRANTED' || value === 'PENDING' || value === 'DECLINED' ? value : 'UNKNOWN';
}

function evidence(answer: Answer): NonNullable<ScenarioDraftInput['inputEvidence']>[string] {
  return {
    value: answer.value,
    unknown: answer.unknown,
    origin: answer.origin,
    quality: answer.quality,
    sourceLabel: answer.sourceLabel,
    original: answer.original ? { ...answer.original } : undefined,
  };
}

/** Applies the latest P01 answers while retaining their quality and provenance. */
export function applyAssessmentDraft(input: ScenarioDraftInput, draft: AssessmentDraft): ScenarioDraftInput {
  const answers = draft.answers;
  const next: ScenarioDraftInput = {
    ...input,
    financeInput: {
      ...input.financeInput,
      energy: { ...input.financeInput.energy, generation: { ...input.financeInput.energy.generation } },
      assumptions: { ...input.financeInput.assumptions },
    },
    policyInput: { ...input.policyInput },
    spatialLayers: input.spatialLayers.map((layer) => ({ ...layer, evidenceIds: [...layer.evidenceIds] })),
    inputEvidence: { ...input.inputEvidence },
  };
  const demand = answerValue(answers, 'annualDemandKwh');
  if (demand) {
    const value = knownValue<number>(demand, next.financeInput.energy.annualDemandKwh);
    const old = next.financeInput.energy.annualDemandKwh;
    next.financeInput.energy.annualDemandKwh = value;
    next.financeInput.energy.monthlyDemandKwh = value === null ? null : old && old > 0 && next.financeInput.energy.monthlyDemandKwh
      ? next.financeInput.energy.monthlyDemandKwh.map((month) => month * value / old)
      : Array(12).fill(value / 12);
    next.inputEvidence!['annualDemandKwh'] = evidence(demand);
  }
  const target = answerValue(answers, 'renewableTargetPct');
  if (target) {
    next.financeInput.energy.renewableTargetPct = knownValue<number>(target, next.financeInput.energy.renewableTargetPct);
    next.inputEvidence!['renewableTargetPct'] = evidence(target);
  }
  const roof = answerValue(answers, 'roofUsableAreaM2');
  if (roof) {
    const value = knownValue<number>(roof, next.financeInput.energy.roofConstraints?.usableRoofAreaM2 ?? null);
    if (next.financeInput.energy.roofConstraints) next.financeInput.energy.roofConstraints.usableRoofAreaM2 = value;
    next.inputEvidence!['roofUsableAreaM2'] = evidence(roof);
  }
  const cash = answerValue(answers, 'availableCashRm');
  if (cash) {
    next.financeInput.financingCashRm = knownValue<number>(cash, next.financeInput.financingCashRm);
    next.inputEvidence!['availableCashRm'] = evidence(cash);
  }
  const reserve = answerValue(answers, 'reserveRm');
  if (reserve) {
    next.financeInput.operatingReserveRm = knownValue<number>(reserve, next.financeInput.operatingReserveRm);
    next.inputEvidence!['reserveRm'] = evidence(reserve);
  }
  const budget = answerValue(answers, 'budgetRm');
  if (budget) {
    next.financeInput.approvedEquityBudgetRm = knownValue<number>(budget, next.financeInput.approvedEquityBudgetRm);
    next.inputEvidence!['budgetRm'] = evidence(budget);
  }
  const maxDemand = answerValue(answers, 'maxDemandKw');
  if (maxDemand) {
    next.policyInput.meanOrDeclaredDemandKw = knownValue<number>(maxDemand, next.policyInput.meanOrDeclaredDemandKw);
    next.inputEvidence!['maxDemandKw'] = evidence(maxDemand);
  }
  const own = answerValue(answers, 'ownership');
  if (own) {
    next.policyInput.ownership = ownership(own, next.policyInput.ownership);
    next.inputEvidence!['ownership'] = evidence(own);
  }
  const consentAnswer = answerValue(answers, 'consent');
  if (consentAnswer) {
    next.policyInput.consent = consent(consentAnswer, next.policyInput.consent);
    next.inputEvidence!['consent'] = evidence(consentAnswer);
  }
  const lease = answerValue(answers, 'leaseEnd');
  if (lease) {
    next.policyInput.leaseEnd = knownValue<string>(lease, next.policyInput.leaseEnd);
    next.inputEvidence!['leaseEnd'] = evidence(lease);
  }
  const direct = answerValue(answers, 'directTnbAccount');
  if (direct) {
    next.policyInput.directTnbAccount = yesNo(direct, next.policyInput.directTnbAccount);
    next.inputEvidence!['directTnbAccount'] = evidence(direct);
  }
  const tenants = answerValue(answers, 'multiTenant');
  if (tenants) {
    next.policyInput.multiTenant = yesNo(tenants, next.policyInput.multiTenant);
    next.inputEvidence!['multiTenant'] = evidence(tenants);
  }
  const existingProgramme = answerValue(answers, 'existingSolarProgramme');
  if (existingProgramme) {
    const value = knownValue<string>(existingProgramme, next.policyInput.existingSolarProgramme);
    next.policyInput.existingSolarProgramme = value === 'NONE' ? null : value;
    next.inputEvidence!['existingSolarProgramme'] = evidence(existingProgramme);
  }
  return next;
}
