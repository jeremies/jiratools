import type { JiraTool } from '../types/jira';

/**
 * Registry of placeholder tools shown on the home page.
 * Replace entries or attach route targets here as real Jira Cloud tools are built.
 */
export const JIRA_TOOLS: JiraTool[] = [
  {
    id: 'tool-1',
    slug: 'tool-1',
    title: 'Tool 1',
    description:
      'Sample description for Tool 1. Placeholder module ready for a Jira Cloud workflow.',
    badge: 'Placeholder',
    icon: 'search',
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
