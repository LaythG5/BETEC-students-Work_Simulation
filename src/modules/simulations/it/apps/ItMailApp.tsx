import { useEffect, useMemo, useState } from 'react';
import { Mail as MailIcon, Reply, Send } from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  Input,
  Tabs,
  Textarea,
  useToastStore,
} from '@/src/components/ui';
import { SimulationAppComponentProps } from '@/src/modules/desktop/types';
import { useAuthStore } from '@/src/store/useAuthStore';
import { SimulationStatus } from '@/src/types';
import { ClockService, useSimulationStore } from '../../core';
import { evaluateItMailMessage, getVisibleItMessages } from '../itRules';
import { NEXA_IT_EMPLOYEES } from '../itSeedData';
import { useItWorkspaceStore } from '../itWorkspaceStore';

type MailFolder = 'inbox' | 'sent' | 'drafts' | 'compose';

/**
 * Internal IT Mail application supporting simulated inbox messages,
 * replies, composition to Nexa employees & Ahmad, and shift timestamps.
 */
export function ItMailApp({ notify }: SimulationAppComponentProps) {
  const user = useAuthStore((state) => state.user);
  const activeState = useSimulationStore((state) => state.activeState);
  const recordWorkspaceAction = useSimulationStore(
    (state) => state.recordWorkspaceAction,
  );
  const pushToast = useToastStore((state) => state.pushToast);

  const workspace = useItWorkspaceStore((state) => state.workspace);
  const initForSession = useItWorkspaceStore((state) => state.initForSession);
  const markMailRead = useItWorkspaceStore((state) => state.markMailRead);
  const sendMail = useItWorkspaceStore((state) => state.sendMail);
  const saveMailDraft = useItWorkspaceStore((state) => state.saveMailDraft);
  const acknowledgeOnboarding = useItWorkspaceStore(
    (state) => state.acknowledgeOnboarding,
  );
  const setSoftwareRequestOutcome = useItWorkspaceStore(
    (state) => state.setSoftwareRequestOutcome,
  );

  const [folder, setFolder] = useState<MailFolder>('inbox');
  const [selectedMailId, setSelectedMailId] = useState<string>('mail-it-0900');

  const [composeRecipientEmail, setComposeRecipientEmail] = useState(
    'ahmad@nexatech.demo',
  );
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');
  const [composeWarning, setComposeWarning] = useState<string | null>(null);

  useEffect(() => {
    if (activeState && (!workspace || workspace.sessionId !== activeState.sessionId)) {
      initForSession(activeState.sessionId);
    }
  }, [activeState, workspace, initForSession]);

  const elapsedMinutes = useMemo(() => {
    if (!activeState) return 0;
    return ClockService.getElapsedMinutes(
      activeState.simulatedStartTime,
      activeState.simulatedCurrentTime,
    );
  }, [activeState]);

  const clockLabel = activeState
    ? ClockService.formatClockDisplay(activeState.simulatedCurrentTime)
    : '09:00';

  const visibleMessages = useMemo(() => {
    if (!workspace) return [];
    return getVisibleItMessages(workspace.messages, elapsedMinutes);
  }, [workspace, elapsedMinutes]);

  const folderMessages = useMemo(() => {
    if (folder === 'compose') return [];
    return visibleMessages.filter((m) => m.folder === folder);
  }, [visibleMessages, folder]);

  const selectedMessage = useMemo(() => {
    return (
      folderMessages.find((m) => m.id === selectedMailId) ?? folderMessages[0]
    );
  }, [folderMessages, selectedMailId]);

  useEffect(() => {
    if (selectedMessage && !selectedMessage.read) {
      markMailRead(selectedMessage.id);
    }
  }, [selectedMessage, markMailRead]);

  if (!activeState || !workspace) {
    return (
      <div className="p-6">
        <EmptyState
          title="IT Mail unavailable"
          description="Start an IT WORKSIM shift to access internal messages."
        />
      </div>
    );
  }

  const isReadOnly = activeState.status !== SimulationStatus.InProgress;

  const unreadInboxCount = visibleMessages.filter(
    (m) => m.folder === 'inbox' && !m.read,
  ).length;

  function handleReplyToSelected() {
    if (!selectedMessage) return;
    setComposeRecipientEmail(selectedMessage.senderEmail);
    setComposeSubject(
      selectedMessage.subject.startsWith('Re:')
        ? selectedMessage.subject
        : `Re: ${selectedMessage.subject}`,
    );
    setComposeBody('');
    setComposeWarning(null);
    setFolder('compose');
  }

  function handleSendMail() {
    const recipient = NEXA_IT_EMPLOYEES.find(
      (e) => e.email === composeRecipientEmail,
    );
    const evaluation = evaluateItMailMessage(
      composeRecipientEmail,
      composeSubject,
      composeBody,
    );

    if (composeBody.trim().length < 15 || !composeSubject.trim()) {
      setComposeWarning(
        'Enter a clear subject and professional message (at least 15 characters).',
      );
      return;
    }

    if (evaluation.promisedUnconfirmedResolution) {
      setComposeWarning(
        'Caution: Your draft appears to promise an unconfirmed resolution timeline to Ahmad. Revise to report confirmed facts and escalation owner only, or submit again if intended.',
      );
      if (composeWarning === null) {
        return;
      }
    }

    setComposeWarning(null);
    sendMail({
      recipientName: recipient?.name ?? composeRecipientEmail,
      recipientEmail: composeRecipientEmail,
      subject: composeSubject.trim(),
      body: composeBody.trim(),
      simulatedTimestamp: clockLabel,
    });

    // Determine meaningful engine task/evidence triggers from real mail
    const recipientLower = composeRecipientEmail.toLowerCase();
    let completeTasks: string[] | undefined;
    let activateTasks: string[] | undefined;
    const criteriaPoints: Record<string, number> = { 'crit-it-comms': 4 };

    if (recipientLower.includes('ahmad') && !workspace?.onboardingAcknowledged) {
      acknowledgeOnboarding(clockLabel);
      completeTasks = ['tsk-it-onboarding'];
      activateTasks = ['tsk-it-001'];
      criteriaPoints['crit-it-time'] = 10;
    }

    if (recipientLower.includes('ahmad') && elapsedMinutes >= 95) {
      criteriaPoints['crit-it-judg'] = evaluation.promisedUnconfirmedResolution
        ? 1
        : 4;
    }

    if (recipientLower.includes('tariq')) {
      if (
        evaluation.citedPolicyOrVerification ||
        evaluation.mentionedApprovedAlternatives
      ) {
        setSoftwareRequestOutcome('refused');
        completeTasks = ['tsk-it-003'];
        activateTasks = ['tsk-it-shift-report'];
        criteriaPoints['crit-it-judg'] = 4;
      }
    }

    recordWorkspaceAction(user, {
      appId: 'app-it-mail',
      actionKey: `mail:${composeRecipientEmail}`,
      artifactType: 'message',
      summary: `Sent IT Mail to ${recipient?.name ?? composeRecipientEmail}: "${composeSubject.trim()}"`,
      completeTaskIds: completeTasks,
      activateTaskIds: activateTasks,
      criteriaPoints,
    });

    setComposeSubject('');
    setComposeBody('');
    setFolder('sent');
    notify({
      title: 'Message Sent',
      message: `Delivered to ${recipient?.name ?? composeRecipientEmail} at ${clockLabel}.`,
      tone: 'success',
    });
    pushToast({
      title: 'Email Sent',
      description: `Delivered to ${recipient?.name ?? composeRecipientEmail}.`,
      tone: 'success',
    });
  }

  return (
    <div className="p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <MailIcon className="h-4 w-4 text-blue-700" aria-hidden="true" />
            <span>Nexa Internal Mail</span>
          </h3>
          <p className="text-xs text-slate-500">
            support.tier1@nexatech.demo · Simulated Timestamp {clockLabel}
          </p>
        </div>

        <Tabs
          ariaLabel="Mail folders"
          activeId={folder}
          onChange={setFolder}
          items={[
            { id: 'inbox', label: 'Inbox', count: unreadInboxCount },
            { id: 'sent', label: 'Sent' },
            { id: 'drafts', label: 'Drafts' },
            { id: 'compose', label: 'Compose' },
          ]}
        />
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
            ? 'Resume the simulation to compose or send internal messages.'
            : activeState.status === SimulationStatus.Completed
              ? 'All shift tasks are complete. Open Tasks or Workplace Brief to submit your final shift.'
              : 'Mail threads are preserved in read-only mode for instructor review.'}
        </Alert>
      )}

      {folder === 'compose' ? (
        <div className="border border-slate-200 rounded-xl bg-white p-4 space-y-4">
          {composeWarning && (
            <Alert tone="warning" title="Communication Check">
              {composeWarning}
            </Alert>
          )}

          <div>
            <label
              htmlFor="it-mail-recipient"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Recipient
            </label>
            <select
              id="it-mail-recipient"
              value={composeRecipientEmail}
              disabled={isReadOnly}
              onChange={(e) => setComposeRecipientEmail(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white disabled:bg-slate-100 disabled:text-slate-500"
            >
              {NEXA_IT_EMPLOYEES.map((emp) => (
                <option key={emp.id} value={emp.email}>
                  {emp.name} ({emp.role} — {emp.department}) &lt;{emp.email}&gt;
                </option>
              ))}
            </select>
          </div>

          <Input
            label="Subject"
            disabled={isReadOnly}
            placeholder="e.g., IT-001 Diagnostic Update or IT-002 Network Status"
            value={composeSubject}
            onChange={(e) => setComposeSubject(e.target.value)}
          />

          <Textarea
            label="Message"
            rows={6}
            disabled={isReadOnly}
            placeholder="Write a clear, factual workplace message..."
            value={composeBody}
            onChange={(e) => setComposeBody(e.target.value)}
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={isReadOnly}
              onClick={() => {
                const recipient = NEXA_IT_EMPLOYEES.find(
                  (e) => e.email === composeRecipientEmail,
                );
                saveMailDraft({
                  recipientName: recipient?.name ?? composeRecipientEmail,
                  recipientEmail: composeRecipientEmail,
                  subject: composeSubject || '(No subject)',
                  body: composeBody,
                  simulatedTimestamp: clockLabel,
                });
                setFolder('drafts');
                pushToast({
                  title: 'Draft Saved',
                  description: 'Stored in Drafts folder.',
                  tone: 'info',
                });
              }}
            >
              Save Draft
            </Button>

            <Button
              variant="primary"
              size="sm"
              disabled={isReadOnly}
              onClick={handleSendMail}
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Send Message</span>
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-5 border border-slate-200 rounded-xl divide-y divide-slate-200 bg-white">
            {folderMessages.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  title={`No messages in ${folder}`}
                  description="Messages appear here as your shift progresses or when you send replies."
                />
              </div>
            ) : (
              folderMessages.map((msg) => {
                const isSelected = selectedMessage?.id === msg.id;
                return (
                  <button
                    key={msg.id}
                    type="button"
                    onClick={() => setSelectedMailId(msg.id)}
                    className={`w-full text-left p-3 transition-colors cursor-pointer ${
                      isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 truncate">
                        {folder === 'sent' ? `To: ${msg.recipientName}` : msg.senderName}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {!msg.read && <Badge tone="info">New</Badge>}
                        <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                          {msg.simulatedTimestamp}
                        </span>
                      </div>
                    </div>
                    <p className="mt-1 text-xs font-medium text-slate-800 line-clamp-1">
                      {msg.subject}
                    </p>
                  </button>
                );
              })
            )}
          </div>

          <div className="lg:col-span-7">
            {selectedMessage ? (
              <div className="border border-slate-200 rounded-xl bg-white p-4 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 pb-3">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">
                      {selectedMessage.subject}
                    </h4>
                    <p className="mt-1 text-xs text-slate-600">
                      From: <span className="font-semibold">{selectedMessage.senderName}</span>{' '}
                      ({selectedMessage.senderEmail}) ·{' '}
                      <span className="font-mono tabular-nums">
                        {selectedMessage.simulatedTimestamp}
                      </span>
                    </p>
                  </div>
                  {selectedMessage.folder === 'inbox' && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isReadOnly}
                      onClick={handleReplyToSelected}
                    >
                      <Reply className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Reply</span>
                    </Button>
                  )}
                </div>

                <div className="text-xs leading-relaxed text-slate-800 whitespace-pre-line">
                  {selectedMessage.body}
                </div>
              </div>
            ) : (
              <EmptyState
                title="Select a message"
                description="Choose an email thread on the left to read its contents."
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
