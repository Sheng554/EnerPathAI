import { afterEach, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { PolicyAdminDetailPage } from '@/features/policy/PolicyAdminPage';
import { useSession } from '@/stores/session';
import { resetDemo } from '@/stores/reset';
import { mockAdapter } from '@/services';
afterEach(() => { act(() => resetDemo()); vi.restoreAllMocks(); });
it('renders both draft and saved policy impacts without duplicate React keys', async () => {
  mockAdapter.setLatency(0);
  useSession.getState().setRole('POLICY_ADMIN');
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
  const view = render(<MemoryRouter initialEntries={['/admin/policies/ATAP-2026']} future={{v7_startTransition:true,v7_relativeSplatPath:true}}><Routes><Route path="/admin/policies/:id" element={<PolicyAdminDetailPage />} /></Routes></MemoryRouter>);
  await screen.findByText(/PROJ-C \/ C-ORIGINAL/);
  expect(errors.mock.calls.flat().join(' ')).not.toMatch(/same key/);
  view.unmount();
});
