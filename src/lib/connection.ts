import type { JiraConnectionConfig, JiraConnectionFormValues } from '../types/jira';

export const CONNECTION_STORAGE_KEY = 'jiratools.jiraConnection';

const SITE_HOSTNAME_REGEX = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Strips protocol, path, query, and trailing slashes from a Jira Cloud site input.
 */
export function normalizeSiteUrl(raw: string): string {
  return raw
    .trim()
    .replace(/^https?:\/\//i, '')
    .split(/[/?#]/)[0]
    .replace(/:\d+$/, '')
    .toLowerCase();
}

export type ConnectionValidationErrors = Partial<Record<keyof JiraConnectionFormValues, string>>;

export function validateConnectionForm(
  values: JiraConnectionFormValues,
): ConnectionValidationErrors {
  const errors: ConnectionValidationErrors = {};
  const normalizedSite = normalizeSiteUrl(values.siteUrl);

  if (!normalizedSite) {
    errors.siteUrl = 'Jira site URL is required (e.g. your-team.atlassian.net).';
  } else if (!SITE_HOSTNAME_REGEX.test(normalizedSite)) {
    errors.siteUrl = 'Enter a valid Jira Cloud domain such as your-team.atlassian.net.';
  }

  const email = values.email.trim();
  if (!email) {
    errors.email = 'Atlassian account email is required.';
  } else if (!EMAIL_REGEX.test(email)) {
    errors.email = 'Enter a valid email address.';
  }

  if (!values.apiToken.trim()) {
    errors.apiToken = 'API token is required.';
  }

  return errors;
}

export function getEnvConnectionDefaults(
  env: Record<string, string | boolean | undefined> = import.meta.env,
): JiraConnectionFormValues {
  const siteUrl = typeof env.VITE_JIRA_SITE_URL === 'string' ? env.VITE_JIRA_SITE_URL.trim() : '';
  const email = typeof env.VITE_JIRA_EMAIL === 'string' ? env.VITE_JIRA_EMAIL.trim() : '';
  const apiToken =
    typeof env.VITE_JIRA_API_TOKEN === 'string' ? env.VITE_JIRA_API_TOKEN.trim() : '';

  return { siteUrl, email, apiToken };
}

export function hasEnvConnectionDefaults(defaults: JiraConnectionFormValues): boolean {
  return Boolean(defaults.siteUrl || defaults.email || defaults.apiToken);
}

export function loadSavedConnection(): JiraConnectionConfig | null {
  try {
    const raw = window.localStorage.getItem(CONNECTION_STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<JiraConnectionConfig>;
    if (
      typeof parsed.siteUrl === 'string' &&
      typeof parsed.email === 'string' &&
      typeof parsed.apiToken === 'string' &&
      parsed.siteUrl.trim() &&
      parsed.email.trim() &&
      parsed.apiToken.trim()
    ) {
      return {
        siteUrl: normalizeSiteUrl(parsed.siteUrl),
        email: parsed.email.trim(),
        apiToken: parsed.apiToken,
        connectedAt:
          typeof parsed.connectedAt === 'string' ? parsed.connectedAt : new Date().toISOString(),
      };
    }

    return null;
  } catch {
    return null;
  }
}

export function saveConnection(values: JiraConnectionFormValues): JiraConnectionConfig {
  const config: JiraConnectionConfig = {
    siteUrl: normalizeSiteUrl(values.siteUrl),
    email: values.email.trim(),
    apiToken: values.apiToken.trim(),
    connectedAt: new Date().toISOString(),
  };

  try {
    window.localStorage.setItem(CONNECTION_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota / privacy mode errors in browser
  }

  return config;
}

export function clearConnection(): void {
  try {
    window.localStorage.removeItem(CONNECTION_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
