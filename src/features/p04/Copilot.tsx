import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { MessageSquareText } from 'lucide-react';
import { useSession } from '@/stores/session';
import { businessRoles, getP04Context } from '@/services/p04/canonical';
import { Drawer } from './Drawer';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { answerQuestion } from './copilotIntents';
import { useWorkflow, workflowKey } from './workflow';
import { subscribe } from '@/stores/events';
import { Action } from './ui';
import { evidenceVersion } from './RevisionActions';
import { inputClass } from './ui';
interface Message {
  question: string;
  answer: string;
  source: string;
  to?: string;
  action?: 'NAVIGATE' | 'PREVIEW_REVISION';
}
export default function Copilot() {
  const { pathname } = useLocation(),
    role = useSession((s) => s.role),
    id = pathname.match(/^\/app\/projects\/([^/]+)/)?.[1];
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
    c = id ? getP04Context(id, role) : null;
  } catch {
    c = null;
  }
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
        <Badge tone="sim">Scripted mock assistant</Badge>
        {!c ? (
          <p className="text-sm">
            Select a canonical project to ask about its evidence.
          </p>
        ) : (
          <>
            <p className="text-sm text-muted">
              {id} · {c.project.selectedScenarioId} ·{' '}
              {pathname.split('/').at(-1)} · data {c.asOf}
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
                    <p className="mt-2 text-xs text-muted">{m.source}</p>
                  </details>
                  {m.to && (
                    <details className="mt-3">
                      <summary className="cursor-pointer text-xs">
                        Action preview: {m.action ?? 'NAVIGATE'}
                      </summary>
                      <p className="mt-2 break-all text-xs text-muted">
                        {m.to} · opens this project context without approving or
                        installing anything.
                      </p>
                    </details>
                  )}
                  {m.action === 'PREVIEW_REVISION' &&
                    c.project.id === 'PROJ-C' && (
                      <div className="mt-3">
                        <Action
                          label="Prepare 50 kWp draft for review"
                          disabled={role === 'APPROVER'}
                          description="REV-C-002 · SNAP-C-001 · +50 kWp proposed. Installed capacity remains 200 kWp. P02/P03 detailed integration is pending."
                          onConfirm={(reason) =>
                            useWorkflow
                              .getState()
                              .update(
                                c.project.id,
                                'SNAP-C-001',
                                'COPILOT_DRAFT_CONFIRMED',
                                reason,
                                (o) => ({
                                  ...o,
                                  revisionDraft: {
                                    id: 'REV-C-002',
                                    parentId: 'SNAP-C-001',
                                    eventId: 'DIAG-OBS-FAULT-2',
                                    additionalKwp: 50,
                                    evidenceVersion: evidenceVersion(
                                      o.observationCorrections,
                                    ),
                                    status: 'DRAFT',
                                  },
                                }),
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
                  useWorkflow.getState().overlays[
                    workflowKey(c.project.id, c.snapshots[0]?.id ?? 'UNSAVED')
                  ];
                const response: Message = {
                  question,
                  ...answerQuestion(question, c, overlay),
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
