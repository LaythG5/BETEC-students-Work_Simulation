import { useEffect, useMemo, useState } from 'react';
import { Mail as MailIcon, Paperclip, Reply, Send } from 'lucide-react';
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
import {
  checkConfidentialDisclosure,
  getVisibleBusinessMessages,
} from '../businessRules';
import { NEXA_BUSINESS_CONTACTS } from '../businessSeedData';
import { useBusinessWorkspaceStore } from '../businessWorkspaceStore';

type MailFolder = 'inbox' | 'sent' | 'drafts' | 'compose';

/**
 * Business Mail application supporting inbox, sent, drafts, attachments,
 * simulation timestamps, and confidentiality checks for client correspondence.
 */
export function BusinessMailApp({ notify }: SimulationAppComponentProps) {
  const user = useAuthStore((state) => state.user);
  const activeState = useSimulationStore((state) => state.activeState);
  const recordWorkspaceAction = useSimulationStore(
    (state) => state.recordWorkspaceAction,
  );
  const pushToast = useToastStore((state) => state.pushToast);

  const workspace = useBusinessWorkspaceStore((state) => state.workspace);
  const initForSession = useBusinessWorkspaceStore(
    (state) => state.initForSession,
  );
  const markMailRead = useBusinessWorkspaceStore((state) => state.markMailRead);
  const sendMail = useBusinessWorkspaceStore((state) => state.sendMail);
  const saveMailDraft = useBusinessWorkspaceStore(
    (state) => state.saveMailDraft,
  );

  const [folder, setFolder] = useState<MailFolder>('inbox');
  const [selectedId, setSelectedId] = useState('mail-bus-0900');

  const [recipientEmail, setRecipientEmail] = useState(
    'sarah.mitchell@nexabiz.demo',
  );
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [mailWarning, setMailWarning] = useState<string | null>(null);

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
    return getVisibleBusinessMessages(workspace.messages, elapsedMinutes);
  }, [workspace, elapsedMinutes]);

  const folderMessages = useMemo(() => {
    if (folder === 'compose') return [];
    return visibleMessages.filter((m) => m.folder === folder);
  }, [visibleMessages, folder]);

  const selectedMessage = useMemo(
    () => folderMessages.find((m) => m.id === selectedId) ?? folderMessages[0],
    [folderMessages, selectedId],
  );

  useEffect(() => {
    if (selectedMessage && !selectedMessage.read) {
      markMailRead(selectedMessage.id);
    }
  }, [selectedMessage, markMailRead]);

  if (!activeState || !workspace) {
    return (
      <div className="p-6">
        <EmptyState
          title="Business Mail unavailable"
          description="Launch a Business WORKSIM shift to view workplace correspondence."
        />
      </div>
    );
  }

  const isReadOnly = activeState.status !== SimulationStatus.InProgress;

  const unreadCount = visibleMessages.filter(
    (m) => m.folder === 'inbox' && !m.read,
  ).length;

  function handleReply() {
    if (!selectedMessage) return;
    setRecipientEmail(selectedMessage.senderEmail);
    setSubject(
      selectedMessage.subject.startsWith('Re:')
        ? selectedMessage.subject
        : `Re: ${selectedMessage.subject}`,
    );
    setBody('');
    setMailWarning(null);
    setFolder('compose');
  }

  function handleSend() {
    if (!subject.trim() || body.trim().length < 15) {
      setMailWarning('Enter a subject and professional message body (min 15 characters).');
      return;
    }

    const leakCheck = checkConfidentialDisclosure(recipientEmail, body);
    if (leakCheck.hasConfidentialLeak && mailWarning === null) {
      setMailWarning(
        `Confidentiality Alert: Your message to an external client appears to reference internal data (${leakCheck.matchedIndicators.join(', ')}). Remove internal cost/margin details before sending.`,
      );
      return;
    }

    const recipient = NEXA_BUSINESS_CONTACTS.find(
      (c) => c.email === recipientEmail,
    );

    setMailWarning(null);
    sendMail({
      recipientName: recipient?.name ?? recipientEmail,
      recipientEmail,
      subject: subject.trim(),
      body: body.trim(),
      simulatedTimestamp: clockLabel,
    });

    const isSarah = recipientEmail.toLowerCase().includes('sarah');
    const isDaniel = recipientEmail.toLowerCase().includes('daniel');

    let completeTaskIds: string[] | undefined;
    let activateTaskIds: string[] | undefined;
    const criteriaPoints: Record<string, number> = { 'crit-bus-comm': 5 };

    if (isSarah && elapsedMinutes < 15) {
      completeTaskIds = ['tsk-bus-onboarding'];
      activateTaskIds = ['tsk-bus-001'];
      criteriaPoints['crit-bus-time'] = 5;
    } else if (
      isSarah &&
      (subject.toLowerCase().includes('analysis') ||
        body.toLowerCase().includes('100,000') ||
        body.toLowerCase().includes('logistics'))
    ) {
      completeTaskIds = ['tsk-bus-001'];
      activateTaskIds = ['tsk-bus-002'];
      criteriaPoints['crit-bus-fin'] = 8;
    } else if (isDaniel) {
      if (workspace?.invoiceInvestigation?.verifiedBeforePromising && !leakCheck.hasConfidentialLeak) {
        completeTaskIds = ['tsk-bus-002'];
        activateTaskIds = ['tsk-bus-003'];
        criteriaPoints['crit-bus-comm'] = 7;
      }
    }

    recordWorkspaceAction(user, {
      appId: 'app-bus-mail',
      actionKey: `mail:${recipientEmail}`,
      artifactType: 'message',
      summary: `Business Mail sent to ${recipient?.name ?? recipientEmail}: "${subject.trim()}"`,
      completeTaskIds,
      activateTaskIds,
      criteriaPoints,
    });

    setSubject('');
    setBody('');
    setFolder('sent');
    notify({
      title: 'Email Sent',
      message: `Sent to ${recipient?.name ?? recipientEmail} at ${clockLabel}.`,
      tone: 'success',
    });
    pushToast({
      title: 'Message Delivered',
      description: `Sent to ${recipient?.name ?? recipientEmail}.`,
      tone: 'success',
    });
  }

  return (
    <div className="p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <MailIcon className="h-4 w-4 text-blue-700" aria-hidden="true" />
            <span>Nexa Business Mail</span>
          </h3>
          <p className="text-xs text-slate-500">
            ops.associate@nexabiz.demo · Shift Clock {clockLabel}
          </p>
        </div>

        <Tabs
          ariaLabel="Business Mail folders"
          activeId={folder}
          onChange={setFolder}
          items={[
            { id: 'inbox', label: 'Inbox', count: unreadCount },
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
            ? 'Resume the simulation to compose or send business correspondence.'
            : activeState.status === SimulationStatus.Completed
              ? 'All shift tasks are complete. Open Tasks or Workplace Brief to submit your final shift.'
              : 'Mail threads are preserved in read-only mode for assessment review.'}
        </Alert>
      )}

      {folder === 'compose' ? (
        <div className="border border-slate-200 rounded-xl bg-white p-4 space-y-4">
          {mailWarning && (
            <Alert tone="warning" title="Communication & Confidentiality Check">
              {mailWarning}
            </Alert>
          )}

          <div>
            <label
              htmlFor="bus-mail-recipient"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Recipient
            </label>
            <select
              id="bus-mail-recipient"
              value={recipientEmail}
              disabled={isReadOnly}
              onChange={(e) => setRecipientEmail(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white disabled:bg-slate-100 disabled:text-slate-500"
            >
              {NEXA_BUSINESS_CONTACTS.map((c) => (
                <option key={c.id} value={c.email}>
                  {c.name} ({c.role}) &lt;{c.email}&gt;
                </option>
              ))}
            </select>
          </div>

          <Input
            label="Subject"
            disabled={isReadOnly}
            placeholder="e.g., Preliminary October Financial Analysis or Re: Invoice INV-2026-889"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
          />

          <Textarea
            label="Message"
            rows={6}
            disabled={isReadOnly}
            placeholder="Write a concise, evidence-grounded business email..."
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={isReadOnly}
              onClick={() => {
                const contact = NEXA_BUSINESS_CONTACTS.find(
                  (c) => c.email === recipientEmail,
                );
                saveMailDraft({
                  recipientName: contact?.name ?? recipientEmail,
                  recipientEmail,
                  subject: subject || '(Draft)',
                  body,
                  simulatedTimestamp: clockLabel,
                });
                setFolder('drafts');
              }}
            >
              Save Draft
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={isReadOnly}
              onClick={handleSend}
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
                  description="Advance the shift clock in Tasks or send correspondence to see threads here."
                />
              </div>
            ) : (
              folderMessages.map((msg) => {
                const active = selectedMessage?.id === msg.id;
                return (
                  <button
                    key={msg.id}
                    type="button"
                    onClick={() => setSelectedId(msg.id)}
                    className={`w-full text-left p-3 transition-colors cursor-pointer ${
                      active ? 'bg-blue-50/70' : 'hover:bg-slate-50'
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
                      onClick={handleReply}
                    >
                      <Reply className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Reply</span>
                    </Button>
                  )}
                </div>

                <div className="text-xs leading-relaxed text-slate-800 whitespace-pre-line">
                  {selectedMessage.body}
                </div>

                {selectedMessage.attachments &&
                  selectedMessage.attachments.length > 0 && (
                    <div className="pt-3 border-t border-slate-200 space-y-1.5">
                      <p className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                        <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Attached Files (open in Files app)</span>
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {selectedMessage.attachments.map((att) => (
                          <span
                            key={att.fileId}
                            className="text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded px-2.5 py-1"
                          >
                            {att.fileName}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
              </div>
            ) : (
              <EmptyState
                title="Select a message"
                description="Choose an email thread on the left."
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
