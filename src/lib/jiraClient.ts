import type {
  JiraComponent,
  JiraConnectionFormValues,
  JiraCreatedIssue,
  JiraCreateMetaField,
  JiraIssueType,
  JiraPriority,
  JiraSprint,
  JiraUser,
  QuickTicketMetadata,
} from '../types/jira';
import { normalizeSiteUrl } from './connection';

export type JiraAuthInput = Pick<JiraConnectionFormValues, 'siteUrl' | 'email' | 'apiToken'>;

export class JiraApiError extends Error {
  status: number;
  details: string[];

  constructor(status: number, message: string, details: string[] = []) {
    super(message);
    this.name = 'JiraApiError';
    this.status = status;
    this.details = details;
  }
}

function encodeBase64Utf8(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

export function buildJiraAuthHeader(auth: JiraAuthInput): string {
  const credentials = `${auth.email.trim()}:${auth.apiToken.trim()}`;
  return `Basic ${encodeBase64Utf8(credentials)}`;
}

export function buildJiraBaseUrl(siteUrl: string): string {
  return `https://${normalizeSiteUrl(siteUrl)}`;
}

interface JiraErrorBody {
  errorMessages?: string[];
  errors?: Record<string, string>;
  message?: string;
}

export function parseJiraErrorResponse(status: number, rawBody: string): JiraApiError {
  const details: string[] = [];

  if (rawBody) {
    try {
      const parsed = JSON.parse(rawBody) as JiraErrorBody;
      if (Array.isArray(parsed.errorMessages)) {
        for (const msg of parsed.errorMessages) {
          if (typeof msg === 'string' && msg.trim()) {
            details.push(msg.trim());
          }
        }
      }
      if (parsed.errors && typeof parsed.errors === 'object') {
        for (const [field, msg] of Object.entries(parsed.errors)) {
          if (typeof msg === 'string' && msg.trim()) {
            details.push(`${field}: ${msg.trim()}`);
          }
        }
      }
      if (details.length === 0 && typeof parsed.message === 'string' && parsed.message.trim()) {
        details.push(parsed.message.trim());
      }
    } catch {
      const trimmed = rawBody.trim();
      if (trimmed) {
        details.push(trimmed.slice(0, 300));
      }
    }
  }

  const baseSummary =
    details.length > 0
      ? details.join(' · ')
      : status === 401
        ? 'Authentication failed (401). Check your Atlassian email and API token.'
        : status === 403
          ? 'Permission denied (403). Your Atlassian account lacks permission for this action.'
          : status === 404
            ? 'Jira resource not found (404). Verify the site URL, project key, or issue type.'
            : `Jira API request failed with status ${status}.`;

  const isXsrfFailure =
    status === 403 && (/xsrf/i.test(rawBody) || details.some((detail) => /xsrf/i.test(detail)));

  const summary = isXsrfFailure
    ? `${baseSummary} — Jira Cloud blocks browser write requests that send Origin/Referer or a browser User-Agent. Configure your header extension for *.atlassian.net to remove Origin and Referer and set a non-browser User-Agent (X-Atlassian-Token: no-check is already sent).`
    : baseSummary;

  return new JiraApiError(status, summary, details);
}

const MUTATING_HTTP_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

async function jiraFetch<T>(
  auth: JiraAuthInput,
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const baseUrl = buildJiraBaseUrl(auth.siteUrl);
  const url = `${baseUrl}${path}`;
  const method = (init.method ?? 'GET').toUpperCase();

  const headers = new Headers(init.headers);
  headers.set('Authorization', buildJiraAuthHeader(auth));
  headers.set('Accept', 'application/json');
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (MUTATING_HTTP_METHODS.has(method) && !headers.has('X-Atlassian-Token')) {
    headers.set('X-Atlassian-Token', 'no-check');
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      credentials: init.credentials ?? 'omit',
      headers,
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'Network failure';
    throw new JiraApiError(
      0,
      `Could not reach ${baseUrl}. Check your Jira site URL and ensure your CORS-disabling browser extension is active. (${reason})`,
    );
  }

  const text = await response.text();
  if (!response.ok) {
    throw parseJiraErrorResponse(response.status, text);
  }

  if (!text) {
    return {} as T;
  }

  return JSON.parse(text) as T;
}

export async function getMyself(auth: JiraAuthInput): Promise<JiraUser> {
  return jiraFetch<JiraUser>(auth, '/rest/api/3/myself');
}

export async function createIssue(
  auth: JiraAuthInput,
  payload: { fields: Record<string, unknown> },
): Promise<JiraCreatedIssue> {
  return jiraFetch<JiraCreatedIssue>(auth, '/rest/api/3/issue', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function getProjectComponents(
  auth: JiraAuthInput,
  projectKey: string,
): Promise<JiraComponent[]> {
  return jiraFetch<JiraComponent[]>(
    auth,
    `/rest/api/3/project/${encodeURIComponent(projectKey)}/components`,
  );
}

export async function getPriorities(auth: JiraAuthInput): Promise<JiraPriority[]> {
  return jiraFetch<JiraPriority[]>(auth, '/rest/api/3/priority');
}

interface PaginatedIssueTypesResponse {
  issueTypes?: JiraIssueType[];
  values?: JiraIssueType[];
}

export async function getProjectIssueTypes(
  auth: JiraAuthInput,
  projectKey: string,
): Promise<JiraIssueType[]> {
  const data = await jiraFetch<PaginatedIssueTypesResponse>(
    auth,
    `/rest/api/3/issue/createmeta/${encodeURIComponent(projectKey)}/issuetypes?maxResults=100`,
  );
  const list = data.issueTypes ?? data.values ?? [];
  return list.filter((item) => !item.subtask);
}

interface PaginatedCreateMetaFieldsResponse {
  fields?: JiraCreateMetaField[];
  values?: JiraCreateMetaField[];
}

interface LegacyCreateMetaResponse {
  projects?: Array<{
    issuetypes?: Array<{
      fields?: Record<string, Omit<JiraCreateMetaField, 'fieldId'> & { key?: string }>;
    }>;
  }>;
}

function indexCreateMetaFields(fields: JiraCreateMetaField[]): Record<string, JiraCreateMetaField> {
  const indexed: Record<string, JiraCreateMetaField> = {};
  for (const field of fields) {
    if (field.fieldId) {
      indexed[field.fieldId] = field;
    }
  }
  return indexed;
}

export async function getCreateMetaFields(
  auth: JiraAuthInput,
  projectKey: string,
  issueTypeId: string,
): Promise<Record<string, JiraCreateMetaField>> {
  try {
    const data = await jiraFetch<PaginatedCreateMetaFieldsResponse>(
      auth,
      `/rest/api/3/issue/createmeta/${encodeURIComponent(projectKey)}/issuetypes/${encodeURIComponent(issueTypeId)}?maxResults=200`,
    );
    const list = data.fields ?? data.values ?? [];
    return indexCreateMetaFields(list);
  } catch (error) {
    if (!(error instanceof JiraApiError) || (error.status !== 404 && error.status !== 410)) {
      throw error;
    }

    const legacy = await jiraFetch<LegacyCreateMetaResponse>(
      auth,
      `/rest/api/3/issue/createmeta?projectKeys=${encodeURIComponent(projectKey)}&issuetypeIds=${encodeURIComponent(issueTypeId)}&expand=projects.issuetypes.fields`,
    );
    const legacyFields = legacy.projects?.[0]?.issuetypes?.[0]?.fields ?? {};
    const normalized: Record<string, JiraCreateMetaField> = {};
    for (const [fieldId, meta] of Object.entries(legacyFields)) {
      normalized[fieldId] = {
        fieldId: meta.key ?? fieldId,
        name: meta.name,
        required: meta.required,
        schema: meta.schema,
        allowedValues: meta.allowedValues,
      };
    }
    return normalized;
  }
}

interface AgileSprintsResponse {
  values?: Array<JiraSprint & { originBoardId?: number }>;
}

export async function getActiveSprints(
  auth: JiraAuthInput,
  boardId: number,
): Promise<JiraSprint[]> {
  const data = await jiraFetch<AgileSprintsResponse>(
    auth,
    `/rest/agile/1.0/board/${boardId}/sprint?state=active`,
  );
  return (data.values ?? []).map((sprint) => ({
    ...sprint,
    boardId: sprint.boardId ?? sprint.originBoardId ?? boardId,
  }));
}

export async function fetchQuickTicketMetadata(
  auth: JiraAuthInput,
  projectKey: string,
  issueTypeId: string,
  boardId: number,
): Promise<QuickTicketMetadata> {
  const [userRes, issueTypesRes, prioritiesRes, componentsRes, metaRes, sprintsRes] =
    await Promise.allSettled([
      getMyself(auth),
      getProjectIssueTypes(auth, projectKey),
      getPriorities(auth),
      getProjectComponents(auth, projectKey),
      getCreateMetaFields(auth, projectKey, issueTypeId),
      getActiveSprints(auth, boardId),
    ]);

  const warnings: string[] = [];
  const collectWarning = (label: string, result: PromiseSettledResult<unknown>) => {
    if (result.status === 'rejected') {
      const msg = result.reason instanceof Error ? result.reason.message : 'Unknown error';
      warnings.push(`${label}: ${msg}`);
    }
  };

  collectWarning('Current user', userRes);
  collectWarning('Issue types', issueTypesRes);
  collectWarning('Priorities', prioritiesRes);
  collectWarning('Components', componentsRes);
  collectWarning('Create metadata', metaRes);
  collectWarning('Active sprints', sprintsRes);

  const fieldsById = metaRes.status === 'fulfilled' ? metaRes.value : {};

  // Use createmeta allowedValues as fallback if dedicated endpoints didn't return items
  let priorities = prioritiesRes.status === 'fulfilled' ? prioritiesRes.value : [];
  if (priorities.length === 0 && fieldsById.priority?.allowedValues) {
    priorities = fieldsById.priority.allowedValues
      .filter((v): v is { id: string; name: string } => Boolean(v.id && v.name))
      .map((v) => ({ id: v.id, name: v.name }));
  }

  let components = componentsRes.status === 'fulfilled' ? componentsRes.value : [];
  if (components.length === 0 && fieldsById.components?.allowedValues) {
    components = fieldsById.components.allowedValues
      .filter((v): v is { id: string; name: string } => Boolean(v.id && v.name))
      .map((v) => ({ id: v.id, name: v.name }));
  }

  return {
    currentUser: userRes.status === 'fulfilled' ? userRes.value : undefined,
    issueTypes: issueTypesRes.status === 'fulfilled' ? issueTypesRes.value : [],
    priorities,
    components,
    activeSprints: sprintsRes.status === 'fulfilled' ? sprintsRes.value : [],
    fieldsById,
    syncedAt: new Date().toISOString(),
    warnings,
  };
}
