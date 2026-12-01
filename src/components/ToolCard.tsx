import {
  BarChart3,
  Clock,
  FileText,
  GitBranch,
  Layers,
  Search,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { JiraTool, ToolIconName } from '../types/jira';

const TOOL_ICON_MAP: Record<ToolIconName, LucideIcon> = {
  zap: Zap,
  search: Search,
  layers: Layers,
  'bar-chart': BarChart3,
  'file-text': FileText,
  clock: Clock,
  'git-branch': GitBranch,
};

interface ToolCardProps {
  tool: JiraTool;
  onSelect?: (tool: JiraTool) => void;
}

export function ToolCard({ tool, onSelect }: ToolCardProps) {
  const Icon = TOOL_ICON_MAP[tool.icon];
  const isLive = tool.badge !== 'Placeholder';

  return (
    <button
      type="button"
      onClick={() => {
        if (isLive) {
          onSelect?.(tool);
        }
      }}
      className="group flex h-full w-full flex-col justify-between rounded-xl border border-jira-border bg-white p-6 text-left shadow-card transition-all duration-150 hover:-translate-y-0.5 hover:border-jira-blue/45 hover:shadow-cardHover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jira-blue focus-visible:ring-offset-2 dark:border-jira-darkBorder dark:bg-jira-darkSurface dark:hover:border-jira-darkBlue/60 dark:focus-visible:ring-jira-darkBlue dark:focus-visible:ring-offset-jira-darkCanvas"
    >
      <div>
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-jira-blueSoft text-jira-blue transition-colors group-hover:bg-jira-blue group-hover:text-white dark:bg-jira-darkElevated dark:text-jira-darkBlue dark:group-hover:bg-jira-darkBlue dark:group-hover:text-jira-darkCanvas">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>

          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
              isLive
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300'
                : 'border-jira-border bg-jira-canvas text-jira-subtle dark:border-jira-darkBorder dark:bg-jira-darkElevated dark:text-jira-darkSubtle'
            }`}
          >
            {tool.badge}
          </span>
        </div>

        <h2 className="text-base font-semibold tracking-tight text-jira-ink dark:text-jira-darkInk">
          {tool.title}
        </h2>

        <p className="mt-2 text-sm leading-relaxed text-jira-subtle dark:text-jira-darkSubtle">
          {tool.description}
        </p>
      </div>
    </button>
  );
}
