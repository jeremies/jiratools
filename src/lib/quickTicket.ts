import type {
  QuickTicketDefaults,
  QuickTicketFormState,
} from '../types/jira';
import { normalizeSiteUrl } from './connection';

export const QUICK_TICKET_TEMPLATE: QuickTicketDefaults = {
  projectKey: 'TRSPLR2021',
  projectName: 'ATresPlayer Desarrollos',
  issueTypeId: '1',
  issueTypeName: 'Bug',
  parentKey: 'TRSPLR2021-20862',
  parentSummary: 'Incidencias ATP 2026',
  priorityId: '4',
  priorityName: 'Baja',
  components: [
    { id: '11091', name: 'Front Web' },
    { id: '11575', name: 'SmartTV' },
  ],
  assigneeAccountId: '627a38c1ea6ca000697371e7',
  assigneeDisplayName: 'Joaquim Monserrat Companys',
  sprintId: 11432,
  sprintName: 'ATPScrum Sprint 26-16',
  sprintBoardId: 1654,
  customfield_11518: { id: '10981', value: 'Equipo ATP Front' },
  customfield_11321: [{ id: '11056', value: 'Tecnología' }],
  customfield_11681: { id: '11516', value: 'No' },
  reporterAccountId: '',
  extraFieldsJson: '{}',
};

export function createDefaultQuickTicketDefaults(): QuickTicketDefaults {
  return {
    ...QUICK_TICKET_TEMPLATE,
    components: QUICK_TICKET_TEMPLATE.components.map((c) => ({ ...c })),
    customfield_11518: QUICK_TICKET_TEMPLATE.customfield_11518
      ? { ...QUICK_TICKET_TEMPLATE.customfield_11518 }
      : null,
    customfield_11321: QUICK_TICKET_TEMPLATE.customfield_11321.map((item) => ({ ...item })),
    customfield_11681: QUICK_TICKET_TEMPLATE.customfield_11681
      ? { ...QUICK_TICKET_TEMPLATE.customfield_11681 }
      : null,
  };
}

export function createInitialQuickTicketFormState(): QuickTicketFormState {
  return {
    summary: '',
    description: '',
    defaults: createDefaultQuickTicketDefaults(),
  };
}

export interface AdfNode {
  type: string;
  text?: string;
  content?: AdfNode[];
}

export interface AdfDocument {
  version: 1;
  type: 'doc';
  content: AdfNode[];
}

export function textToAdf(text: string): AdfDocument {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  const paragraphs = normalized.split(/\n{2,}/);

  const content: AdfNode[] = paragraphs.map((paragraph) => {
    const lines = paragraph.split('\n');
    const inlineNodes: AdfNode[] = [];

    lines.forEach((line, index) => {
      if (line.length > 0) {
        inlineNodes.push({ type: 'text', text: line });
      }
      if (index < lines.length - 1) {
        inlineNodes.push({ type: 'hardBreak' });
      }
    });

    return {
      type: 'paragraph',
      content: inlineNodes.length > 0 ? inlineNodes : [{ type: 'text', text: '' }],
    };
  });

  return {
    version: 1,
    type: 'doc',
    content,
  };
}

export function parseExtraFieldsJson(raw: string): {
  parsed: Record<string, unknown>;
  error?: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { parsed: {} };
  }

  try {
    const value: unknown = JSON.parse(trimmed);
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      return {
        parsed: {},
        error: 'Extra fields must be a JSON object (e.g. {"labels": ["conviva"]}).',
      };
    }
    return { parsed: value as Record<string, unknown> };
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'Invalid JSON';
    return {
      parsed: {},
      error: `Invalid extra fields JSON: ${detail}`,
    };
  }
}

export interface QuickTicketValidationErrors {
  summary?: string;
  projectKey?: string;
  issueTypeId?: string;
  extraFieldsJson?: string;
}

