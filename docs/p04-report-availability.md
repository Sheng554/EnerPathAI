# Report availability

Availability is a read-only projection of the selected saved evaluation, existing P04 workflow overlay, supplier RFQs, property proposals and supplied monitoring/finance inputs. No record is created and no milestone is completed by opening a report.

- Ready: the existing report generator can prepare this exact version. This does not indicate lender approval, property consent, engineering acceptance or complete evidence. A financing-readiness report can be Ready while documents are missing.
- Pending: an applicable requirement has not been supplied, such as an RFQ, property proposal, lender pack, installed system, commissioning record or energy records.
- Not applicable: the selected plan has no applicable property-agreement pathway, solar equipment scope or loan application. An installed asset without a new application does not imply a new financing-readiness report.
- Update required: an existing request belongs to another version, an explicit record selection is mismatched, the saved evaluation identity is invalid, or an archived export cannot be reconstructed exactly.

Report availability reads current stores on every relevant update. ReportsPage subscribes to P04 inputs via useP04, to the exact source overlay via useWorkflow, and to RFQs/proposals via useJourneys. The existing makeReport function remains responsible for preparing report contents; historicalReport and its fingerprint verification remain unchanged.

Report-type switching retains the selected source. It no longer forces the property report onto a fixed alternate fixture source. The default source follows the active version where that version is a report source. Records and workflow data are restricted to the selected project, scenario and saved version.

Valid historical exports remain viewable and exportable independently of current prerequisite availability. An invalid historical selection is not silently replaced: Generate current report explicitly exits the archived selection. Current non-ready reports do not mount export controls.

Missing records are explained in a report-specific summary. CTAs retain the saved-version parameter. The optional Adoption milestone parameter opens the existing property, RFQ or commissioning drawer after the normal Adoption entry guard; it does not select, approve or complete a workflow. Monitoring imports link to the existing Energy Records tab. Empty or historical workflow-record selectors are hidden.

Projected transition reports retain their original saved-evaluation prerequisite; no new approval or roadmap-completion prerequisite has been invented. Monitoring outcome reports require installed and commissioned context for the selected version, preserving separation from expansion proposals.

Validation: TypeScript check passed. Browser inspection confirmed the rendered report-type indicators. Full prerequisite-completion and CTA interaction coverage was not performed because the browser was in active manual use. No test suite was run, and no sample business records were created for verification.
