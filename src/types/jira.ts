export type ToolIconName =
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
