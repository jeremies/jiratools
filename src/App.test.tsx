import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';
import { CONNECTION_STORAGE_KEY, getEnvConnectionDefaults, normalizeSiteUrl } from './lib/connection';
import { THEME_STORAGE_KEY } from './lib/theme';

function mockJiraFetch(options?: {
  activeSprint?: { id: number; name: string };
  createdKey?: string;
}) {
  const createdRequests: Array<{ url: string; body: unknown }> = [];
  const activeSprint = options?.activeSprint ?? { id: 11432, name: 'ATPScrum Sprint 26-16' };
  const createdKey = options?.createdKey ?? 'TRSPLR2021-25179';

  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input.toString();

    if (url.endsWith('/rest/api/3/myself')) {
      return new Response(
        JSON.stringify({
          accountId: 'user-self-1',
          displayName: 'Alex Rivera',
          emailAddress: 'alex@acme.com',
        }),
        { status: 200 },
      );
    }

    if (url.includes('/rest/api/3/issue/createmeta/TRSPLR2021/issuetypes/1')) {
      return new Response(
        JSON.stringify({
          fields: [
            {
              fieldId: 'customfield_11518',
              name: 'Equipo',
              required: true,
              allowedValues: [
                { id: '10981', value: 'Equipo ATP Front' },
                { id: '10982', value: 'Equipo ATP Back' },
              ],
            },
            {
              fieldId: 'customfield_11321',
              name: 'Área',
              required: true,
              allowedValues: [{ id: '11056', value: 'Tecnología' }],
            },
            {
              fieldId: 'customfield_11681',
              name: 'Requiere QA',
              required: true,
              allowedValues: [
                { id: '11516', value: 'No' },
                { id: '11517', value: 'Sí' },
              ],
            },
          ],
        }),
        { status: 200 },
      );
    }

    if (url.includes('/rest/api/3/issue/createmeta/TRSPLR2021/issuetypes')) {
      return new Response(
        JSON.stringify({
          issueTypes: [
            { id: '1', name: 'Bug', subtask: false },
            { id: '10001', name: 'Tarea', subtask: false },
          ],
        }),
        { status: 200 },
      );
    }

    if (url.endsWith('/rest/api/3/priority')) {
      return new Response(
        JSON.stringify([
          { id: '3', name: 'Alta' },
          { id: '4', name: 'Baja' },
        ]),
        { status: 200 },
      );
    }

    if (url.endsWith('/rest/api/3/project/TRSPLR2021/components')) {
      return new Response(
        JSON.stringify([
          { id: '11091', name: 'Front Web' },
          { id: '11575', name: 'SmartTV' },
          { id: '11999', name: 'Mobile' },
        ]),
        { status: 200 },
      );
    }

    if (url.includes('/rest/agile/1.0/board/1654/sprint')) {
      return new Response(
        JSON.stringify({
          values: [{ ...activeSprint, state: 'active', originBoardId: 1654 }],
        }),
        { status: 200 },
      );
    }

    if (url.endsWith('/rest/api/3/issue') && init?.method === 'POST') {
      const parsedBody = init.body ? JSON.parse(String(init.body)) : null;
      createdRequests.push({ url, body: parsedBody });
      return new Response(
        JSON.stringify({
          id: '2533099',
          key: createdKey,
          self: `https://atresmediadigital.atlassian.net/rest/api/3/issue/2533099`,
        }),
        { status: 201 },
      );
    }

    return new Response('{}', { status: 404 });
  }) as typeof fetch;

  return {
    createdRequests,
    restore: () => {
      globalThis.fetch = originalFetch;
    },
  };
}

