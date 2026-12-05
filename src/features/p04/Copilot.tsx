import { preferredScenario, subscribeInputs, inputVersion } from '@/services/p04/inputs';
import { useSyncExternalStore } from 'react';
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { MessageSquareText } from 'lucide-react';
import { useSession } from '@/stores/session';
import { businessRoles, getP04Context } from '@/services/p04/canonical';
import { Drawer } from './Drawer';
import { Button, ButtonLink } from '@/components/ui/Button';
import { answerQuestion, type Answer } from './copilotIntents';
import { useWorkflow, workflowKey } from './workflow';
import { subscribe } from '@/stores/events';
import { Action } from './ui';
import { resolveCopilotContext, applyCopilotRevision } from './copilotContext';
import { inputClass } from './ui';
import { scenarioName, citationLabel } from './presentation';
interface Message extends Answer {
  question: string;
  answer: string;
  source: string;
  to?: string;
  action?: 'NAVIGATE' | 'PREVIEW_REVISION';
}
export default function Copilot() {
  const { pathname, search } = useLocation(),
    role = useSession((s) => s.role),
    id = pathname.match(/^\/app\/projects\/([^/]+)/)?.[1];
  useSyncExternalStore(subscribeInputs, inputVersion, inputVersion);
  const selectedSnapshot = new URLSearchParams(search).get('snapshot') ?? (id ? preferredScenario(id)?.snapshotId : undefined);
  const savedOverlays = useWorkflow((s) => s.overlays);
  const [open, setOpen] = useState(false),
    [question, setQuestion] = useState(''),
    [messages, setMessages] = useState<Message[]>([]);
  useEffect(
    () =>
      subscribe((e) => {
        if (e.type === 'DEMO_RESET') {
          threads.current = {};
          setMessages([]);
          setQuestion('');
          setOpen(false);
        }
      }),
    [],
  );
  const threads = useRef<Record<string, Message[]>>({}),
    lastRole = useRef(role);
  const key = `${id ?? 'none'}:${role}`;
  useEffect(() => {
    if (lastRole.current !== role) {
      threads.current = {};
      lastRole.current = role;
    }
    setOpen(false);
    setQuestion('');
    setMessages(threads.current[key] ?? []);
  }, [key, role]);
  if (!businessRoles.includes(role) || !pathname.startsWith('/app'))
    return null;
  let c;
  try {
    c = id ? getP04Context(id, role, selectedSnapshot ?? undefined) : null;
  } catch {
    c = null;
  }
  const activeContext = c
    ? resolveCopilotContext(
        pathname,
        search,
        c,
        savedOverlays[
          workflowKey(c.project.id, c.snapshots[0]?.id ?? 'UNSAVED')
        ],
      )
    : null;
  return (
    <>
      <button
        type="button"
        aria-label="Open contextual Copilot"
        onClick={() => setOpen(true)}
        className="no-print fixed bottom-5 right-5 z-40 inline-flex h-11 items-center gap-2 rounded-full border border-border bg-surface px-4 text-[13px] font-medium text-ink shadow-[var(--shadow-pop)] max-sm:h-11 max-sm:w-11 max-sm:justify-center max-sm:px-0"
      >
        <MessageSquareText size={16} className="text-accent-strong" />
        <span className="max-sm:hidden">Copilot</span>
      </button>
      <Drawer open={open} onClose={() => setOpen(false)} title="Copilot">
        {!c ? (
          <p className="text-sm">
            Open a project to ask about its documents and energy performance.
          </p>
        ) : (
          <>
            <p className="text-sm text-muted">
              {scenarioName(activeContext?.scenarioId)}
            </p>
            <div className="flex flex-wrap gap-2">
              {[
                'What evidence is missing?',
                'Why did generation fall?',
                'Compare expansion options',
              ].map((q) => (
                <Button size="sm" key={q} onClick={() => setQuestion(q)}>
                  {q}
                </Button>
              ))}
            </div>
            <div className="space-y-4" aria-live="polite">
              {messages.map((m, i) => (
                <div
                  key={i}
                  className="rounded-md border border-border p-4 text-sm"
                >
                  <strong>{m.question}</strong>
                  <p className="mt-3 leading-relaxed text-muted">{m.answer}</p>
                  <details className="mt-3">
                    <summary className="cursor-pointer text-xs">
                      Evidence
                    </summary>
                    <p className="mt-2 text-xs text-muted">{citationLabel(m.source)}</p>
                  </details>
                  {m.to && (
                    <details className="mt-3">
                      <summary className="cursor-pointer text-xs">
                        Action preview
                      </summary>
                      <p className="mt-2 break-all text-xs text-muted">
                        {m.action === 'PREVIEW_REVISION' ? 'Prepare a revision for human review. Installed equipment remains unchanged.' : 'Open the relevant project view. No approval or equipment change is recorded.'}
                      </p>
                    </details>
                  )}
                  {m.action === 'PREVIEW_REVISION' &&
                    c.project.id === 'PROJ-C' && (
                      <div className="mt-3">
                        <Action
                          label="Prepare 50 kWp draft for review"
                          disabled={role === 'APPROVER'}
                          description="Prepare a 50 kWp expansion draft from the selected evidence. Design review and financial evaluation remain pending; installed capacity stays 200 kWp."
                          onConfirm={(reason) =>
                            useWorkflow
                              .getState()
                              .update(
                                c.project.id,
                                m.actionContext!.parentId,
                                'COPILOT_DRAFT_CONFIRMED',
                                reason,
                                (o) =>
                                  applyCopilotRevision(
                                    o,
                                    c,
                                    m.actionContext!,
                                    resolveCopilotContext(
                                      pathname,
                                      search,
                                      c,
                                      o,
                                    ),
                                    useSession.getState().role,
                                    reason,
                                  ),
                              )
                          }
                        />
                      </div>
                    )}
                  {m.to && (
                    <div className="mt-3">
                      <ButtonLink
                        size="sm"
                        to={m.to}
                        onClick={() => setOpen(false)}
                      >
                        Open recommended view
                      </ButtonLink>
                    </div>
                  )}
                </div>
              ))}
            </div>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!question.trim()) return;
                const overlay =
                  savedOverlays[
                    workflowKey(c.project.id, c.snapshots[0]?.id ?? 'UNSAVED')
                  ];
                const response: Message = {
                  question,
                  ...answerQuestion(
                    question,
                    c,
                    overlay,
                    resolveCopilotContext(pathname, search, c, overlay),
                  ),
                };
                const next = [...messages, response];
                threads.current[key] = next;
                setMessages(next);
                setQuestion('');
              }}
            >
              <label className="sr-only" htmlFor="p04-question">
                Ask about this project
              </label>
              <input
                id="p04-question"
                className={inputClass}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                maxLength={240}
              />
              <Button
                type="submit"
                size="md"
                variant="primary"
                disabled={!question.trim()}
              >
                Ask
              </Button>
            </form>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                threads.current[key] = [];
                setMessages([]);
              }}
            >
              Clear conversation
            </Button>
          </>
        )}
      </Drawer>
    </>
  );
}
