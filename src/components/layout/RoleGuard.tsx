import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { homeForRole, rolesForPath } from '@/app/navigation';
import { useSession } from '@/stores/session';

/** Direct-route guard (NFR-021). UX only — production needs server checks. */
export function RoleGuard({ children }: { children: ReactNode }) {
  const role = useSession((s) => s.role);
  const { pathname } = useLocation();
  const allowed = rolesForPath(pathname);
  if (allowed && !allowed.includes(role)) {
    return <Navigate to={homeForRole(role)} replace />;
  }
  return <>{children}</>;
}
