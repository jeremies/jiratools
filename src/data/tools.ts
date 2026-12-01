import type { JiraTool } from '../types/jira';

/**
 * Registry of tools shown on the home page.
 */
export const JIRA_TOOLS: JiraTool[] = [
  {
    id: 'quick-ticket',
    slug: 'quick-ticket',
    title: 'QuickTicket',
    description:
      'Create a Jira issue in seconds with pre-filled project, epic, sprint, components, and custom field defaults.',
    badge: 'Live',
    icon: 'zap',
  },
  {
    id: 'tool-2',
    slug: 'tool-2',
    title: 'Tool 2',
    description:
      'Sample description for Tool 2. Placeholder module ready for a Jira Cloud workflow.',
    badge: 'Placeholder',
    icon: 'layers',
  },
  {
    id: 'tool-3',
    slug: 'tool-3',
    title: 'Tool 3',
    description:
      'Sample description for Tool 3. Placeholder module ready for a Jira Cloud workflow.',
    badge: 'Placeholder',
    icon: 'bar-chart',
  },
  {
    id: 'tool-4',
    slug: 'tool-4',
    title: 'Tool 4',
    description:
      'Sample description for Tool 4. Placeholder module ready for a Jira Cloud workflow.',
    badge: 'Placeholder',
    icon: 'file-text',
  },
  {
    id: 'tool-5',
    slug: 'tool-5',
    title: 'Tool 5',
    description:
      'Sample description for Tool 5. Placeholder module ready for a Jira Cloud workflow.',
    badge: 'Placeholder',
    icon: 'clock',
  },
  {
    id: 'tool-6',
    slug: 'tool-6',
    title: 'Tool 6',
    description:
      'Sample description for Tool 6. Placeholder module ready for a Jira Cloud workflow.',
    badge: 'Placeholder',
    icon: 'git-branch',
  },
];
