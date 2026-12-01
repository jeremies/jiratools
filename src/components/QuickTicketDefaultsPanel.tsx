import { AlertTriangle, RefreshCw, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import type {
  JiraComponent,
  JiraCustomFieldOption,
  QuickTicketDefaults,
  QuickTicketMetadata,
} from '../types/jira';

interface QuickTicketDefaultsPanelProps {
  defaults: QuickTicketDefaults;
  metadata: QuickTicketMetadata | null;
  isConnected: boolean;
  isSyncing: boolean;
  isModified: boolean;
  errors: {
    projectKey?: string;
    issueTypeId?: string;
    extraFieldsJson?: string;
  };
  onChange: (updater: (prev: QuickTicketDefaults) => QuickTicketDefaults) => void;
  onSyncMetadata: () => void;
  onResetDefaults: () => void;
}

const INPUT_CLASS =
  'mt-1.5 w-full rounded-lg border border-jira-border bg-white px-3 py-2 text-sm text-jira-ink placeholder:text-slate-400 focus:border-jira-blue focus:outline-none focus:ring-2 focus:ring-jira-blue/20 dark:border-jira-darkBorder dark:bg-jira-darkCanvas dark:text-jira-darkInk dark:placeholder:text-slate-500 dark:focus:border-jira-darkBlue';

const LABEL_CLASS =
  'block text-xs font-semibold uppercase tracking-wide text-jira-subtle dark:text-jira-darkSubtle';

function getAllowedCustomOptions(
  metadata: QuickTicketMetadata | null,
  fieldId: string,
): JiraCustomFieldOption[] {
  const allowed = metadata?.fieldsById[fieldId]?.allowedValues ?? [];
  return allowed
    .filter((item): item is { id: string; value?: string; name?: string } => Boolean(item.id))
    .map((item) => ({
      id: String(item.id),
      value: item.value ?? item.name ?? String(item.id),
    }));
}

function mergeUniqueById<T extends { id: string }>(selected: T[], available: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of available) {
    map.set(item.id, item);
  }
  for (const item of selected) {
    if (!map.has(item.id)) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values());
}

interface SingleCustomOptionFieldProps {
  id: string;
  label: string;
  fieldId: string;
  placeholder: string;
  defaultOptionId: string;
  defaultOptionLabel: string;
  value: JiraCustomFieldOption | null;
  options: JiraCustomFieldOption[];
  onSelect: (next: JiraCustomFieldOption | null) => void;
}

function SingleCustomOptionField({
  id,
  label,
  fieldId,
  placeholder,
  defaultOptionId,
  defaultOptionLabel,
  value,
  options,
  onSelect,
}: SingleCustomOptionFieldProps) {
  return (
    <div>
      <label htmlFor={id} className={LABEL_CLASS}>
        {label} ({fieldId})
      </label>
      {options.length > 0 ? (
        <select
          id={id}
          value={value?.id ?? ''}
          onChange={(event) => {
            const nextId = event.target.value;
            const matched = options.find((option) => option.id === nextId);
            onSelect(nextId ? (matched ?? { id: nextId, value: nextId }) : null);
          }}
          className={INPUT_CLASS}
        >
          <option value="">None</option>
          {value && !options.some((option) => option.id === value.id) && (
            <option value={value.id}>
              {value.value} ({value.id})
            </option>
          )}
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.value} ({option.id})
            </option>
          ))}
        </select>
      ) : (
        <input
          id={id}
          type="text"
          placeholder={placeholder}
          value={value?.id ?? ''}
          onChange={(event) => {
            const nextId = event.target.value;
            onSelect(
              nextId
                ? {
                    id: nextId,
                    value: nextId === defaultOptionId ? defaultOptionLabel : `Option ${nextId}`,
                  }
                : null,
            );
          }}
          className={INPUT_CLASS}
        />
      )}
      {value && (
        <p className="mt-1 text-xs text-jira-subtle dark:text-jira-darkSubtle">{value.value}</p>
      )}
    </div>
  );
}

interface ChipMultiSelectFieldProps<T extends { id: string }> {
  label: string;
  items: T[];
  selectedIds: Set<string>;
  getLabel: (item: T) => string;
  addInputAriaLabel: string;
  addPlaceholder: string;
  onToggle: (item: T) => void;
  onAddById: (id: string) => void;
}

