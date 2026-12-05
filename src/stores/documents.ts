/**
 * In-memory upload queue. Files live only in memory for this tab and are
 * never written to localStorage (NFR-022). Cleared on demo reset.
 */
import { create } from 'zustand';
import type { DocumentRecord } from '@/contracts/domain';
import { registerReset } from './reset';

export interface UploadEntry extends DocumentRecord {
  projectId: string;
  previewUrl?: string;
}

interface DocumentsState {
  uploads: UploadEntry[];
  add: (e: UploadEntry) => void;
  patch: (id: string, p: Partial<UploadEntry>) => void;
  remove: (id: string) => void;
}

export const useDocuments = create<DocumentsState>()((set) => ({
  uploads: [],
  add: (e) => set((s) => ({ uploads: [...s.uploads, e] })),
  patch: (id, p) => set((s) => ({ uploads: s.uploads.map((u) => (u.id === id ? { ...u, ...p } : u)) })),
  remove: (id) =>
    set((s) => {
      const u = s.uploads.find((x) => x.id === id);
      if (u?.previewUrl) URL.revokeObjectURL(u.previewUrl);
      return { uploads: s.uploads.filter((x) => x.id !== id) };
    }),
}));

registerReset('p01:documents', () => {
  for (const u of useDocuments.getState().uploads) if (u.previewUrl) URL.revokeObjectURL(u.previewUrl);
  useDocuments.setState({ uploads: [] });
});
