import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  ExternalLink,
  Loader2,
  Plug,
  Send,
  Zap,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import {
  createIssue,
  fetchQuickTicketMetadata,
  JiraApiError,
} from '../lib/jiraClient';
import {
  buildCreateIssuePayload,
  createDefaultQuickTicketDefaults,
  createInitialQuickTicketFormState,
  formatBrowseIssueUrl,
  isDefaultsModified,
  validateQuickTicketForm,
  type QuickTicketValidationErrors,
} from '../lib/quickTicket';
import type {
  CreatedTicketRecord,
  JiraConnectionConfig,
  QuickTicketDefaults,
  QuickTicketFormState,
  QuickTicketMetadata,
} from '../types/jira';
import { QuickTicketDefaultsPanel } from './QuickTicketDefaultsPanel';

interface QuickTicketViewProps {
  connection: JiraConnectionConfig | null;
  onBack: () => void;
  onOpenConnectionModal: () => void;
}

export function QuickTicketView({
  connection,
  onBack,
  onOpenConnectionModal,
}: QuickTicketViewProps) {
  const [formState, setFormState] = useState<QuickTicketFormState>(() =>
    createInitialQuickTicketFormState(),
  );
  const [errors, setErrors] = useState<QuickTicketValidationErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [isDefaultsOpen, setIsDefaultsOpen] = useState(false);
  const [isPayloadOpen, setIsPayloadOpen] = useState(false);

  const [metadata, setMetadata] = useState<QuickTicketMetadata | null>(null);
  const [isSyncingMetadata, setIsSyncingMetadata] = useState(false);

  const [createdTickets, setCreatedTickets] = useState<CreatedTicketRecord[]>([]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [copiedPayload, setCopiedPayload] = useState(false);

  const summaryInputRef = useRef<HTMLInputElement>(null);
  const syncRequestIdRef = useRef(0);
  const copyTimerRef = useRef<number | null>(null);

  const latestDefaultsRef = useRef(formState.defaults);
  latestDefaultsRef.current = formState.defaults;

  const syncMetadata = useCallback(
    async (
      activeConnection: JiraConnectionConfig,
      targetDefaults: QuickTicketDefaults = latestDefaultsRef.current,
    ) => {
      const requestId = ++syncRequestIdRef.current;
      setIsSyncingMetadata(true);

      try {
        const result = await fetchQuickTicketMetadata(
          activeConnection,
          targetDefaults.projectKey.trim() || 'TRSPLR2021',
          targetDefaults.issueTypeId.trim() || '1',
          targetDefaults.sprintBoardId,
        );
        if (syncRequestIdRef.current !== requestId) return;
        setMetadata(result);
      } finally {
        if (syncRequestIdRef.current === requestId) {
          setIsSyncingMetadata(false);
        }
      }
    },
    [],
  );

  useEffect(() => {
    summaryInputRef.current?.focus();
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!connection) {
      syncRequestIdRef.current += 1;
      setMetadata(null);
      setIsSyncingMetadata(false);
      return;
    }

    void syncMetadata(connection);
  }, [connection?.siteUrl, connection?.email, connection?.apiToken, connection, syncMetadata]);

  const defaultsModified = useMemo(
    () => isDefaultsModified(formState.defaults),
    [formState.defaults],
  );

  const payloadPreview = useMemo(
    () => JSON.stringify(buildCreateIssuePayload(formState), null, 2),
    [formState],
  );

  const suggestedActiveSprint = useMemo(() => {
    if (!metadata?.activeSprints.length) return null;
    return (
      metadata.activeSprints.find((s) => s.id !== formState.defaults.sprintId) ?? null
    );
  }, [metadata?.activeSprints, formState.defaults.sprintId]);

  const handleCopyText = async (text: string, type: 'key' | 'payload') => {
    try {
      await navigator.clipboard?.writeText(text);
    } catch {
      // Ignore clipboard permission errors
    }

    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }

    if (type === 'key') {
      setCopiedKey(text);
      setCopiedPayload(false);
    } else {
      setCopiedPayload(true);
      setCopiedKey(null);
    }

    copyTimerRef.current = window.setTimeout(() => {
      setCopiedKey(null);
      setCopiedPayload(false);
    }, 2000);
  };

  const handleDefaultsChange = (
    updater: (prev: QuickTicketDefaults) => QuickTicketDefaults,
  ) => {
    setFormState((prev) => ({
      ...prev,
      defaults: updater(prev.defaults),
    }));
    if (errors.projectKey || errors.issueTypeId || errors.extraFieldsJson) {
      setErrors((prev) => ({
        ...prev,
        projectKey: undefined,
        issueTypeId: undefined,
        extraFieldsJson: undefined,
      }));
    }
  };

  const handleResetDefaults = () => {
    setFormState((prev) => ({
      ...prev,
      defaults: createDefaultQuickTicketDefaults(),
    }));
    setErrors((prev) => ({
      ...prev,
      projectKey: undefined,
      issueTypeId: undefined,
      extraFieldsJson: undefined,
    }));
  };

  const submitTicket = async () => {
    setSubmitError(null);

    if (!connection) {
      setSubmitError('Connect your Jira Cloud account before creating an issue.');
      return;
    }

    const validationErrors = validateQuickTicketForm(formState);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      if (
        (validationErrors.projectKey ||
          validationErrors.issueTypeId ||
          validationErrors.extraFieldsJson) &&
        !isDefaultsOpen
      ) {
        setIsDefaultsOpen(true);
      }
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = buildCreateIssuePayload(formState);
      const created = await createIssue(connection, payload);
      const summarySnapshot = formState.summary.trim();

      const record: CreatedTicketRecord = {
        id: created.id,
        key: created.key,
        summary: summarySnapshot,
        url: formatBrowseIssueUrl(connection.siteUrl, created.key),
        createdAt: new Date().toISOString(),
      };

      setCreatedTickets((prev) => [record, ...prev]);
      setFormState((prev) => ({
        ...prev,
        summary: '',
        description: '',
      }));
      setErrors({});
      summaryInputRef.current?.focus();
    } catch (error) {
      const message =
        error instanceof JiraApiError
          ? error.message
          : error instanceof Error
            ? error.message
            : 'Failed to create Jira issue.';
      setSubmitError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void submitTicket();
  };

  const handleShortcutKeyDown = (
    event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      void submitTicket();
    }
  };

  const lastCreated = createdTickets[0] ?? null;
  const { defaults } = formState;

  const summaryChips: string[] = [
    defaults.projectKey || 'No project',
    defaults.issueTypeName || `Type #${defaults.issueTypeId || '?'}`,
    defaults.priorityName || (defaults.priorityId ? `Priority #${defaults.priorityId}` : 'No priority'),
    defaults.parentKey || 'No parent',
    defaults.components.length > 0
      ? defaults.components.map((c) => c.name).join(', ')
      : 'No components',
    defaults.sprintId !== null
      ? defaults.sprintName || `Sprint #${defaults.sprintId}`
      : 'Backlog',
    defaults.assigneeDisplayName ||
      (defaults.assigneeAccountId ? defaults.assigneeAccountId : 'Unassigned'),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 -ml-2 text-sm font-medium text-jira-subtle transition-colors hover:bg-white hover:text-jira-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jira-blue dark:text-jira-darkSubtle dark:hover:bg-jira-darkSurface dark:hover:text-jira-darkInk"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Jira Tools
          </button>

          <div className="mt-3 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-jira-blueSoft text-jira-blue dark:bg-jira-darkElevated dark:text-jira-darkBlue">
              <Zap className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-jira-ink dark:text-jira-darkInk">
                QuickTicket
              </h1>
              <p className="text-sm text-jira-subtle dark:text-jira-darkSubtle">
                Create a Jira Cloud issue with pre-filled project, epic, sprint, components, and
                custom field defaults.
              </p>
            </div>
          </div>
        </div>
      </div>

      {!connection && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <span>
            Connect to Jira Cloud to submit tickets. You can still configure defaults and inspect the
            payload below.
          </span>
          <button
            type="button"
            onClick={onOpenConnectionModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-jira-blue px-3 py-1.5 text-xs font-medium text-white shadow-sm hover:bg-jira-blueHover"
          >
            <Plug className="h-3.5 w-3.5" aria-hidden="true" />
            Connect Jira
          </button>
        </div>
      )}

      {lastCreated && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm text-emerald-900 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-200"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <div>
              <p className="font-semibold">
                Created {lastCreated.key}
              </p>
              <p className="text-xs opacity-90">{lastCreated.summary}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyText(lastCreated.key, 'key')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-medium text-emerald-800 transition-colors hover:bg-emerald-100 dark:border-emerald-800 dark:bg-jira-darkSurface dark:text-emerald-200 dark:hover:bg-emerald-900/50"
            >
              {copiedKey === lastCreated.key ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Copy key
                </>
              )}
            </button>

            <a
              href={lastCreated.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              Open in Jira
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        noValidate
        className="space-y-5 rounded-2xl border border-jira-border bg-white p-5 shadow-card sm:p-6 dark:border-jira-darkBorder dark:bg-jira-darkSurface"
      >
        <div>
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="qt-summary"
              className="block text-xs font-semibold uppercase tracking-wide text-jira-subtle dark:text-jira-darkSubtle"
            >
              Summary <span className="text-red-500">*</span>
            </label>
            <span className="text-xs text-jira-subtle dark:text-jira-darkSubtle">
              Ctrl/Cmd + Enter to submit
            </span>
          </div>
          <input
            ref={summaryInputRef}
            id="qt-summary"
            name="summary"
            type="text"
            placeholder="e.g. conviva fixes"
            value={formState.summary}
            onChange={(event) => {
              setFormState((prev) => ({ ...prev, summary: event.target.value }));
              if (errors.summary) {
                setErrors((prev) => ({ ...prev, summary: undefined }));
              }
            }}
            onKeyDown={handleShortcutKeyDown}
            aria-invalid={Boolean(errors.summary)}
            className="mt-1.5 w-full rounded-lg border border-jira-border bg-white px-3.5 py-2.5 text-sm text-jira-ink placeholder:text-slate-400 focus:border-jira-blue focus:outline-none focus:ring-2 focus:ring-jira-blue/20 dark:border-jira-darkBorder dark:bg-jira-darkCanvas dark:text-jira-darkInk dark:placeholder:text-slate-500 dark:focus:border-jira-darkBlue"
          />
          {errors.summary && (
            <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.summary}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="qt-description"
            className="block text-xs font-semibold uppercase tracking-wide text-jira-subtle dark:text-jira-darkSubtle"
          >
            Description (optional)
          </label>
          <textarea
            id="qt-description"
            name="description"
            rows={3}
            placeholder="Optional context, links, or steps to reproduce..."
            value={formState.description}
            onChange={(event) =>
              setFormState((prev) => ({ ...prev, description: event.target.value }))
            }
            onKeyDown={handleShortcutKeyDown}
            className="mt-1.5 w-full rounded-lg border border-jira-border bg-white px-3.5 py-2.5 text-sm text-jira-ink placeholder:text-slate-400 focus:border-jira-blue focus:outline-none focus:ring-2 focus:ring-jira-blue/20 dark:border-jira-darkBorder dark:bg-jira-darkCanvas dark:text-jira-darkInk dark:placeholder:text-slate-500 dark:focus:border-jira-darkBlue"
          />
        </div>

        <div className="rounded-xl border border-jira-border bg-jira-canvas px-4 py-3 dark:border-jira-darkBorder dark:bg-jira-darkElevated">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-jira-subtle dark:text-jira-darkSubtle">
                Active defaults:
              </span>
              {summaryChips.map((chip, index) => (
                <span
                  key={`${index}-${chip}`}
                  className="inline-flex items-center rounded-md border border-jira-border bg-white px-2 py-0.5 text-xs text-jira-ink dark:border-jira-darkBorder dark:bg-jira-darkSurface dark:text-jira-darkInk"
                >
                  {chip}
                </span>
              ))}
              {defaultsModified && (
                <span className="inline-flex items-center rounded-md bg-jira-blueSoft px-2 py-0.5 text-xs font-medium text-jira-blue dark:bg-blue-950/60 dark:text-jira-darkBlue">
                  Modified
                </span>
              )}
            </div>

            <button
              type="button"
              aria-expanded={isDefaultsOpen}
              onClick={() => setIsDefaultsOpen((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-jira-blue transition-colors hover:bg-jira-blueSoft dark:text-jira-darkBlue dark:hover:bg-jira-darkSurface"
            >
              {isDefaultsOpen ? 'Hide default fields' : 'Default fields'}
              {isDefaultsOpen ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          </div>

          {suggestedActiveSprint && (
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-jira-subtle dark:text-jira-darkSubtle">
              <span>
                Active sprint on board {defaults.sprintBoardId}:{' '}
                <strong>{suggestedActiveSprint.name}</strong> (#{suggestedActiveSprint.id})
              </span>
              <button
                type="button"
                onClick={() =>
                  handleDefaultsChange((prev) => ({
                    ...prev,
                    sprintId: suggestedActiveSprint.id,
                    sprintName: suggestedActiveSprint.name,
                  }))
                }
                className="font-medium text-jira-blue hover:underline dark:text-jira-darkBlue"
              >
                Use active sprint
              </button>
            </div>
          )}
        </div>

        {isDefaultsOpen && (
          <QuickTicketDefaultsPanel
            defaults={formState.defaults}
            metadata={metadata}
            isConnected={Boolean(connection)}
            isSyncing={isSyncingMetadata}
            isModified={defaultsModified}
            errors={errors}
            onChange={handleDefaultsChange}
            onSyncMetadata={() => {
              if (connection) {
                void syncMetadata(connection, formState.defaults);
              }
            }}
            onResetDefaults={handleResetDefaults}
          />
        )}

        <div>
          <button
            type="button"
            aria-expanded={isPayloadOpen}
            onClick={() => setIsPayloadOpen((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-jira-subtle transition-colors hover:text-jira-ink dark:text-jira-darkSubtle dark:hover:text-jira-darkInk"
          >
            <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
            {isPayloadOpen ? 'Hide payload preview' : 'Preview JSON payload'}
            {isPayloadOpen ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>

          {isPayloadOpen && (
            <div className="mt-2 overflow-hidden rounded-xl border border-jira-border bg-jira-canvas dark:border-jira-darkBorder dark:bg-jira-darkCanvas">
              <div className="flex items-center justify-between border-b border-jira-border px-3 py-2 text-xs text-jira-subtle dark:border-jira-darkBorder dark:text-jira-darkSubtle">
                <span>POST /rest/api/3/issue</span>
                <button
                  type="button"
                  onClick={() => void handleCopyText(payloadPreview, 'payload')}
                  className="inline-flex items-center gap-1 rounded px-2 py-0.5 font-medium text-jira-ink hover:bg-white dark:text-jira-darkInk dark:hover:bg-jira-darkElevated"
                >
                  {copiedPayload ? (
                    <>
                      <Check className="h-3 w-3" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" aria-hidden="true" />
                      Copy JSON
                    </>
                  )}
                </button>
              </div>
              <pre className="max-h-72 overflow-auto p-3 text-xs leading-relaxed text-jira-ink dark:text-jira-darkInk">
                {payloadPreview}
              </pre>
            </div>
          )}
        </div>

        {submitError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{submitError}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-jira-border pt-4 dark:border-jira-darkBorder">
          {!connection && (
            <button
              type="button"
              onClick={onOpenConnectionModal}
              className="inline-flex items-center gap-1.5 rounded-lg border border-jira-border bg-white px-4 py-2 text-sm font-medium text-jira-ink transition-colors hover:bg-jira-canvas dark:border-jira-darkBorder dark:bg-jira-darkElevated dark:text-jira-darkInk dark:hover:bg-jira-darkBorder/60"
            >
              <Plug className="h-4 w-4" aria-hidden="true" />
              Connect Jira
            </button>
          )}
          <button
            type="submit"
            disabled={isSubmitting || !connection}
            className="inline-flex items-center gap-2 rounded-lg bg-jira-blue px-5 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-jira-blueHover disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jira-blue focus-visible:ring-offset-2 dark:focus-visible:ring-offset-jira-darkSurface"
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="h-4 w-4" aria-hidden="true" />
            )}
            {isSubmitting ? 'Creating...' : 'Create Ticket'}
          </button>
        </div>
      </form>

      {createdTickets.length > 0 && (
        <section
          aria-label="Created tickets this session"
          className="rounded-2xl border border-jira-border bg-white p-5 shadow-card dark:border-jira-darkBorder dark:bg-jira-darkSurface"
        >
          <h2 className="text-sm font-semibold text-jira-ink dark:text-jira-darkInk">
            Created this session ({createdTickets.length})
          </h2>
          <ul className="mt-3 divide-y divide-jira-border dark:divide-jira-darkBorder">
            {createdTickets.map((ticket) => (
              <li
                key={`${ticket.id}-${ticket.createdAt}`}
                className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm first:pt-0 last:pb-0"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <a
                      href={ticket.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-jira-blue hover:underline dark:text-jira-darkBlue"
                    >
                      {ticket.key}
                    </a>
                    <span className="truncate text-jira-ink dark:text-jira-darkInk">
                      {ticket.summary}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyText(ticket.key, 'key')}
                    aria-label={`Copy ${ticket.key}`}
                    className="rounded-md border border-jira-border px-2 py-1 text-xs font-medium text-jira-subtle hover:bg-jira-canvas hover:text-jira-ink dark:border-jira-darkBorder dark:text-jira-darkSubtle dark:hover:bg-jira-darkElevated dark:hover:text-jira-darkInk"
                  >
                    {copiedKey === ticket.key ? 'Copied' : 'Copy'}
                  </button>
                  <a
                    href={ticket.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${ticket.key} in Jira`}
                    className="inline-flex items-center gap-1 rounded-md border border-jira-border px-2 py-1 text-xs font-medium text-jira-subtle hover:bg-jira-canvas hover:text-jira-ink dark:border-jira-darkBorder dark:text-jira-darkSubtle dark:hover:bg-jira-darkElevated dark:hover:text-jira-darkInk"
                  >
                    Open
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
