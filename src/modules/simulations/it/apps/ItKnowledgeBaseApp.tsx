import { useEffect, useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, ShieldCheck } from 'lucide-react';
import { Alert, Badge, Button, EmptyState, Input, useToastStore } from '@/src/components/ui';
import { SimulationAppComponentProps } from '@/src/modules/desktop/types';
import { useAuthStore } from '@/src/store/useAuthStore';
import { SimulationStatus } from '@/src/types';
import { useSimulationStore } from '../../core';
import { IT_KNOWLEDGE_BASE_ARTICLES } from '../itSeedData';
import { useItWorkspaceStore } from '../itWorkspaceStore';

/**
 * IT Knowledge Base application housing troubleshooting guides, approved diagnostic SOPs,
 * IT security policies, escalation procedures, and the Software Approval Policy.
 */
export function ItKnowledgeBaseApp({ notify }: SimulationAppComponentProps) {
  const user = useAuthStore((state) => state.user);
  const activeState = useSimulationStore((state) => state.activeState);
  const recordWorkspaceAction = useSimulationStore(
    (state) => state.recordWorkspaceAction,
  );
  const pushToast = useToastStore((state) => state.pushToast);

  const workspace = useItWorkspaceStore((state) => state.workspace);
  const initForSession = useItWorkspaceStore((state) => state.initForSession);
  const markKbArticleRead = useItWorkspaceStore(
    (state) => state.markKbArticleRead,
  );

  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState(
    IT_KNOWLEDGE_BASE_ARTICLES[0]?.id ?? '',
  );

  useEffect(() => {
    if (activeState && (!workspace || workspace.sessionId !== activeState.sessionId)) {
      initForSession(activeState.sessionId);
    }
  }, [activeState, workspace, initForSession]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return IT_KNOWLEDGE_BASE_ARTICLES;
    return IT_KNOWLEDGE_BASE_ARTICLES.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q),
    );
  }, [query]);

  const selected =
    IT_KNOWLEDGE_BASE_ARTICLES.find((a) => a.id === selectedId) ?? filtered[0];

  if (!activeState || !workspace) {
    return (
      <div className="p-6">
        <EmptyState
          title="Knowledge Base unavailable"
          description="Open an active IT WORKSIM shift to consult company procedures."
        />
      </div>
    );
  }

  const isReadOnly = activeState.status !== SimulationStatus.InProgress;

  function handleMarkReviewed(articleId: string, title: string) {
    markKbArticleRead(articleId);
    recordWorkspaceAction(user, {
      appId: 'app-it-knowledgebase',
      actionKey: `kb:${articleId}`,
      artifactType: 'log',
      summary: `Knowledge Base: Reviewed policy/procedure "${title}".`,
      criteriaPoints: {
        'crit-it-docs': 2,
        'crit-it-judg': articleId === 'kb-software-policy' ? 2 : 0,
      },
    });
    notify({
      title: 'Policy Verification Logged',
      message: `Recorded review of ${title}.`,
      tone: 'success',
    });
    pushToast({
      title: 'Procedure Confirmed',
      description: 'Review saved to your compliance record.',
      tone: 'success',
    });
  }

  return (
    <div className="p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-blue-700" aria-hidden="true" />
            <span>Nexa IT Knowledge Base & Policies</span>
          </h3>
          <p className="text-xs text-slate-500">
            Approved troubleshooting SOPs, escalation rules, and software security policies.
          </p>
        </div>
        <div className="w-60">
          <Input
            aria-label="Search Knowledge Base"
            placeholder="Search policy or guide..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      {isReadOnly && (
        <Alert
          tone={activeState.status === SimulationStatus.Paused ? 'warning' : 'info'}
          title={
            activeState.status === SimulationStatus.Paused
              ? 'Simulation Paused'
              : activeState.status === SimulationStatus.Completed
                ? 'Shift Tasks Completed'
                : 'Shift Submitted — Read Only'
          }
        >
          {activeState.status === SimulationStatus.Paused
            ? 'Resume the simulation to log new Knowledge Base policy acknowledgments.'
            : activeState.status === SimulationStatus.Completed
              ? 'All shift tasks are complete. Open Tasks or Workplace Brief to submit your final shift.'
              : 'Knowledge Base policies remain readable; compliance logging is locked after submission.'}
        </Alert>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-5 border border-slate-200 rounded-xl divide-y divide-slate-200 bg-white">
          {filtered.map((article) => {
            const reviewed = workspace.readKbArticleIds.includes(article.id);
            const isSelected = selected?.id === article.id;
            return (
              <button
                key={article.id}
                type="button"
                onClick={() => setSelectedId(article.id)}
                className={`w-full text-left p-3 transition-colors cursor-pointer ${
                  isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-blue-700">
                    {article.category}
                  </span>
                  {reviewed && <Badge tone="success">Reviewed</Badge>}
                </div>
                <p className="mt-1 text-xs font-semibold text-slate-900">
                  {article.title}
                </p>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-7">
          {selected ? (
            <div className="border border-slate-200 rounded-xl bg-white p-4 space-y-4">
              <div className="border-b border-slate-200 pb-3">
                <p className="text-xs font-semibold text-blue-700">
                  {selected.category}
                </p>
                <h4 className="mt-1 text-sm font-bold text-slate-900">
                  {selected.title}
                </h4>
                <p className="mt-1 text-xs text-slate-600">{selected.summary}</p>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-900">
                  Procedure & Standards
                </p>
                <ul className="space-y-2">
                  {selected.steps.map((step) => (
                    <li
                      key={step}
                      className="text-xs leading-relaxed text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-2.5"
                    >
                      {step}
                    </li>
                  ))}
                </ul>
              </div>

              {selected.approvedAlternatives && (
                <div className="space-y-2 pt-2 border-t border-slate-200">
                  <p className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                    <span>Approved Software Catalog Alternatives</span>
                  </p>
                  <ul className="space-y-1.5">
                    {selected.approvedAlternatives.map((alt) => (
                      <li
                        key={alt}
                        className="text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 rounded px-3 py-2"
                      >
                        {alt}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex justify-end pt-2 border-t border-slate-200">
                {workspace.readKbArticleIds.includes(selected.id) ? (
                  <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    Reviewed & Logged
                  </span>
                ) : (
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={isReadOnly}
                    onClick={() =>
                      handleMarkReviewed(selected.id, selected.title)
                    }
                  >
                    Acknowledge & Log Procedure Review
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <EmptyState
              title="No article selected"
              description="Select a Knowledge Base entry on the left."
            />
          )}
        </div>
      </div>
    </div>
  );
}
