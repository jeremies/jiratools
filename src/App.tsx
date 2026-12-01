import { useEffect, useState } from 'react';
import { Header } from './components/Header';
import { JiraConnectionModal } from './components/JiraConnectionModal';
import { QuickTicketView } from './components/QuickTicketView';
import { ToolGrid } from './components/ToolGrid';
import { JIRA_TOOLS } from './data/tools';
import { clearConnection, loadSavedConnection, saveConnection } from './lib/connection';
import { applyTheme, getInitialTheme } from './lib/theme';
import type { JiraConnectionConfig, JiraConnectionFormValues, ThemeMode } from './types/jira';

export function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [connection, setConnection] = useState<JiraConnectionConfig | null>(() =>
    loadSavedConnection(),
  );
  const [isConnectionModalOpen, setIsConnectionModalOpen] = useState(false);
  const [activeToolId, setActiveToolId] = useState<string | null>(null);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  const handleConnect = (values: JiraConnectionFormValues) => {
    const saved = saveConnection(values);
    setConnection(saved);
    setIsConnectionModalOpen(false);
  };

  const handleDisconnect = () => {
    clearConnection();
    setConnection(null);
    setIsConnectionModalOpen(false);
  };

  return (
    <div className="min-h-screen bg-jira-canvas text-jira-ink transition-colors dark:bg-jira-darkCanvas dark:text-jira-darkInk">
      <Header
        connection={connection}
        theme={theme}
        onOpenConnectionModal={() => setIsConnectionModalOpen(true)}
        onToggleTheme={handleToggleTheme}
        onNavigateHome={activeToolId ? () => setActiveToolId(null) : undefined}
      />

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
        {activeToolId === 'quick-ticket' ? (
          <QuickTicketView
            connection={connection}
            onBack={() => setActiveToolId(null)}
            onOpenConnectionModal={() => setIsConnectionModalOpen(true)}
          />
        ) : (
          <>
            <div className="mb-8 max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-jira-blue dark:text-jira-darkBlue">
                Jira Cloud Suite
              </p>
              <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-jira-ink sm:text-3xl dark:text-jira-darkInk">
                Select a Jira tool
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-jira-subtle sm:text-base dark:text-jira-darkSubtle">
                Choose a workspace tool below to get started. Placeholder cards are shown while
                remaining tools are being built.
              </p>
            </div>

            <ToolGrid
              tools={JIRA_TOOLS}
              onSelectTool={(tool) => setActiveToolId(tool.id)}
            />
          </>
        )}
      </main>

      <JiraConnectionModal
        isOpen={isConnectionModalOpen}
        connection={connection}
        onClose={() => setIsConnectionModalOpen(false)}
        onConnect={handleConnect}
        onDisconnect={handleDisconnect}
      />
    </div>
  );
}

export default App;
