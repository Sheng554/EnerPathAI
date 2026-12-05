import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { registerReset, safeStorage } from '@/stores/reset';
import {
  makeReport,
  type ReportDTO,
  type TemplateId,
} from '@/services/p04/reports';
import type { Role } from '@/contracts/domain';
import { getP04Context } from '@/services/p04/canonical';
export interface ReportRecord {
  id: string;
  projectId: string;
  sourceId: string;
  template: TemplateId;
  recipient: string;
  createdAt: string;
  format: string;
  fingerprint: string;
  workflowAtExport?: { documents: string[]; loan: string };
  content?: ReportDTO;
}
export function fingerprint(dto: ReportDTO) {
  let h = 2166136261;
  for (const ch of JSON.stringify(dto)) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}
export const useReportHistory = create<{
  records: ReportRecord[];
  record: (dto: ReportDTO, format: string) => void;
}>()(
  persist(
    (set, get) => ({
      records: [],
      record: (dto, format) =>
        set({
          records: [
            {
              id: `DEMO-REPORT-${get().records.length + 1}`,
              projectId: dto.projectId,
              sourceId: dto.sourceId,
              template: dto.template,
              recipient: dto.recipient,
              createdAt: new Date().toISOString(),
              format,
              fingerprint: fingerprint(dto),
              content: structuredClone(dto),
              workflowAtExport:
                dto.template === 'FINANCE' &&
                dto.fields['Demo application state']
                  ? {
                      loan: String(dto.fields['Demo application state']),
                      documents: (
                        getP04Context(
                          dto.projectId,
                          'BUSINESS',
                        ).finance?.documents.map((d) => d.name) ?? []
                      ).filter(
                        (name) =>
                          !String(dto.fields['Missing references'])
                            .split('; ')
                            .includes(name),
                      ),
                    }
                  : undefined,
            },
            ...get().records,
          ],
        }),
    }),
    {
      name: 'enerpath:p04:report-history:v1',
      version: 1,
      storage: createJSONStorage(() => safeStorage),
    },
  ),
);
registerReset('p04:reports', () => useReportHistory.setState({ records: [] }));
export function historicalReport(record: ReportRecord, role: Role): ReportDTO {
  getP04Context(record.projectId, role);
  const dto =
    record.content ??
    makeReport(
      record.projectId,
      record.sourceId,
      record.template,
      role,
      record.workflowAtExport,
    );
  if (
    dto.projectId !== record.projectId ||
    dto.sourceId !== record.sourceId ||
    dto.template !== record.template ||
    fingerprint(dto) !== record.fingerprint
  )
    throw new Error(
      'The original export cannot be reconstructed exactly. Generate a new report; historical content is not substituted.',
    );
  return structuredClone(dto);
}
