import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LoginPage } from '../src/components/Auth/LoginPage';
import { AuthPortalModal } from '../src/components/Auth/AuthPortalModal';

const mockUseWorkLink = vi.fn();

vi.mock('../src/context/WorkLinkContext', () => ({
  useWorkLink: () => mockUseWorkLink(),
}));

vi.mock('../src/context/LanguageContext', () => ({
  useLanguage: () => ({
    currentLanguage: 'en',
    setLanguage: vi.fn(),
    isTranslating: false,
    t: (key: string, vars?: Record<string, string | number>) => {
      const map: Record<string, string> = {
        workerRoleTitle: 'Worker (Job Seeker)',
        employerRoleTitle: 'Employer (Hiring)',
        workerRoleSub: 'Browse daily shifts',
        employerRoleSub: 'Post jobs & manage crew',
        continueGoogleRole: 'Continue with Google ({role})',
        workerDemoBtn: 'Worker Demo',
        employerDemoBtn: 'Employer Demo',
        authTitle: 'Switch Account',
        selectRoleLabel: 'Choose Role',
      };
      let result = map[key] || key;
      if (vars) {
        for (const [k, v] of Object.entries(vars)) {
          result = result.split(`{${k}}`).join(String(v));
        }
      }
      return result;
    },
  }),
  LanguageProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('../src/components/Navigation/LanguageSelector', () => ({
  LanguageSelector: () => <div data-testid="language-selector" />,
}));

function makeBaseContext(overrides: Record<string, unknown> = {}) {
  return {
    loginWithGoogle: vi.fn().mockResolvedValue(undefined),
    enterDemoMode: vi.fn(),
    darkMode: false,
    toggleDarkMode: vi.fn(),
    ...overrides,
  };
}

describe('Passwordless Authentication Flow (No OTP, No Passwords, Simplified LoginPage)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('renders Google Sign-In and Offline Demo options on LoginPage without City or Primary Work Skill fields', async () => {
    const user = userEvent.setup();
    const ctx = makeBaseContext();
    mockUseWorkLink.mockReturnValue(ctx);

    const { container } = render(<LoginPage />);

    // Confirm no password inputs, OTP controls, City, or Primary Work Skill fields remain
    expect(container.querySelector('input[type="password"]')).toBeNull();
    expect(screen.queryByText(/Mobile OTP/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Send OTP/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Sign In with Email/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/City \/ Location/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Primary Work Skill/i)).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText(/Business \/ Site Name/i)).not.toBeInTheDocument();
    expect(container.querySelectorAll('select')).toHaveLength(0);

    // Switch role to Employer and click Google Sign-In (calls loginWithGoogle with role only)
    await user.click(screen.getByRole('button', { name: /Employer \(Hiring\)/i }));
    await user.click(screen.getByRole('button', { name: /Continue with Google \(Employer \(Hiring\)\)/i }));

    await waitFor(() => {
      expect(ctx.loginWithGoogle).toHaveBeenCalledWith('employer');
    });

    // Quick offline Demo Mode
    await user.click(screen.getByRole('button', { name: /Worker Demo/i }));
    expect(ctx.enterDemoMode).toHaveBeenCalledWith('worker');
  });

  it('supports passwordless Google and Demo switching in AuthPortalModal', async () => {
    const user = userEvent.setup();
    const ctx = makeBaseContext();
    const onClose = vi.fn();
    mockUseWorkLink.mockReturnValue(ctx);

    const { container } = render(<AuthPortalModal isOpen={true} onClose={onClose} />);

    expect(container.querySelector('input[type="password"]')).toBeNull();
    expect(screen.queryByText(/Mobile OTP/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Employer \(Hiring\)/i }));
    await user.click(screen.getByRole('button', { name: /Continue with Google \(Employer \(Hiring\)\)/i }));

    await waitFor(() => {
      expect(ctx.loginWithGoogle).toHaveBeenCalledWith('employer');
    });
    expect(onClose).toHaveBeenCalled();
  });
});