describe('Jira Tools Home Page & QuickTicket', () => {
  it('renders QuickTicket card plus 5 placeholder tool cards and keeps placeholder clicks as a no-op', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByRole('heading', { name: 'Select a Jira tool' })).toBeInTheDocument();

    const quickTicketCard = screen.getByRole('button', { name: /QuickTicket/i });
    expect(within(quickTicketCard).getByText('Live')).toBeInTheDocument();

    for (let index = 2; index <= 6; index += 1) {
      const card = screen.getByRole('button', { name: new RegExp(`Tool ${index}`) });
      expect(card).toBeInTheDocument();
      expect(within(card).getByText('Placeholder')).toBeInTheDocument();
    }

    await user.click(screen.getByRole('button', { name: /Tool 2/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Select a Jira tool' })).toBeInTheDocument();
  });

  it('validates, tests, connects, persists, and disconnects the Jira Cloud connection', async () => {
    const mock = mockJiraFetch();
    const user = userEvent.setup();

    try {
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

      // Test connection via /myself
      await user.click(within(dialog).getByRole('button', { name: /Test connection/i }));
      await waitFor(() => {
        expect(within(dialog).getByText(/Connected as/i)).toBeInTheDocument();
        expect(within(dialog).getByText(/Alex Rivera/i)).toBeInTheDocument();
      });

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
    } finally {
      mock.restore();
    }
  });

  it('opens QuickTicket, allows editing session defaults, creates a Jira issue with default fields, and clears summary', async () => {
    const mock = mockJiraFetch({
      activeSprint: { id: 11455, name: 'ATPScrum Sprint 26-17' },
      createdKey: 'TRSPLR2021-25179',
    });

    window.localStorage.setItem(
      CONNECTION_STORAGE_KEY,
      JSON.stringify({
        siteUrl: 'atresmediadigital.atlassian.net',
        email: 'joaquim.monserrat@i3television.es',
        apiToken: 'live-token',
        connectedAt: '2026-12-01T09:00:00.000Z',
      }),
    );

    const user = userEvent.setup();

    try {
      const { unmount } = render(<App />);

      await user.click(screen.getByRole('button', { name: /QuickTicket/i }));
      expect(screen.getByRole('heading', { name: 'QuickTicket' })).toBeInTheDocument();

      // Wait for live metadata sync (active sprint suggestion appears)
      await waitFor(() => {
        expect(screen.getByRole('button', { name: /Use active sprint/i })).toBeInTheDocument();
      });

      // Validate summary required
      await user.click(screen.getByRole('button', { name: /Create Ticket/i }));
      expect(screen.getByText('Summary is required.')).toBeInTheDocument();

      // Open default fields panel and verify template defaults + live metadata labels
      await user.click(screen.getByRole('button', { name: /Default fields/i }));
      expect(screen.getByLabelText(/Project Key/i)).toHaveValue('TRSPLR2021');
      expect(screen.getByLabelText(/Parent Epic Key/i)).toHaveValue('TRSPLR2021-20862');
      expect(screen.getByLabelText(/Sprint ID/i)).toHaveValue(11432);
      expect(screen.getByLabelText(/Equipo \(customfield_11518\)/i)).toHaveValue('10981');
      expect(screen.getByLabelText(/Requiere QA \(customfield_11681\)/i)).toHaveValue('11516');

      // Type minimal Summary and submit with default template fields
      const summaryInput = screen.getByLabelText(/Summary/i);
      await user.type(summaryInput, 'conviva hotfix');
      await user.click(screen.getByRole('button', { name: /Create Ticket/i }));

      await waitFor(() => {
        expect(screen.getByText(/Created TRSPLR2021-25179/i)).toBeInTheDocument();
      });

      expect(mock.createdRequests).toHaveLength(1);
      expect(mock.createdRequests[0].body).toEqual({
        fields: {
          project: { key: 'TRSPLR2021' },
          issuetype: { id: '1' },
          summary: 'conviva hotfix',
          parent: { key: 'TRSPLR2021-20862' },
          priority: { id: '4' },
          components: [{ id: '11091' }, { id: '11575' }],
          assignee: { accountId: '627a38c1ea6ca000697371e7' },
          customfield_10000: 11432,
          customfield_11518: { id: '10981' },
          customfield_11321: [{ id: '11056' }],
          customfield_11681: { id: '11516' },
        },
      });

      // Summary cleared, Open in Jira link points to created issue, & ticket added to session history
      expect(summaryInput).toHaveValue('');
      const openInJiraLink = screen.getByRole('link', { name: /Open in Jira/i });
      expect(openInJiraLink).toHaveAttribute(
        'href',
        'https://atresmediadigital.atlassian.net/browse/TRSPLR2021-25179',
      );
      const sessionSection = screen.getByRole('region', { name: /Created tickets this session/i });
      expect(within(sessionSection).getByText('TRSPLR2021-25179')).toBeInTheDocument();
      expect(within(sessionSection).getByText('conviva hotfix')).toBeInTheDocument();

      // Customize sprint in-session, verify reset works, preview payload, and verify changes do not persist across remount
      await user.click(screen.getByRole('button', { name: /Use active sprint/i }));
      expect(screen.getByLabelText(/Sprint ID/i)).toHaveValue(11455);
      expect(screen.getByText('Modified')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: /Preview JSON payload/i }));
      expect(screen.getByText(/POST \/rest\/api\/3\/issue/i)).toBeInTheDocument();
      expect(screen.getByText(/"customfield_10000": 11455/)).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: /Reset to template/i }));
      expect(screen.getByLabelText(/Sprint ID/i)).toHaveValue(11432);

      // Re-modify before unmount to verify session-only state does not persist across reload
      await user.click(screen.getByRole('button', { name: /Use active sprint/i }));
      expect(screen.getByLabelText(/Sprint ID/i)).toHaveValue(11455);

      unmount();
      render(<App />);
      await user.click(screen.getByRole('button', { name: /QuickTicket/i }));
      await user.click(screen.getByRole('button', { name: /Default fields/i }));
      expect(screen.getByLabelText(/Sprint ID/i)).toHaveValue(11432);

      // Navigate back to home grid
      await user.click(screen.getByRole('button', { name: /Back to Jira Tools/i }));
      expect(screen.getByRole('heading', { name: 'Select a Jira tool' })).toBeInTheDocument();
    } finally {
      mock.restore();
    }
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
