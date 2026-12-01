import {
  buildCreateIssuePayload,
  createInitialQuickTicketFormState,
  formatBrowseIssueUrl,
  isDefaultsModified,
  parseExtraFieldsJson,
  textToAdf,
  validateQuickTicketForm,
} from './quickTicket';

describe('quickTicket helpers', () => {
  it('builds the default Jira issue payload matching the TRSPLR2021-25178 template', () => {
    const state = createInitialQuickTicketFormState();
    state.summary = 'conviva fixes';

    const payload = buildCreateIssuePayload(state);

    expect(payload).toEqual({
      fields: {
        project: { key: 'TRSPLR2021' },
        issuetype: { id: '1' },
        summary: 'conviva fixes',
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
    expect(payload.fields.reporter).toBeUndefined();
    expect(payload.fields.customfield_10001).toBeUndefined();
    expect(payload.fields.description).toBeUndefined();
  });

  it('converts multi-line description into ADF and merges extra fields JSON', () => {
    const state = createInitialQuickTicketFormState();
    state.summary = 'Player fix';
    state.description = 'Line one\nLine two\n\nSecond paragraph';
    state.defaults.reporterAccountId = 'user-123';
    state.defaults.extraFieldsJson = '{"labels": ["conviva", "atp"], "priority": {"id": "3"}}';

    const payload = buildCreateIssuePayload(state);

    expect(payload.fields.description).toEqual({
      version: 1,
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Line one' },
            { type: 'hardBreak' },
            { type: 'text', text: 'Line two' },
          ],
        },
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Second paragraph' }],
        },
      ],
    });
    expect(payload.fields.reporter).toEqual({ accountId: 'user-123' });
    expect(payload.fields.labels).toEqual(['conviva', 'atp']);
    expect(payload.fields.priority).toEqual({ id: '3' });
  });

  it('validates summary, required defaults, and extra JSON', () => {
    const state = createInitialQuickTicketFormState();
    state.defaults.projectKey = '';
    state.defaults.issueTypeId = '';
    state.defaults.extraFieldsJson = '[1, 2, 3]';

    const errors = validateQuickTicketForm(state);

    expect(errors.summary).toBe('Summary is required.');
    expect(errors.projectKey).toBe('Project key is required.');
    expect(errors.issueTypeId).toBe('Issue type ID is required.');
    expect(errors.extraFieldsJson).toContain('JSON object');
    expect(parseExtraFieldsJson('{bad').error).toContain('Invalid extra fields JSON');
  });

  it('tracks default modifications and formats browse URLs', () => {
    const state = createInitialQuickTicketFormState();
    expect(isDefaultsModified(state.defaults)).toBe(false);

    state.defaults.sprintId = 99999;
    expect(isDefaultsModified(state.defaults)).toBe(true);

    expect(textToAdf('Hello').content).toHaveLength(1);
    expect(formatBrowseIssueUrl('https://atresmediadigital.atlassian.net/', 'TRSPLR2021-25179')).toBe(
      'https://atresmediadigital.atlassian.net/browse/TRSPLR2021-25179',
    );
  });
});
