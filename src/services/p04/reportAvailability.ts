import { isMilestoneCurrent } from '@/features/p04/adoptionRules';
import type { Overlay } from '@/features/p04/workflow';
import type { LandlordProposal, RFQ } from './journeys';
import type { P04Context } from './canonical';
import type { Role } from '@/contracts/domain';
import {
  makeReport,
  type ReportDTO,
  type ReportSource,
  type TemplateId,
} from './reports';
import { preferredScenario } from './inputs';

export type ReportAvailabilityState =
  | 'Ready'
  | 'Pending'
  | 'Not applicable'
  | 'Update required';
export interface ReportAvailability {
  state: ReportAvailabilityState;
  title: string;
  description: string;
  action: string;
  to: string;
  prerequisites: { label: string; complete: boolean }[];
  report?: ReportDTO;
}
export interface ReportAvailabilityInput {
  projectId: string;
  role: Role;
  source?: ReportSource;
  sourceId: string;
  context: P04Context;
  workflow?: Overlay;
  proposals: LandlordProposal[];
  rfqs: RFQ[];
  recordId?: string;
  observationMode?: 'CANONICAL' | 'CORRECTED';
}
/** Report readiness is separate from project approval. Read-only; no prerequisite is completed here. */
export function reportAvailability(
  template: TemplateId,
  input: ReportAvailabilityInput,
): ReportAvailability {
  const {
    projectId,
    role,
    source,
    sourceId,
    context: c,
    workflow,
    proposals,
    rfqs,
    recordId,
    observationMode,
  } = input;
  const base = `/app/projects/${encodeURIComponent(projectId)}`;
  const version = `snapshot=${encodeURIComponent(sourceId)}`;
  const adoption = (milestone?: string) =>
    `${base}/adoption?${version}${milestone ? `&milestone=${milestone}` : ''}`;
  const studio = `${base}/studio?${version}`;
  const prerequisites = [{ label: 'Saved evaluation', complete: !!source }];
  const state = (
    status: ReportAvailabilityState,
    title: string,
    description: string,
    action: string,
    to: string,
  ): ReportAvailability => ({
    state: status,
    title,
    description,
    action,
    to,
    prerequisites,
  });
  if (!source)
    return state(
      sourceId ? 'Update required' : 'Pending',
      'Select a saved scenario',
      sourceId
        ? 'This saved version is no longer available. Choose a matching saved evaluation.'
        : 'Save an evaluated scenario to prepare this report.',
      'Select a saved scenario',
      studio,
    );
  if (
    source.id !== sourceId ||
    source.projectId !== projectId ||
    c.project.id !== projectId ||
    !source.result.calculationVersion ||
    source.result.projectId !== projectId ||
    source.result.scenarioId !== source.scenarioId ||
    source.result.revision !== source.revision
  ) {
    prerequisites[0].complete = false;
    return state(
      'Update required',
      'Update the saved evaluation',
      'The selected plan needs a matching evaluated version.',
      'Open Energy Studio',
      studio,
    );
  }
  const saved = c.snapshots.find((snapshot) => snapshot.id === sourceId);
  const installed =
    !!workflow?.installationEvidence ||
    !!saved?.input.assets.some((asset) => asset.state === 'INSTALLED');
  if (template === 'RFQ') {
    const matching = rfqs.filter(
      (record) =>
        record.projectId === projectId &&
        record.scenarioVersion === sourceId &&
        record.scenarioId === source.scenarioId,
    );
    if (source.result.capacityKwp.value === 0 && !matching.length)
      return state(
        'Not applicable',
        'No solar equipment to quote',
        'This plan does not include a solar installation scope.',
        'Review the selected plan',
        studio,
      );
    prerequisites.push({
      label: 'RFQ for this version',
      complete: matching.length > 0,
    });
    if (recordId && !matching.some((record) => record.id === recordId))
      return state(
        'Update required',
        'Choose a matching RFQ',
        'The selected request does not belong to this saved version.',
        'Review RFQ',
        adoption('MILE-04'),
      );
    if (!matching.length) {
      if (installed)
        return state(
          'Pending',
          'RFQ history is not recorded',
          'No supplier request is available for this installed system version.',
          'View implementation history',
          adoption('MILE-04'),
        );
      const previous = rfqs.some((record) => record.projectId === projectId);
      prerequisites.splice(1, 0, {
        label: 'Preferred scenario selected',
        complete: preferredScenario(projectId)?.snapshotId === sourceId,
      });
      return state(
        previous ? 'Update required' : 'Pending',
        previous
          ? 'Create an RFQ for this plan'
          : 'Prepare your supplier request',
        previous
          ? 'Existing supplier requests belong to a different saved version.'
          : 'Create a scoped supplier request for the selected saved plan.',
        'Create RFQ',
        adoption('MILE-04'),
      );
    }
  }
  if (template === 'LANDLORD') {
    const ppa =
      source.scenarioId === 'P-PPA' || saved?.input.financingModel === 'PPA' || c.site.ownership.value === 'RENTED';
    if (!ppa)
      return state(
        'Not applicable',
        'Property report is not applicable',
        'This report applies to the property agreement pathway.',
        'Review property requirements',
        adoption('MILE-03'),
      );
    prerequisites.push({
      label: 'Property terms available',
      complete: !!c.landlord,
    });
    if (!c.landlord)
      return state(
        'Pending',
        'Review property requirements',
        'Property terms must be supplied for this saved plan.',
        'Review property requirements',
        adoption('MILE-03'),
      );
    const matching = proposals.filter(
      (record) =>
        record.projectId === projectId &&
        record.scenarioVersion === sourceId &&
        record.scenarioId === source.scenarioId,
    );
    prerequisites.push({
      label: 'Property proposal prepared',
      complete: matching.length > 0,
    });
    if (recordId && !matching.some((record) => record.id === recordId))
      return state(
        'Update required',
        'Choose a matching property proposal',
        'The selected proposal belongs to another saved version.',
        'Review property requirements',
        adoption('MILE-03'),
      );
    if (!matching.length)
      return state(
        proposals.some((record) => record.projectId === projectId)
          ? 'Update required'
          : 'Pending',
        'Prepare the property proposal',
        'Record the proposed access rights and responsibilities for this version.',
        'Review property requirements',
        adoption('MILE-03'),
      );
  }
  if (
    template === 'FINANCE' &&
    (!c.finance ||
      saved?.input.financingModel !== 'LOAN' ||
      c.finance.scenarioId !== source.scenarioId)
  ) {
    const loan =
      saved?.input.financingModel === 'LOAN' &&
      (!installed || !!workflow?.revisionParentSnapshotId);
    prerequisites.push({
      label: 'Loan application available',
      complete: false,
    });
    return state(
      loan ? 'Pending' : 'Not applicable',
      loan
        ? 'Loan application details are needed'
        : 'No loan application for this plan',
      loan
        ? 'Connect the loan application for this saved evaluation.'
        : 'This selected plan has no applicable lender pack.',
      'Continue application',
      `${base}/finance?workspace=workflow&tab=application&${version}`,
    );
  }
  if (template === 'MONITOR') {
    const isolated =
      !workflow?.revisionParentSnapshotId ||
      (!!workflow.installationEvidence &&
        !!workflow.commissioningEvidence &&
        workflow.installationEvidence.capacityKwp ===
          source.result.capacityKwp.value);
    prerequisites.push({
      label: 'Installed system recorded',
      complete: installed && isolated,
    });
    if (!installed || !isolated)
      return state(
        'Pending',
        'Outcome verification follows installation',
        'Record the selected system installation before verifying its performance.',
        'Open Adoption Workspace',
        adoption(),
      );
    const commissioning =
      saved?.input.assets.some((asset) => asset.state === 'INSTALLED') &&
      !workflow?.revisionParentSnapshotId
        ? c.commissioningDate
        : workflow?.installationEvidence &&
            workflow.commissioningEvidence &&
            workflow.commissioningEvidence.date >=
              workflow.installationEvidence.date &&
            isMilestoneCurrent(workflow, 'MILE-06')
          ? workflow.commissioningEvidence.date
          : undefined;
    prerequisites.push({
      label: 'Commissioning recorded',
      complete: !!commissioning,
    });
    if (!commissioning)
      return state(
        'Pending',
        'Complete commissioning records',
        'Installation is recorded; commissioning evidence is still needed.',
        'Open Adoption Workspace',
        adoption('MILE-07'),
      );
    const hasRecords =
      c.observations.length > 0 || !!workflow?.importedObservations?.length;
    prerequisites.push({
      label: 'Energy records available',
      complete: hasRecords,
    });
    if (!hasRecords)
      return state(
        'Pending',
        'Add energy records',
        'Import monthly generation records to compare forecast and actual performance.',
        'Import energy records',
        `${base}/monitor?tab=records&${version}`,
      );
  }
  try {
    const report = makeReport(projectId, sourceId, template, role, workflow, {
      proposalId: recordId,
      rfqId: recordId,
      observationMode,
    });
    return {
      ...state(
        'Ready',
        'Report ready',
        'Prepared from the selected saved version and its supporting records.',
        'Open Adoption Workspace',
        adoption(),
      ),
      report,
    };
  } catch {
    const labels: Record<TemplateId, [string, string, string, string]> = {
      BRIEF: [
        'Select a saved scenario',
        'A matching saved evaluation is required for the decision brief.',
        'Select a saved scenario',
        studio,
      ],
      TECHNICAL: [
        'Review the technical plan',
        'Technical details must match the selected saved evaluation.',
        'Open Energy Studio',
        studio,
      ],
      RFQ: [
        'Review the supplier request',
        'The request must match the selected project and saved version.',
        'Create RFQ',
        adoption('MILE-04'),
      ],
      LANDLORD: [
        'Review property requirements',
        'The property proposal must match this saved version.',
        'Review property requirements',
        adoption('MILE-03'),
      ],
      FINANCE: [
        'Continue the application',
        'Review the loan application for this saved plan.',
        'Continue application',
        `${base}/finance?workspace=workflow&tab=application&${version}`,
      ],
      COMPLIANCE: [
        'Update compliance evidence',
        'The compliance review needs a matching saved evaluation.',
        'Review compliance',
        `${base}/policy?${version}`,
      ],
      ESG: [
        'Prepare the transition plan',
        'Save the selected plan and review its implementation requirements.',
        'Open Adoption Workspace',
        adoption(),
      ],
      MONITOR: [
        'Review energy records',
        'Generation records must belong to the selected installed system.',
        'Open Energy Monitor',
        `${base}/monitor?${version}`,
      ],
    };
    const [title, description, action, to] = labels[template];
    return state('Update required', title, description, action, to);
  }
}
