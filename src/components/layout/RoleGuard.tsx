import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { homeForRole, rolesForPath } from '@/app/navigation';
import { useSession } from '@/stores/session';
import { UnauthorisedState } from '../feedback/States';
import { ButtonLink } from '../ui/Button';

/** Direct-route guard (NFR-021). UX only — production needs server checks. */
export function RoleGuard({ children }: { children: ReactNode }) {
  const role = useSession((s) => s.role);
  const { pathname } = useLocation();
  const allowed = rolesForPath(pathname);
  if (allowed && !allowed.includes(role)) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <UnauthorisedState action={<ButtonLink to={homeForRole(role)} variant="primary">Go to my workspace</ButtonLink>} />
      </div>
    );
  }
  return <>{children}</>;
}
