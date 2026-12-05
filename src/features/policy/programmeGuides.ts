import type {
  PolicyVersionRecord,
  PolicyEvaluationResult,
} from "@/domain/policy/evaluation";

interface ProgrammeGuide {
  what: string;
  benefit: string;
  prepare: string;
}
/** Editorial explanations of the supplied register, never an alternative eligibility rule set. */
const guides: Record<string, ProgrammeGuide> = {
  "ATAP-2026": {
    what: "A rooftop solar pathway that uses electricity on site and models eligible surplus under an export arrangement.",
    benefit:
      "Self-consumed solar can reduce purchased electricity. Export income is excluded unless the applicable credit is evidenced.",
    prepare:
      "Prepare utility bills, inverter capacity, site rights and the utility connection study. Confirm current export terms before committing.",
  },
  "SELCO-2026": {
    what: "Solar for use at your own premises, with no export to the grid.",
    benefit:
      "Reduce purchased electricity using your own solar. Surplus is curtailed, so system size should match daytime demand.",
    prepare:
      "Prepare the load profile, zero-export design, property consent and any required connection assessment.",
  },
  "GET-2025": {
    what: "A green electricity procurement route rather than a solar installation at your site.",
    benefit:
      "Can support a contractual renewable claim when subscription and certificate rights are verified. It adds a procurement cost and does not reduce physical grid imports.",
    prepare:
      "Confirm the utility account route, available subscription quota, contract and certificate allocation.",
  },
  "CRESS-2026": {
    what: "A corporate renewable electricity supply option listed for further commercial and policy review.",
    benefit:
      "Offers another procurement route to investigate where on-site solar alone does not meet business needs. No eligibility or savings are established by this record.",
    prepare:
      "Obtain current programme terms, supply and network arrangements, commercial quotations and a compatibility review. Executable screening is incomplete.",
  },
  "GITA-2024": {
    what: "Green investment tax incentive programmes recorded for applicability review.",
    benefit:
      "An approved incentive may affect project economics, but unconfirmed tax benefits are excluded from base-case returns.",
    prepare:
      "Confirm the applicable GITA or GITE category, qualifying expenditure, current terms and approval evidence with a qualified tax adviser.",
  },
  "NEM-LEGACY": {
    what: "A review of an existing Net Energy Metering arrangement and its remaining contractual obligations.",
    benefit:
      "Helps avoid choosing a new solar arrangement that conflicts with an existing contract. This is not a claim that new NEM enrolment is available.",
    prepare:
      "Provide the existing agreement, expiry date and any transition or termination requirements before selecting a new arrangement.",
  },
  "PPA-ATAP": {
    what: "A provider-funded or leased solar arrangement, with commercial terms assessed separately from the operating scheme.",
    benefit:
      "May reduce the business’s upfront capital requirement. Ongoing energy payments and site rights still need contract review.",
    prepare:
      "Obtain a scoped provider quotation, energy price, contract duration, maintenance responsibilities and end-of-term terms.",
  },
  "GTFS-REVIEW": {
    what: "A green financing programme entry that requires lender and current programme review.",
    benefit:
      "Provides a financing route to investigate; it does not mean a loan, guarantee or concessionary rate has been approved.",
    prepare:
      "Confirm eligible activities, current lender terms, required financial documents and approval conditions.",
  },
  "FIT-REVIEW": {
    what: "A feed-in tariff programme entry awaiting current terms and project-specific review.",
    benefit:
      "A verified tariff arrangement could affect electricity revenue. This model does not assume an allocation or add unconfirmed tariff income.",
    prepare:
      "Confirm whether the project and technology qualify, and obtain allocation, tariff and contract evidence.",
  },
  "PBT-REVIEW": {
    what: "A local planning and authority review for the proposed site and installation.",
    benefit:
      "Identifies permissions and site constraints early so a financially attractive layout is not mistaken for a buildable project.",
    prepare:
      "Prepare site plans, land-use and building information, applicable hazard evidence and the relevant authority’s requirements.",
  },
};
export function programmeGuide(version: PolicyVersionRecord): ProgrammeGuide {
  return (
    guides[version.ruleSetId ?? version.id] ?? {
      what: "A programme in the supplied register that needs a qualified applicability review.",
      benefit:
        "Allows the business to explore an additional route without assuming eligibility, approval or financial support.",
      prepare:
        "Obtain current source terms and project-specific eligibility evidence before relying on this programme.",
    }
  );
}
export function programmeConclusion(result?: PolicyEvaluationResult): string {
  if (!result)
    return "Select this programme to check it against the project. Viewing it does not change your selection.";
  switch (result.screening) {
    case "ELIGIBLE":
      return "The current project inputs pass preliminary screening. This is not official approval.";
    case "CONDITIONAL":
      return "This remains an option if the outstanding conditions are resolved.";
    case "INSUFFICIENT_EVIDENCE":
      return "More evidence is needed before we can say whether this programme fits the project.";
    case "INELIGIBLE":
      return "This programme cannot proceed with the current inputs. Resolve the failed condition or compare another route.";
  }
}
