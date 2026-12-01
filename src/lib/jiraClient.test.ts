import {
  buildJiraAuthHeader,
  createIssue,
  fetchQuickTicketMetadata,
  getMyself,
  JiraApiError,
  parseJiraErrorResponse,
} from './jiraClient';

const TEST_AUTH = {
  siteUrl: 'atresmediadigital.atlassian.net',
  email: 'joaquim@example.com',
  apiToken: 'token-123',
};

describe('jiraClient', () => {
  it('encodes Basic auth header and parses Jira error payloads', () => {
    expect(buildJiraAuthHeader(TEST_AUTH)).toBe(
      `Basic ${btoa('joaquim@example.com:token-123')}`,
    );

    const parsed = parseJiraErrorResponse(
      400,
      JSON.stringify({
        errorMessages: ['Issue create failed'],
        errors: { summary: 'Summary is required' },
      }),
    );

    expect(parsed).toBeInstanceOf(JiraApiError);
    expect(parsed.status).toBe(400);
    expect(parsed.message).toContain('Issue create failed');
    expect(parsed.message).toContain('summary: Summary is required');

    const xsrfPlain = parseJiraErrorResponse(403, 'XSRF check failed\n');
    expect(xsrfPlain.status).toBe(403);
    expect(xsrfPlain.details).toEqual(['XSRF check failed']);
    expect(xsrfPlain.message).toContain('XSRF check failed');
    expect(xsrfPlain.message).toContain('Origin');
    expect(xsrfPlain.message).toContain('User-Agent');

    const xsrfJson = parseJiraErrorResponse(
      403,
      JSON.stringify({ errorMessages: ['XSRF check failed'] }),
    );
    expect(xsrfJson.message).toContain('XSRF check failed');
    expect(xsrfJson.message).toContain('*.atlassian.net');
  });

  it('calls GET /rest/api/3/myself and POST /rest/api/3/issue with expected headers', async () => {
    const originalFetch = globalThis.fetch;
    const calls: Array<{
      url: string;
      method: string;
      auth: string | null;
      atlassianToken: string | null;
      credentials: RequestCredentials | undefined;
    }> = [];

    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      const headers = new Headers(init?.headers);
      calls.push({
        url,
        method: init?.method ?? 'GET',
        auth: headers.get('Authorization'),
        atlassianToken: headers.get('X-Atlassian-Token'),
        credentials: init?.credentials,
      });

      if (url.endsWith('/rest/api/3/myself')) {
        return new Response(
          JSON.stringify({
            accountId: 'acc-1',
            displayName: 'Joaquim',
            emailAddress: 'joaquim@example.com',
          }),
          { status: 200 },
        );
      }

      return new Response(
        JSON.stringify({
          id: '2533021',
          key: 'TRSPLR2021-25179',
          self: 'https://atresmediadigital.atlassian.net/rest/api/3/issue/2533021',
        }),
        { status: 201 },
      );
    }) as typeof fetch;

    try {
      const me = await getMyself(TEST_AUTH);
      expect(me.displayName).toBe('Joaquim');

      const created = await createIssue(TEST_AUTH, {
        fields: { project: { key: 'TRSPLR2021' }, summary: 'Test' },
      });
      expect(created.key).toBe('TRSPLR2021-25179');
      expect(calls).toHaveLength(2);
      expect(calls[0].url).toBe('https://atresmediadigital.atlassian.net/rest/api/3/myself');
      expect(calls[0].atlassianToken).toBeNull();
      expect(calls[0].credentials).toBe('omit');
      expect(calls[1].method).toBe('POST');
      expect(calls[1].auth).toBe(buildJiraAuthHeader(TEST_AUTH));
      expect(calls[1].atlassianToken).toBe('no-check');
      expect(calls[1].credentials).toBe('omit');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('fetches QuickTicket metadata with createmeta fallback and tolerates partial endpoint failures', async () => {
    const originalFetch = globalThis.fetch;

    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();

      if (url.endsWith('/rest/api/3/myself')) {
        return new Response(
          JSON.stringify({ accountId: 'acc-1', displayName: 'Joaquim' }),
          { status: 200 },
        );
      }

      if (url.includes('/rest/api/3/issue/createmeta/TRSPLR2021/issuetypes/1')) {
        return new Response('Not Found', { status: 404 });
      }

      if (url.includes('/rest/api/3/issue/createmeta?projectKeys=TRSPLR2021')) {
        return new Response(
          JSON.stringify({
            projects: [
              {
                issuetypes: [
                  {
                    fields: {
                      customfield_11518: {
                        name: 'Equipo',
                        required: true,
                        allowedValues: [{ id: '10981', value: 'Equipo ATP Front' }],
                      },
                    },
                  },
                ],
              },
            ],
          }),
          { status: 200 },
        );
      }

      if (url.includes('/rest/api/3/issue/createmeta/TRSPLR2021/issuetypes')) {
        return new Response(
          JSON.stringify({ issueTypes: [{ id: '1', name: 'Bug', subtask: false }] }),
          { status: 200 },
        );
      }

      if (url.endsWith('/rest/api/3/priority')) {
        return new Response(JSON.stringify([{ id: '4', name: 'Baja' }]), { status: 200 });
      }

      if (url.endsWith('/rest/api/3/project/TRSPLR2021/components')) {
        return new Response(
          JSON.stringify([{ id: '11091', name: 'Front Web' }]),
          { status: 200 },
        );
      }

      if (url.includes('/rest/agile/1.0/board/1654/sprint')) {
        return new Response(JSON.stringify({ message: 'Forbidden' }), { status: 403 });
      }

      return new Response('{}', { status: 200 });
    }) as typeof fetch;

    try {
      const meta = await fetchQuickTicketMetadata(TEST_AUTH, 'TRSPLR2021', '1', 1654);

      expect(meta.currentUser?.displayName).toBe('Joaquim');
      expect(meta.issueTypes).toHaveLength(1);
      expect(meta.priorities[0].name).toBe('Baja');
      expect(meta.components[0].name).toBe('Front Web');
      expect(meta.fieldsById.customfield_11518.name).toBe('Equipo');
      expect(meta.warnings).toHaveLength(1);
      expect(meta.warnings[0]).toContain('Active sprints');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('surfaces helpful CORS/network error when fetch rejects', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async () => {
      throw new TypeError('Failed to fetch');
    }) as typeof fetch;

    try {
      await expect(getMyself(TEST_AUTH)).rejects.toThrow(/CORS-disabling browser extension/i);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
