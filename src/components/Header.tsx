import { Moon, Plug, Sun } from 'lucide-react';
import type { JiraConnectionConfig, ThemeMode } from '../types/jira';

interface HeaderProps {
  connection: JiraConnectionConfig | null;
  theme: ThemeMode;
  onOpenConnectionModal: () => void;
  onToggleTheme: () => void;
  onNavigateHome?: () => void;
}

export function Header({
  connection,
  theme,
  onOpenConnectionModal,
  onToggleTheme,
  onNavigateHome,
}: HeaderProps) {
  const brandContent = (
    <>
      <div
        className="flex h-9 w-9 items-center justify-center rounded-lg bg-jira-blue text-white shadow-sm"
        aria-hidden="true"
      >
        <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none">
          <path
            d="M5 6.5h14v3h-5.5V19h-3V9.5H5v-3Z"
            fill="currentColor"
          />
        </svg>
      </div>
      <div className="flex items-baseline gap-2">
        <span className="text-base font-semibold tracking-tight text-jira-ink dark:text-jira-darkInk">
          Jira Tools
        </span>
        <span className="hidden text-xs font-medium text-jira-subtle sm:inline dark:text-jira-darkSubtle">
          Cloud Workspace
        </span>
      </div>
    </>
  );

  return (
    <header className="sticky top-0 z-20 border-b border-jira-border bg-white/95 backdrop-blur-sm dark:border-jira-darkBorder dark:bg-jira-darkSurface/95">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {onNavigateHome ? (
          <button
            type="button"
            onClick={onNavigateHome}
            className="flex items-center gap-3 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jira-blue"
          >
            {brandContent}
          </button>
        ) : (
          <div className="flex items-center gap-3">{brandContent}</div>
        )}

        <div className="flex items-center gap-2.5 sm:gap-3">
          {connection ? (
            <button
              type="button"
              onClick={onOpenConnectionModal}
              className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800 transition-colors hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jira-blue dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-900/60"
            >
              <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
              <span className="max-w-[180px] truncate sm:max-w-[240px]">
                Connected · {connection.siteUrl}
              </span>
            </button>
          ) : (
            <div className="flex items-center gap-2.5">
              <span className="hidden items-center gap-1.5 rounded-full border border-jira-border bg-jira-canvas px-2.5 py-1 text-xs font-medium text-jira-subtle sm:inline-flex dark:border-jira-darkBorder dark:bg-jira-darkElevated dark:text-jira-darkSubtle">
                <span
                  className="h-2 w-2 rounded-full bg-slate-400 dark:bg-slate-500"
                  aria-hidden="true"
                />
                Not connected
              </span>
              <button
                type="button"
                onClick={onOpenConnectionModal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-jira-blue px-3.5 py-1.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-jira-blueHover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jira-blue focus-visible:ring-offset-2 dark:focus-visible:ring-offset-jira-darkSurface"
              >
                <Plug className="h-4 w-4" aria-hidden="true" />
                Connect Jira
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-jira-border bg-white text-jira-subtle transition-colors hover:bg-jira-canvas hover:text-jira-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jira-blue dark:border-jira-darkBorder dark:bg-jira-darkElevated dark:text-jira-darkSubtle dark:hover:bg-jira-darkBorder/60 dark:hover:text-jira-darkInk"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
