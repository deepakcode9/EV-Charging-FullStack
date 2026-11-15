import { afterEach, describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor, cleanup } from '@testing-library/react';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

function Probe() {
  const { user, loading, userRole } = useAuth();
  return <p>{loading ? 'loading' : user ? userRole : 'anonymous'}</p>;
}

describe('authentication enforcement (no guest bypass)', () => {
  it('requires authentication and starts unauthenticated by default', async () => {
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>
    );
    await waitFor(() => expect(screen.getByText('anonymous')).toBeTruthy());
  });
});
