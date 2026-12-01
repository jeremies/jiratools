import type { JiraTool } from '../types/jira';
import { ToolCard } from './ToolCard';

interface ToolGridProps {
  tools: JiraTool[];
}

export function ToolGrid({ tools }: ToolGridProps) {
  return (
    <section aria-label="Available Jira tools">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {tools.map((tool) => (
          <ToolCard key={tool.id} tool={tool} />
        ))}
      </div>
    </section>
  );
}
