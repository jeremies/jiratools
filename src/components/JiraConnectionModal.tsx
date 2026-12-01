import { AlertCircle, CheckCircle2, Eye, EyeOff, Info, Loader2, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  getEnvConnectionDefaults,
  hasEnvConnectionDefaults,
  validateConnectionForm,
  type ConnectionValidationErrors,
} from '../lib/connection';
import { getMyself, JiraApiError } from '../lib/jiraClient';
import type { JiraConnectionConfig, JiraConnectionFormValues, JiraUser } from '../types/jira';

interface JiraConnectionModalProps {
  isOpen: boolean;
  connection: JiraConnectionConfig | null;
  onClose: () => void;
  onConnect: (values: JiraConnectionFormValues) => void;
  onDisconnect: () => void;
}

export function JiraConnectionModal({
  isOpen,
  connection,
  onClose,
  onConnect,
  onDisconnect,
}: JiraConnectionModalProps) {
  const envDefaults = getEnvConnectionDefaults();
  const hasEnvDefaults = hasEnvConnectionDefaults(envDefaults);

  const [values, setValues] = useState<JiraConnectionFormValues>({
    siteUrl: '',
    email: '',
    apiToken: '',
  });
  const [errors, setErrors] = useState<ConnectionValidationErrors>({});
  const [showToken, setShowToken] = useState(false);
  const [testState, setTestState] = useState<
    | { status: 'idle' }
    | { status: 'testing' }
    | { status: 'success'; user: JiraUser }
    | { status: 'error'; message: string }
  >({ status: 'idle' });
  const testRequestIdRef = useRef(0);
  const siteInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    if (connection) {
      setValues({
        siteUrl: connection.siteUrl,
        email: connection.email,
        apiToken: connection.apiToken,
      });
    } else {
      setValues(envDefaults);
    }

    setErrors({});
    setShowToken(false);
    testRequestIdRef.current += 1;
    setTestState({ status: 'idle' });

    const timer = window.setTimeout(() => {
      siteInputRef.current?.focus();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [isOpen, connection]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const updateField = (field: keyof JiraConnectionFormValues, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (testState.status !== 'idle') {
      testRequestIdRef.current += 1;
      setTestState({ status: 'idle' });
    }
  };

  const handleTestConnection = async () => {
    const validationErrors = validateConnectionForm(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    const requestId = ++testRequestIdRef.current;
    setTestState({ status: 'testing' });

    try {
      const user = await getMyself(values);
      if (testRequestIdRef.current !== requestId) return;
      setTestState({ status: 'success', user });
    } catch (error) {
      if (testRequestIdRef.current !== requestId) return;
      const message =
        error instanceof JiraApiError
          ? error.message
          : error instanceof Error
            ? error.message
            : 'Unable to verify Jira Cloud credentials.';
      setTestState({ status: 'error', message });
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const validationErrors = validateConnectionForm(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    onConnect(values);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="jira-connection-title"
        className="w-full max-w-lg rounded-2xl border border-jira-border bg-white shadow-modal dark:border-jira-darkBorder dark:bg-jira-darkSurface"
      >
        <div className="flex items-start justify-between gap-4 border-b border-jira-border px-6 py-4 dark:border-jira-darkBorder">
          <div>
            <h2
              id="jira-connection-title"
              className="text-base font-semibold text-jira-ink dark:text-jira-darkInk"
            >
              {connection ? 'Manage Jira Cloud Connection' : 'Connect to Jira Cloud'}
            </h2>
            <p className="mt-0.5 text-xs text-jira-subtle dark:text-jira-darkSubtle">
              Configure your Atlassian site URL, email, and API token.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close connection dialog"
            className="rounded-lg p-1 text-jira-subtle transition-colors hover:bg-jira-canvas hover:text-jira-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jira-blue dark:text-jira-darkSubtle dark:hover:bg-jira-darkElevated dark:hover:text-jira-darkInk"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4 px-6 py-5">
          {!connection && hasEnvDefaults && (
            <div className="flex items-start gap-2 rounded-lg border border-blue-200 bg-jira-blueSoft px-3 py-2 text-xs text-jira-ink dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-200">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-jira-blue dark:text-jira-darkBlue" />
              <span>Pre-filled from your local <code>.env</code> defaults.</span>
            </div>
          )}

          <div>
            <label
              htmlFor="jira-site-url"
              className="block text-xs font-semibold uppercase tracking-wide text-jira-subtle dark:text-jira-darkSubtle"
            >
              Jira Site URL
            </label>
            <input
              ref={siteInputRef}
              id="jira-site-url"
              name="siteUrl"
              type="text"
              placeholder="your-team.atlassian.net"
              value={values.siteUrl}
              onChange={(event) => updateField('siteUrl', event.target.value)}
              aria-invalid={Boolean(errors.siteUrl)}
              className="mt-1.5 w-full rounded-lg border border-jira-border bg-white px-3 py-2 text-sm text-jira-ink placeholder:text-slate-400 focus:border-jira-blue focus:outline-none focus:ring-2 focus:ring-jira-blue/20 dark:border-jira-darkBorder dark:bg-jira-darkCanvas dark:text-jira-darkInk dark:placeholder:text-slate-500 dark:focus:border-jira-darkBlue"
            />
            {errors.siteUrl && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.siteUrl}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="jira-email"
              className="block text-xs font-semibold uppercase tracking-wide text-jira-subtle dark:text-jira-darkSubtle"
            >
              Atlassian Email
            </label>
            <input
              id="jira-email"
              name="email"
              type="email"
              placeholder="you@company.com"
              value={values.email}
              onChange={(event) => updateField('email', event.target.value)}
              aria-invalid={Boolean(errors.email)}
              className="mt-1.5 w-full rounded-lg border border-jira-border bg-white px-3 py-2 text-sm text-jira-ink placeholder:text-slate-400 focus:border-jira-blue focus:outline-none focus:ring-2 focus:ring-jira-blue/20 dark:border-jira-darkBorder dark:bg-jira-darkCanvas dark:text-jira-darkInk dark:placeholder:text-slate-500 dark:focus:border-jira-darkBlue"
            />
            {errors.email && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.email}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="jira-api-token"
              className="block text-xs font-semibold uppercase tracking-wide text-jira-subtle dark:text-jira-darkSubtle"
            >
              API Token
            </label>
            <div className="relative mt-1.5">
              <input
                id="jira-api-token"
                name="apiToken"
                type={showToken ? 'text' : 'password'}
                placeholder="ATATT3x..."
                value={values.apiToken}
                onChange={(event) => updateField('apiToken', event.target.value)}
                aria-invalid={Boolean(errors.apiToken)}
                className="w-full rounded-lg border border-jira-border bg-white py-2 pl-3 pr-10 text-sm text-jira-ink placeholder:text-slate-400 focus:border-jira-blue focus:outline-none focus:ring-2 focus:ring-jira-blue/20 dark:border-jira-darkBorder dark:bg-jira-darkCanvas dark:text-jira-darkInk dark:placeholder:text-slate-500 dark:focus:border-jira-darkBlue"
              />
              <button
                type="button"
                onClick={() => setShowToken((prev) => !prev)}
                aria-label={showToken ? 'Hide API token' : 'Show API token'}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-jira-subtle hover:text-jira-ink dark:text-jira-darkSubtle dark:hover:text-jira-darkInk"
              >
                {showToken ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {errors.apiToken && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.apiToken}</p>
            )}
          </div>

          <p className="rounded-lg border border-jira-border bg-jira-canvas px-3 py-2 text-xs leading-relaxed text-jira-subtle dark:border-jira-darkBorder dark:bg-jira-darkElevated dark:text-jira-darkSubtle">
            Credentials are stored in your browser&apos;s <code>localStorage</code> and sent
            directly to Jira Cloud REST API v3 (requires a CORS-disabling browser extension).
          </p>

          {testState.status === 'success' && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Connected as <strong>{testState.user.displayName}</strong>
                {testState.user.emailAddress ? ` (${testState.user.emailAddress})` : ''}.
              </span>
            </div>
          )}

          {testState.status === 'error' && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{testState.message}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div>
              {connection && (
                <button
                  type="button"
                  onClick={onDisconnect}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 dark:text-red-400 dark:hover:bg-red-950/40"
                >
                  Disconnect
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleTestConnection}
                disabled={testState.status === 'testing'}
                className="inline-flex items-center gap-1.5 rounded-lg border border-jira-border bg-white px-3.5 py-2 text-sm font-medium text-jira-ink transition-colors hover:bg-jira-canvas disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jira-blue dark:border-jira-darkBorder dark:bg-jira-darkElevated dark:text-jira-darkInk dark:hover:bg-jira-darkBorder/60"
              >
                {testState.status === 'testing' && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                )}
                {testState.status === 'testing' ? 'Testing...' : 'Test connection'}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-jira-border bg-white px-3.5 py-2 text-sm font-medium text-jira-ink transition-colors hover:bg-jira-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jira-blue dark:border-jira-darkBorder dark:bg-jira-darkElevated dark:text-jira-darkInk dark:hover:bg-jira-darkBorder/60"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-jira-blue px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-jira-blueHover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jira-blue focus-visible:ring-offset-2 dark:focus-visible:ring-offset-jira-darkSurface"
              >
                {connection ? 'Save connection' : 'Connect'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
