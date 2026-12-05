/**
 * Demo session context (FR-001, FR-108). Role switching is a labelled
 * prototype simulation — never production security (§2).
 */
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Role } from '@/contracts/domain';
import { registerReset, safeStorage, STORAGE_PREFIX } from './reset';

export type Lang = 'en' | 'ms';

interface SessionState {
  role: Role;
  lang: Lang;
  /** User toggled the schematic offline map (FR-008 demo). */
  forceOfflineMap: boolean;
  tourActive: boolean;
  tourStep: number;
  setRole: (r: Role) => void;
  setLang: (l: Lang) => void;
  setForceOfflineMap: (v: boolean) => void;
  startTour: () => void;
  setTourStep: (n: number) => void;
  endTour: () => void;
}

const initial = {
  role: 'BUSINESS' as Role,
  lang: 'en' as Lang,
  forceOfflineMap: import.meta.env.VITE_FORCE_OFFLINE_MAP === '1',
  tourActive: false,
  tourStep: 0,
};

export const useSession = create<SessionState>()(
  persist(
    (set) => ({
      ...initial,
      setRole: (role) => set({ role }),
      setLang: (lang) => set({ lang }),
      setForceOfflineMap: (forceOfflineMap) => set({ forceOfflineMap }),
      startTour: () => set({ tourActive: true, tourStep: 0 }),
      setTourStep: (tourStep) => set({ tourStep }),
      endTour: () => set({ tourActive: false }),
    }),
    {
      name: `${STORAGE_PREFIX}p01:session`,
      storage: createJSONStorage(() => safeStorage),
      partialize: (s) => ({ role: s.role, lang: s.lang, forceOfflineMap: s.forceOfflineMap }),
    },
  ),
);

registerReset('p01:session', () => useSession.setState({ ...initial, lang: useSession.getState().lang }));

export const ROLE_LABELS: Record<Role, string> = {
  BUSINESS: 'Business Owner / Energy Manager',
  APPROVER: 'Business Approver',
  DEVELOPER: 'Developer / Park Operator',
  LANDLORD: 'Landlord',
  PROVIDER: 'EPC / RE Provider',
  FINANCE: 'Finance Partner',
  POLICY_ADMIN: 'Policy Administrator',
  REGIONAL: 'IRDA Regional Analyst',
};
