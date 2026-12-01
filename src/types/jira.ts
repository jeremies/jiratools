export type ToolIconName =
  | 'zap'
  | 'search'
  | 'layers'
  | 'bar-chart'
  | 'file-text'
  | 'clock'
  | 'git-branch';

export interface JiraTool {
  id: string;
  slug: string;
  title: string;
  description: string;
  badge: string;
  icon: ToolIconName;
}

export interface JiraConnectionConfig {
  siteUrl: string;
  email: string;
  apiToken: string;
  connectedAt: string;
}

export interface JiraConnectionFormValues {
  siteUrl: string;
  email: string;
  apiToken: string;
}

export type ThemeMode = 'light' | 'dark';

export interface JiraUser {
  accountId: string;
  displayName: string;
  emailAddress?: string;
  active?: boolean;
}

export interface JiraComponent {
  id: string;
  name: string;
  description?: string;
}

export interface JiraPriority {
  id: string;
  name: string;
  iconUrl?: string;
}

export interface JiraIssueType {
  id: string;
  name: string;
  subtask?: boolean;
  description?: string;
  iconUrl?: string;
}

export interface JiraCustomFieldOption {
  id: string;
  value: string;
}

export interface JiraSprint {
  id: number;
  name: string;
  state: string;
  boardId?: number;
  startDate?: string;
  endDate?: string;
}

export interface JiraCreateMetaAllowedValue {
  id?: string;
  value?: string;
  name?: string;
  key?: string;
}

export interface JiraCreateMetaField {
  fieldId: string;
  name: string;
  required: boolean;
  schema?: {
    type?: string;
    items?: string;
    system?: string;
    custom?: string;
  };
  allowedValues?: JiraCreateMetaAllowedValue[];
}

export interface JiraCreatedIssue {
  id: string;
  key: string;
  self: string;
}

export interface QuickTicketDefaults {
  projectKey: string;
  projectName: string;
  issueTypeId: string;
  issueTypeName: string;
  parentKey: string;
  parentSummary: string;
  priorityId: string;
  priorityName: string;
  components: JiraComponent[];
  assigneeAccountId: string;
  assigneeDisplayName: string;
  sprintId: number | null;
  sprintName: string;
  sprintBoardId: number;
  customfield_11518: JiraCustomFieldOption | null;
  customfield_11321: JiraCustomFieldOption[];
  customfield_11681: JiraCustomFieldOption | null;
  reporterAccountId: string;
  extraFieldsJson: string;
}

export interface QuickTicketFormState {
  summary: string;
  description: string;
  defaults: QuickTicketDefaults;
}

export interface QuickTicketMetadata {
  currentUser?: JiraUser;
  issueTypes: JiraIssueType[];
  priorities: JiraPriority[];
  components: JiraComponent[];
  activeSprints: JiraSprint[];
  fieldsById: Record<string, JiraCreateMetaField>;
  syncedAt?: string;
  warnings: string[];
}

export interface CreatedTicketRecord {
  id: string;
  key: string;
  summary: string;
  url: string;
  createdAt: string;
}