function ChipMultiSelectField<T extends { id: string }>({
  label,
  items,
  selectedIds,
  getLabel,
  addInputAriaLabel,
  addPlaceholder,
  onToggle,
  onAddById,
}: ChipMultiSelectFieldProps<T>) {
  const [pendingId, setPendingId] = useState('');

  const submitAdd = () => {
    const trimmed = pendingId.trim();
    if (!trimmed) return;
    onAddById(trimmed);
    setPendingId('');
  };

  return (
    <div className="sm:col-span-2">
      <span className={LABEL_CLASS}>{label}</span>
      <div className="mt-2 flex flex-wrap gap-2">
        {items.map((item) => {
          const checked = selectedIds.has(item.id);
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={checked}
              onClick={() => onToggle(item)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                checked
                  ? 'border-jira-blue bg-jira-blueSoft text-jira-blue dark:border-jira-darkBlue dark:bg-jira-darkBlue/20 dark:text-jira-darkBlue'
                  : 'border-jira-border bg-white text-jira-subtle hover:text-jira-ink dark:border-jira-darkBorder dark:bg-jira-darkSurface dark:text-jira-darkSubtle dark:hover:text-jira-darkInk'
              }`}
            >
              <span>{getLabel(item)}</span>
              <span className="opacity-70">({item.id})</span>
            </button>
          );
        })}
      </div>
      <div className="mt-2 flex items-center gap-2">
        <input
          type="text"
          aria-label={addInputAriaLabel}
          placeholder={addPlaceholder}
          value={pendingId}
          onChange={(event) => setPendingId(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              submitAdd();
            }
          }}
          className="w-44 rounded-lg border border-jira-border bg-white px-2.5 py-1.5 text-xs text-jira-ink placeholder:text-slate-400 focus:border-jira-blue focus:outline-none dark:border-jira-darkBorder dark:bg-jira-darkCanvas dark:text-jira-darkInk"
        />
        <button
          type="button"
          onClick={submitAdd}
          className="rounded-lg border border-jira-border bg-white px-2.5 py-1.5 text-xs font-medium text-jira-ink hover:bg-jira-canvas dark:border-jira-darkBorder dark:bg-jira-darkSurface dark:text-jira-darkInk"
        >
          Add
        </button>
      </div>
    </div>
  );
}

export function QuickTicketDefaultsPanel({
  defaults,
  metadata,
  isConnected,
  isSyncing,
  isModified,
  errors,
  onChange,
  onSyncMetadata,
  onResetDefaults,
}: QuickTicketDefaultsPanelProps) {
  const allComponents = mergeUniqueById(defaults.components, metadata?.components ?? []);
  const selectedComponentIds = new Set(defaults.components.map((c) => c.id));

  const field11518Label = metadata?.fieldsById.customfield_11518?.name ?? 'Team / Equipo';
  const field11321Label = metadata?.fieldsById.customfield_11321?.name ?? 'Area / Categoría';
  const field11681Label = metadata?.fieldsById.customfield_11681?.name ?? 'Custom Flag';

  const options11518 = getAllowedCustomOptions(metadata, 'customfield_11518');
  const options11321 = mergeUniqueById(
    defaults.customfield_11321,
    getAllowedCustomOptions(metadata, 'customfield_11321'),
  );
  const options11681 = getAllowedCustomOptions(metadata, 'customfield_11681');
  const selected11321Ids = new Set(defaults.customfield_11321.map((item) => item.id));

  const toggleComponent = (component: JiraComponent) => {
    onChange((prev) => {
      const exists = prev.components.some((item) => item.id === component.id);
      return {
        ...prev,
        components: exists
          ? prev.components.filter((item) => item.id !== component.id)
          : [...prev.components, component],
      };
    });
  };

  const addComponentById = (id: string) => {
    if (selectedComponentIds.has(id)) return;
    const matched = allComponents.find((c) => c.id === id);
    onChange((prev) => ({
      ...prev,
      components: [...prev.components, matched ?? { id, name: `Component ${id}` }],
    }));
  };

  const toggleCategoryOption = (option: JiraCustomFieldOption) => {
    onChange((prev) => {
      const exists = prev.customfield_11321.some((item) => item.id === option.id);
      return {
        ...prev,
        customfield_11321: exists
          ? prev.customfield_11321.filter((item) => item.id !== option.id)
          : [...prev.customfield_11321, option],
      };
    });
  };

  const addCategoryById = (id: string) => {
    if (selected11321Ids.has(id)) return;
    const matched = options11321.find((item) => item.id === id);
    onChange((prev) => ({
      ...prev,
      customfield_11321: [
        ...prev.customfield_11321,
        matched ?? { id, value: `Option ${id}` },
      ],
    }));
  };

  return (
    <div className="space-y-5 rounded-xl border border-jira-border bg-jira-canvas/70 p-4 sm:p-5 dark:border-jira-darkBorder dark:bg-jira-darkElevated/60">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-jira-border pb-3 dark:border-jira-darkBorder">
        <div>
          <h3 className="text-sm font-semibold text-jira-ink dark:text-jira-darkInk">
            Default Issue Fields
          </h3>
          <p className="mt-0.5 text-xs text-jira-subtle dark:text-jira-darkSubtle">
            Edits apply to this session only and reset to the template defaults on page reload.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isConnected && (
            <button
              type="button"
              onClick={onSyncMetadata}
              disabled={isSyncing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-jira-border bg-white px-3 py-1.5 text-xs font-medium text-jira-ink transition-colors hover:bg-jira-canvas disabled:cursor-not-allowed disabled:opacity-60 dark:border-jira-darkBorder dark:bg-jira-darkSurface dark:text-jira-darkInk dark:hover:bg-jira-darkBorder/60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              {isSyncing ? 'Syncing...' : 'Sync metadata'}
            </button>
          )}

          {isModified && (
            <button
              type="button"
              onClick={onResetDefaults}
              className="inline-flex items-center gap-1.5 rounded-lg border border-jira-border bg-white px-3 py-1.5 text-xs font-medium text-jira-subtle transition-colors hover:bg-jira-canvas hover:text-jira-ink dark:border-jira-darkBorder dark:bg-jira-darkSurface dark:text-jira-darkSubtle dark:hover:bg-jira-darkBorder/60 dark:hover:text-jira-darkInk"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset to template
            </button>
          )}
        </div>
      </div>

      {metadata && metadata.warnings.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex items-center gap-1.5 font-medium">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Partial Jira metadata sync — using template defaults where unavailable:</span>
          </div>
          <ul className="mt-1 list-disc pl-5">
            {metadata.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="qt-project-key" className={LABEL_CLASS}>
            Project Key
          </label>
          <input
            id="qt-project-key"
            type="text"
            value={defaults.projectKey}
            onChange={(event) =>
              onChange((prev) => ({
                ...prev,
                projectKey: event.target.value,
                projectName:
                  event.target.value === 'TRSPLR2021' ? 'ATresPlayer Desarrollos' : '',
              }))
            }
            aria-invalid={Boolean(errors.projectKey)}
            className={INPUT_CLASS}
          />
          {errors.projectKey ? (
            <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.projectKey}</p>
          ) : (
            defaults.projectName && (
              <p className="mt-1 text-xs text-jira-subtle dark:text-jira-darkSubtle">
                {defaults.projectName}
              </p>
            )
          )}
        </div>

        <div>
          <label htmlFor="qt-issue-type" className={LABEL_CLASS}>
            Issue Type
          </label>
          {metadata && metadata.issueTypes.length > 0 ? (
            <select
              id="qt-issue-type"
              value={defaults.issueTypeId}
              onChange={(event) => {
                const selected = metadata.issueTypes.find((t) => t.id === event.target.value);
                onChange((prev) => ({
                  ...prev,
                  issueTypeId: event.target.value,
                  issueTypeName: selected?.name ?? prev.issueTypeName,
                }));
              }}
              className={INPUT_CLASS}
            >
              {!metadata.issueTypes.some((t) => t.id === defaults.issueTypeId) && (
                <option value={defaults.issueTypeId}>
                  {defaults.issueTypeName || 'Custom'} ({defaults.issueTypeId})
                </option>
              )}
              {metadata.issueTypes.map((type) => (
                <option key={type.id} value={type.id}>
                  {type.name} ({type.id})
                </option>
              ))}
            </select>
          ) : (
            <input
              id="qt-issue-type"
              type="text"
              value={defaults.issueTypeId}
              onChange={(event) =>
                onChange((prev) => ({
                  ...prev,
                  issueTypeId: event.target.value,
                  issueTypeName: event.target.value === '1' ? 'Bug' : '',
                }))
              }
              aria-invalid={Boolean(errors.issueTypeId)}
              className={INPUT_CLASS}
            />
          )}
          {errors.issueTypeId ? (
            <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.issueTypeId}</p>
          ) : (
            defaults.issueTypeName && (
              <p className="mt-1 text-xs text-jira-subtle dark:text-jira-darkSubtle">
                {defaults.issueTypeName}
              </p>
            )
          )}
        </div>

        <div>
          <label htmlFor="qt-parent-key" className={LABEL_CLASS}>
            Parent Epic Key
          </label>
          <input
            id="qt-parent-key"
            type="text"
            placeholder="TRSPLR2021-20862"
            value={defaults.parentKey}
            onChange={(event) =>
              onChange((prev) => ({
                ...prev,
                parentKey: event.target.value,
                parentSummary:
                  event.target.value === 'TRSPLR2021-20862' ? 'Incidencias ATP 2026' : '',
              }))
            }
            className={INPUT_CLASS}
          />
          {defaults.parentSummary && (
            <p className="mt-1 text-xs text-jira-subtle dark:text-jira-darkSubtle">
              {defaults.parentSummary}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="qt-priority" className={LABEL_CLASS}>
            Priority
          </label>
          {metadata && metadata.priorities.length > 0 ? (
            <select
              id="qt-priority"
              value={defaults.priorityId}
              onChange={(event) => {
                const selected = metadata.priorities.find((p) => p.id === event.target.value);
                onChange((prev) => ({
                  ...prev,
                  priorityId: event.target.value,
                  priorityName: selected?.name ?? '',
                }));
              }}
              className={INPUT_CLASS}
            >
              <option value="">None</option>
              {defaults.priorityId &&
                !metadata.priorities.some((p) => p.id === defaults.priorityId) && (
                  <option value={defaults.priorityId}>
                    {defaults.priorityName || 'Priority'} ({defaults.priorityId})
                  </option>
                )}
              {metadata.priorities.map((priority) => (
                <option key={priority.id} value={priority.id}>
                  {priority.name} ({priority.id})
                </option>
              ))}
            </select>
          ) : (
            <input
              id="qt-priority"
              type="text"
              placeholder="Priority ID (e.g. 4)"
              value={defaults.priorityId}
              onChange={(event) =>
                onChange((prev) => ({
                  ...prev,
                  priorityId: event.target.value,
                  priorityName: event.target.value === '4' ? 'Baja' : '',
                }))
              }
              className={INPUT_CLASS}
            />
          )}
          {defaults.priorityName && (
            <p className="mt-1 text-xs text-jira-subtle dark:text-jira-darkSubtle">
              {defaults.priorityName}
            </p>
          )}
        </div>

        <ChipMultiSelectField
          label="Components"
          items={allComponents}
          selectedIds={selectedComponentIds}
          getLabel={(component) => component.name}
          addInputAriaLabel="Add component ID"
          addPlaceholder="Add component ID..."
          onToggle={toggleComponent}
          onAddById={addComponentById}
        />

        <div>
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="qt-assignee" className={LABEL_CLASS}>
              Assignee Account ID
            </label>
            <div className="flex items-center gap-2">
              {metadata?.currentUser &&
                metadata.currentUser.accountId !== defaults.assigneeAccountId && (
                  <button
                    type="button"
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        assigneeAccountId: metadata.currentUser!.accountId,
                        assigneeDisplayName: metadata.currentUser!.displayName,
                      }))
                    }
                    className="text-xs font-medium text-jira-blue hover:underline dark:text-jira-darkBlue"
                  >
                    Assign to me
                  </button>
                )}
              {defaults.assigneeAccountId && (
                <button
                  type="button"
                  onClick={() =>
                    onChange((prev) => ({
                      ...prev,
                      assigneeAccountId: '',
                      assigneeDisplayName: '',
                    }))
                  }
                  className="text-xs text-jira-subtle hover:text-jira-ink dark:text-jira-darkSubtle dark:hover:text-jira-darkInk"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
          <input
            id="qt-assignee"
            type="text"
            placeholder="Unassigned"
            value={defaults.assigneeAccountId}
            onChange={(event) =>
              onChange((prev) => ({
                ...prev,
                assigneeAccountId: event.target.value,
                assigneeDisplayName:
                  event.target.value === '627a38c1ea6ca000697371e7'
                    ? 'Joaquim Monserrat Companys'
                    : '',
              }))
            }
            className={INPUT_CLASS}
          />
          {defaults.assigneeDisplayName && (
            <p className="mt-1 text-xs text-jira-subtle dark:text-jira-darkSubtle">
              {defaults.assigneeDisplayName}
            </p>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="qt-sprint-id" className={LABEL_CLASS}>
              Sprint ID (customfield_10000)
            </label>
            {defaults.sprintId !== null && (
              <button
                type="button"
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    sprintId: null,
                    sprintName: '',
                  }))
                }
                className="text-xs text-jira-subtle hover:text-jira-ink dark:text-jira-darkSubtle dark:hover:text-jira-darkInk"
              >
                Clear
              </button>
            )}
          </div>
          <input
            id="qt-sprint-id"
            type="number"
            placeholder="Leave blank for backlog"
            value={defaults.sprintId ?? ''}
            onChange={(event) => {
              const raw = event.target.value.trim();
              const parsed = raw === '' ? null : Number.parseInt(raw, 10);
              onChange((prev) => ({
                ...prev,
                sprintId: parsed !== null && Number.isFinite(parsed) ? parsed : null,
                sprintName: parsed === 11432 ? 'ATPScrum Sprint 26-16' : '',
              }));
            }}
            className={INPUT_CLASS}
          />
          {defaults.sprintName && (
            <p className="mt-1 text-xs text-jira-subtle dark:text-jira-darkSubtle">
              {defaults.sprintName} (Board {defaults.sprintBoardId})
            </p>
          )}
          {metadata && metadata.activeSprints.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {metadata.activeSprints.map((sprint) =>
                sprint.id === defaults.sprintId ? null : (
                  <button
                    key={sprint.id}
                    type="button"
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        sprintId: sprint.id,
                        sprintName: sprint.name,
                      }))
                    }
                    className="rounded-md border border-blue-200 bg-jira-blueSoft px-2 py-0.5 text-xs font-medium text-jira-blue hover:bg-blue-100 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-jira-darkBlue"
                  >
                    Use active: {sprint.name} (#{sprint.id})
                  </button>
                ),
              )}
            </div>
          )}
        </div>

        <SingleCustomOptionField
          id="qt-cf-11518"
          label={field11518Label}
          fieldId="customfield_11518"
          placeholder="Option ID (e.g. 10981)"
          defaultOptionId="10981"
          defaultOptionLabel="Equipo ATP Front"
          value={defaults.customfield_11518}
          options={options11518}
          onSelect={(next) =>
            onChange((prev) => ({ ...prev, customfield_11518: next }))
          }
        />

        <SingleCustomOptionField
          id="qt-cf-11681"
          label={field11681Label}
          fieldId="customfield_11681"
          placeholder="Option ID (e.g. 11516)"
          defaultOptionId="11516"
          defaultOptionLabel="No"
          value={defaults.customfield_11681}
          options={options11681}
          onSelect={(next) =>
            onChange((prev) => ({ ...prev, customfield_11681: next }))
          }
        />

        <ChipMultiSelectField
          label={`${field11321Label} (customfield_11321)`}
          items={options11321}
          selectedIds={selected11321Ids}
          getLabel={(option) => option.value}
          addInputAriaLabel="Add customfield_11321 option ID"
          addPlaceholder="Add option ID..."
          onToggle={toggleCategoryOption}
          onAddById={addCategoryById}
        />

        <div>
          <label htmlFor="qt-reporter" className={LABEL_CLASS}>
            Reporter Account ID (optional)
          </label>
          <input
            id="qt-reporter"
            type="text"
            placeholder="Blank = inferred from Jira auth"
            value={defaults.reporterAccountId}
            onChange={(event) =>
              onChange((prev) => ({
                ...prev,
                reporterAccountId: event.target.value,
              }))
            }
            className={INPUT_CLASS}
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="qt-extra-json" className={LABEL_CLASS}>
            Extra / Raw JSON Fields Override
          </label>
          <textarea
            id="qt-extra-json"
            rows={3}
            spellCheck={false}
            placeholder='{"labels": ["conviva"]}'
            value={defaults.extraFieldsJson}
            onChange={(event) =>
              onChange((prev) => ({
                ...prev,
                extraFieldsJson: event.target.value,
              }))
            }
            aria-invalid={Boolean(errors.extraFieldsJson)}
            className={`${INPUT_CLASS} font-mono text-xs`}
          />
          {errors.extraFieldsJson ? (
            <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.extraFieldsJson}</p>
          ) : (
            <p className="mt-1 text-xs text-jira-subtle dark:text-jira-darkSubtle">
              Merged into <code>fields</code> on submit so you can override or add any Jira field ID.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
