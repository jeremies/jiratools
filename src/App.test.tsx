import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';
import { CONNECTION_STORAGE_KEY, getEnvConnectionDefaults, normalizeSiteUrl } from './lib/connection';
import { THEME_STORAGE_KEY } from './lib/theme';

describe('Jira Tools Home Page', () => {
  it('renders the 6 placeholder tool cards with sample descriptions and badges', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: 'Select a Jira tool' })).toBeInTheDocument();

    for (let index = 1; index <= 6; index += 1) {
      const card = screen.getByRole('button', { name: new RegExp(`Tool ${index}`) });
      expect(card).toBeInTheDocument();
      expect(within(card).getByText('Placeholder')).toBeInTheDocument();
      expect(within(card).getByText(new RegExp(`Sample description for Tool ${index}`))).toBeInTheDocument();
    }
  });

  it('keeps tool card clicks as a no-op without opening dialogs or altering state', async () => {
    const user = userEvent.setup();
    render(<App />);

    const tool1 = screen.getByRole('button', { name: /Tool 1/i });
    await user.click(tool1);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('Not connected')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Select a Jira tool' })).toBeInTheDocument();
  });

  it('validates, connects, persists, and disconnects the simulated Jira Cloud connection', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /Connect Jira/i }));
    const dialog = screen.getByRole('dialog', { name: /Connect to Jira Cloud/i });

    // Submit empty form to trigger validation
    await user.click(within(dialog).getByRole('button', { name: /^Connect$/i }));
    expect(within(dialog).getByText(/Jira site URL is required/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/Atlassian account email is required/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/API token is required/i)).toBeInTheDocument();

    // Fill valid Jira Cloud credentials and toggle token visibility
    await user.type(within(dialog).getByLabelText(/Jira Site URL/i), 'https://Acme-Team.atlassian.net/');
    await user.type(within(dialog).getByLabelText(/Atlassian Email/i), 'alex@acme.com');

    const tokenInput = within(dialog).getByLabelText(/^API Token$/i);
    await user.type(tokenInput, 'secret-token-123');
    expect(tokenInput).toHaveAttribute('type', 'password');
    await user.click(within(dialog).getByRole('button', { name: /Show API token/i }));
    expect(tokenInput).toHaveAttribute('type', 'text');

    await user.click(within(dialog).getByRole('button', { name: /^Connect$/i }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Connected · acme-team\.atlassian\.net/i })).toBeInTheDocument();

    const stored = JSON.parse(window.localStorage.getItem(CONNECTION_STORAGE_KEY) || '{}');
    expect(stored.siteUrl).toBe('acme-team.atlassian.net');
    expect(stored.email).toBe('alex@acme.com');

    // Reopen and disconnect
    await user.click(screen.getByRole('button', { name: /Connected · acme-team\.atlassian\.net/i }));
    const manageDialog = screen.getByRole('dialog', { name: /Manage Jira Cloud Connection/i });
    await user.click(within(manageDialog).getByRole('button', { name: /Disconnect/i }));

    expect(screen.getByText('Not connected')).toBeInTheDocument();
    expect(window.localStorage.getItem(CONNECTION_STORAGE_KEY)).toBeNull();
  });

  it('toggles between light and dark themes and persists the selection', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(document.documentElement.classList.contains('dark')).toBe(false);

    await user.click(screen.getByRole('button', { name: /Switch to dark mode/i }));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');

    await user.click(screen.getByRole('button', { name: /Switch to light mode/i }));
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
  });

  it('normalizes Jira Cloud URLs and reads optional env defaults', () => {
    expect(normalizeSiteUrl('https://MyTeam.Atlassian.Net/jira/your-work')).toBe(
      'myteam.atlassian.net',
    );
    expect(
      getEnvConnectionDefaults({
        VITE_JIRA_SITE_URL: ' demo.atlassian.net ',
        VITE_JIRA_EMAIL: ' dev@demo.com ',
        VITE_JIRA_API_TOKEN: ' token ',
      }),
    ).toEqual({
      siteUrl: 'demo.atlassian.net',
      email: 'dev@demo.com',
      apiToken: 'token',
    });
  });
});
