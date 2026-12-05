import {
  preferredScenario,
  subscribeInputs,
  inputVersion,
} from '@/services/p04/inputs';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import {
  ArrowUpRight,
  MessageSquareText,
  Minus,
  MoreHorizontal,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useSession } from '@/stores/session';
import { businessRoles, getP04Context } from '@/services/p04/canonical';
import { Button, ButtonLink } from '@/components/ui/Button';
import { answerQuestion, type Answer } from './copilotIntents';
import { useWorkflow, workflowKey } from './workflow';
import { subscribe } from '@/stores/events';
import { Action } from './ui';
import { resolveCopilotContext, applyCopilotRevision } from './copilotContext';
import { scenarioName, citationLabel } from './presentation';
import { demandGrowthEventId } from '@/domain/monitoring/diagnosis';
import './copilot.css';
interface Message extends Answer {
  question: string;
  answer: string;
  source: string;
  to?: string;
  action?: 'NAVIGATE' | 'PREVIEW_REVISION';
}
function actionLabel(to: string) {
  if (to.includes('/monitor/review/')) return 'Open diagnosis';
  if (to.includes('/finance?tab=application')) return 'Show missing documents';
  if (to.includes('/finance')) return 'Review financing';
  if (to.includes('/adoption')) return 'Open Adoption';
  if (to.includes('/monitor')) return 'Energy Monitor';
  if (to.includes('/studio')) return 'Energy Studio';
  if (to.includes('/policy')) return 'Policy Centre';
  if (to.includes('/assessment')) return 'Open assessment';
  return 'Open recommended view';
}
export default function Copilot() {
  const { pathname, search } = useLocation(),
    role = useSession((s) => s.role),
    id = pathname.match(/^\/app\/projects\/([^/]+)/)?.[1];
  useSyncExternalStore(subscribeInputs, inputVersion, inputVersion);
  const selectedSnapshot =
    new URLSearchParams(search).get('snapshot') ??
    (id ? preferredScenario(id)?.snapshotId : undefined);
  const savedOverlays = useWorkflow((s) => s.overlays);
  const [open, setOpen] = useState(false),
    [question, setQuestion] = useState(''),
    [messages, setMessages] = useState<Message[]>([]),
    [menuOpen, setMenuOpen] = useState(false);
  const threads = useRef<Record<string, Message[]>>({}),
    lastRole = useRef(role),
    inputRef = useRef<HTMLInputElement>(null),
    launcher = useRef<HTMLButtonElement>(null),
    chatPanel = useRef<HTMLElement>(null),
    conversation = useRef<HTMLDivElement>(null),
    menu = useRef<HTMLDivElement>(null);
  const key = `${id ?? 'none'}:${role}`;
  useEffect(
    () =>
      subscribe((e) => {
        if (e.type === 'DEMO_RESET') {
          threads.current = {};
          setMessages([]);
          setQuestion('');
          setOpen(false);
          setMenuOpen(false);
        }
      }),
    [],
  );
  useEffect(() => {
    if (lastRole.current !== role) {
      threads.current = {};
      lastRole.current = role;
    }
    setOpen(false);
    setMenuOpen(false);
    setQuestion('');
    setMessages(threads.current[key] ?? []);
  }, [key, role]);
  useEffect(() => {
    if (!open) return;
    if (inputRef.current) inputRef.current.focus();
    else chatPanel.current?.focus();
    const escape = (event: KeyboardEvent) => {
      if (
        event.key !== 'Escape' ||
        Array.from(document.querySelectorAll('[aria-modal="true"]')).some(
          (element) => element.getClientRects().length > 0,
        )
      )
        return;
      if (menu.current?.querySelector('#copilot-options')) {
        setMenuOpen(false);
        return;
      }
      setOpen(false);
    };
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('keydown', escape);
      launcher.current?.focus();
    };
  }, [open]);
  useEffect(() => {
    if (open && conversation.current)
      conversation.current.scrollTop = conversation.current.scrollHeight;
  }, [open, messages]);
  useEffect(() => {
    if (!menuOpen) return;
    const close = (event: PointerEvent) => {
      if (!menu.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [menuOpen]);
  if (!businessRoles.includes(role) || !pathname.startsWith('/app'))
    return null;
  const c = (() => {
    try {
      return id ? getP04Context(id, role, selectedSnapshot ?? undefined) : null;
    } catch {
      return null;
    }
  })();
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
  const installedPage =
    pathname.endsWith('/monitor') &&
    new URLSearchParams(search).get('tab') === 'assets';
  const revisionPage = activeContext?.eventId === demandGrowthEventId;
  const contextLabel = installedPage
    ? 'Installed system'
    : pathname.includes('/monitor/review/')
      ? revisionPage
        ? 'Revision review'
        : 'Diagnosis review'
      : pathname.includes('/monitor')
        ? 'Energy Monitor'
        : pathname.includes('/finance')
          ? 'Finance Hub'
          : pathname.includes('/adoption')
            ? 'Adoption Workspace'
            : pathname.includes('/reports')
              ? 'Report Centre'
              : pathname.includes('/studio')
                ? 'Energy Studio'
                : 'Project workspace';
  const prompts = pathname.includes('/monitor')
    ? [
        'Why did generation fall?',
        'What evidence is missing?',
        'Compare expansion options',
      ]
    : pathname.includes('/adoption') && c && savedOverlays[workflowKey(c.project.id, c.snapshots[0]?.id ?? 'UNSAVED')]?.demoFastTrack ? ['What is the adoption lifecycle status?', 'What evidence is missing?', 'Review financing options'] : [
        'What evidence is missing?',
        'Review financing options',
        'What property consent is needed?',
      ];
  const close = () => {
    setOpen(false);
    setMenuOpen(false);
  };
  return createPortal(
    <div className="p04-copilot no-print">
      {!open && (
        <button
          ref={launcher}
          type="button"
          className="copilot-launcher"
          aria-label="Open contextual Copilot"
          aria-haspopup="dialog"
          aria-expanded={false}
          aria-controls="p04-copilot-chat"
          onClick={() => setOpen(true)}
        >
          <span>
            <Sparkles size={18} />
          </span>
          <strong>Copilot</strong>
        </button>
      )}
      {open && (
        <section
          id="p04-copilot-chat"
          role="dialog"
          aria-modal={false}
          aria-labelledby="p04-copilot-title"
          className="copilot-window"
        >
          <header className="copilot-header">
            <span className="copilot-avatar">
              <Sparkles size={19} />
            </span>
            <div className="copilot-heading">
              <h2 id="p04-copilot-title">EnerPath Copilot</h2>
              <p>
                <span />
                {contextLabel}
              </p>
            </div>
            <div className="copilot-header-actions">
              <div ref={menu} className="copilot-menu">
                <button
                  type="button"
                  aria-label="Conversation options"
                  title="Conversation options"
                  aria-expanded={menuOpen}
                  aria-controls="copilot-options"
                  onClick={() => setMenuOpen(!menuOpen)}
                >
                  <MoreHorizontal size={17} />
                </button>
                {menuOpen && (
                  <div id="copilot-options" className="copilot-menu-popover">
                    <button
                      type="button"
                      onClick={() => {
                        threads.current[key] = [];
                        setMessages([]);
                        setMenuOpen(false);
                        inputRef.current?.focus();
                      }}
                    >
                      <Trash2 size={14} />
                      Clear conversation
                    </button>
                  </div>
                )}
              </div>
              <button
                type="button"
                aria-label="Minimise Copilot"
                title="Minimise"
                onClick={close}
              >
                <Minus size={17} />
              </button>
              <button
                type="button"
                aria-label="Close Copilot"
                title="Close"
                onClick={close}
              >
                <X size={17} />
              </button>
            </div>
          </header>
          {c && (
            <div className="copilot-context">
              <MessageSquareText size={13} />
              <span title={scenarioName(activeContext?.scenarioId)}>
                {scenarioName(activeContext?.scenarioId)}
              </span>
            </div>
          )}
          <div
            ref={conversation}
            className="copilot-conversation"
            aria-label="Conversation"
            tabIndex={0}
          >
            {(!c || !messages.length) && (
              <div className="copilot-welcome">
                <span className="copilot-welcome-icon">
                  <Sparkles size={24} />
                </span>
                <h3>
                  {!c
                    ? 'Your project assistant'
                    : installedPage
                      ? 'How can I help with your solar system?'
                      : `How can I help with ${contextLabel === 'Project workspace' ? 'this project' : contextLabel}?`}
                </h3>
                <p>
                  {c
                    ? 'Review evidence, understand your options and find the next step.'
                    : 'Open a project to explore its documents, financing and energy performance.'}
                </p>
                {c && (
                  <div
                    className="copilot-prompts"
                    aria-label="Suggested questions"
                  >
                    {prompts.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => {
                          setQuestion(q);
                          inputRef.current?.focus();
                        }}
                      >
                        {q}
                        <ArrowUpRight size={12} />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            <div
              role="log"
              aria-live="polite"
              aria-relevant="additions"
              aria-label="Chat messages"
              className="copilot-messages"
            >
              {c &&
                messages.map((m, i) => (
                  <div className="copilot-exchange" key={i}>
                    <div className="copilot-message copilot-user">
                      <span className="sr-only">You: </span>
                      {m.question}
                    </div>
                    <div className="copilot-assistant-row">
                      <span
                        className="copilot-message-avatar"
                        aria-hidden="true"
                      >
                        <Sparkles size={13} />
                      </span>
                      <div className="copilot-message copilot-assistant">
                        <span className="sr-only">EnerPath Copilot: </span>
                        <p>{m.answer}</p>
                        <details className="copilot-evidence">
                          <summary>Evidence</summary>
                          <p>{citationLabel(m.source)}</p>
                        </details>
                        {m.to && (
                          <details className="copilot-evidence">
                            <summary>Action details</summary>
                            <p>
                              {m.action === 'PREVIEW_REVISION'
                                ? 'Prepare a revision for human review. Installed equipment remains unchanged.'
                                : 'Open the relevant project view. No approval or equipment change is recorded.'}
                            </p>
                          </details>
                        )}
                        {m.action === 'PREVIEW_REVISION' &&
                          c &&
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
                          <ButtonLink
                            className="copilot-followup"
                            size="sm"
                            to={m.to}
                            onClick={close}
                            icon={<ArrowUpRight size={13} />}
                          >
                            {m.actionContext?.eventId === demandGrowthEventId
                              ? 'Review expansion options'
                              : actionLabel(m.to)}
                          </ButtonLink>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          </div>
          {c && (
            <footer className="copilot-composer">
              {messages.length > 0 && (
                <div
                  className="copilot-prompts copilot-prompts-inline"
                  aria-label="Follow-up questions"
                >
                  {prompts.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => {
                        setQuestion(q);
                        inputRef.current?.focus();
                      }}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              )}
              <form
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
                  inputRef.current?.focus();
                }}
              >
                <label className="sr-only" htmlFor="p04-question">
                  Ask about this project
                </label>
                <input
                  id="p04-question"
                  ref={inputRef}
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  maxLength={240}
                  placeholder="Ask about this project..."
                  autoComplete="off"
                />
                <Button
                  type="submit"
                  size="sm"
                  variant="primary"
                  disabled={!question.trim()}
                  className="copilot-send"
                  aria-label="Send message"
                  title="Send message"
                >
                  <Send size={16} />
                </Button>
              </form>
              <span className="copilot-composer-note">
                Project guidance · decisions stay with you
              </span>
            </footer>
          )}
        </section>
      )}
    </div>,
    document.body,
  );
}