export function validateQuickTicketForm(
  state: QuickTicketFormState,
): QuickTicketValidationErrors {
  const errors: QuickTicketValidationErrors = {};

  if (!state.summary.trim()) {
    errors.summary = 'Summary is required.';
  }

  if (!state.defaults.projectKey.trim()) {
    errors.projectKey = 'Project key is required.';
  }

  if (!state.defaults.issueTypeId.trim()) {
    errors.issueTypeId = 'Issue type ID is required.';
  }

  const extraCheck = parseExtraFieldsJson(state.defaults.extraFieldsJson);
  if (extraCheck.error) {
    errors.extraFieldsJson = extraCheck.error;
  }

  return errors;
}

export function buildCreateIssuePayload(state: QuickTicketFormState): {
  fields: Record<string, unknown>;
} {
  const { defaults } = state;
  const fields: Record<string, unknown> = {
    project: { key: defaults.projectKey.trim() },
    issuetype: { id: defaults.issueTypeId.trim() },
    summary: state.summary.trim(),
  };

  if (state.description.trim()) {
    fields.description = textToAdf(state.description);
  }

  if (defaults.parentKey.trim()) {
    fields.parent = { key: defaults.parentKey.trim() };
  }

  if (defaults.priorityId.trim()) {
    fields.priority = { id: defaults.priorityId.trim() };
  }

  if (defaults.components.length > 0) {
    fields.components = defaults.components.map((component) => ({ id: component.id }));
  }

  if (defaults.assigneeAccountId.trim()) {
    fields.assignee = { accountId: defaults.assigneeAccountId.trim() };
  }

  if (defaults.sprintId !== null && Number.isFinite(defaults.sprintId)) {
    fields.customfield_10000 = defaults.sprintId;
  }

  if (defaults.customfield_11518?.id.trim()) {
    fields.customfield_11518 = { id: defaults.customfield_11518.id.trim() };
  }

  if (defaults.customfield_11321.length > 0) {
    fields.customfield_11321 = defaults.customfield_11321
      .filter((item) => item.id.trim())
      .map((item) => ({ id: item.id.trim() }));
  }

  if (defaults.customfield_11681?.id.trim()) {
    fields.customfield_11681 = { id: defaults.customfield_11681.id.trim() };
  }

  if (defaults.reporterAccountId.trim()) {
    fields.reporter = { accountId: defaults.reporterAccountId.trim() };
  }

  const { parsed, error } = parseExtraFieldsJson(defaults.extraFieldsJson);
  if (!error) {
    Object.assign(fields, parsed);
  }

  return { fields };
}

export function isDefaultsModified(defaults: QuickTicketDefaults): boolean {
  const base = QUICK_TICKET_TEMPLATE;
  if (
    defaults.projectKey !== base.projectKey ||
    defaults.issueTypeId !== base.issueTypeId ||
    defaults.parentKey !== base.parentKey ||
    defaults.priorityId !== base.priorityId ||
    defaults.assigneeAccountId !== base.assigneeAccountId ||
    defaults.sprintId !== base.sprintId ||
    defaults.reporterAccountId !== base.reporterAccountId ||
    (defaults.customfield_11518?.id ?? '') !== (base.customfield_11518?.id ?? '') ||
    (defaults.customfield_11681?.id ?? '') !== (base.customfield_11681?.id ?? '')
  ) {
    return true;
  }

  const extraCurrent = parseExtraFieldsJson(defaults.extraFieldsJson);
  if (extraCurrent.error || Object.keys(extraCurrent.parsed).length > 0) {
    return true;
  }

  const currentComponents = defaults.components.map((c) => c.id).join(',');
  const baseComponents = base.components.map((c) => c.id).join(',');
  if (currentComponents !== baseComponents) {
    return true;
  }

  const current11321 = defaults.customfield_11321.map((item) => item.id).join(',');
  const base11321 = base.customfield_11321.map((item) => item.id).join(',');
  if (current11321 !== base11321) {
    return true;
  }

  return false;
}

export function formatBrowseIssueUrl(siteUrl: string, issueKey: string): string {
  return `https://${normalizeSiteUrl(siteUrl)}/browse/${issueKey}`;
}
