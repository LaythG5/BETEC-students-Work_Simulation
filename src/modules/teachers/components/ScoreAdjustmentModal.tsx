import { useEffect, useState } from 'react';
import { Scale } from 'lucide-react';
import { Alert, Button, Input, Modal, Textarea } from '@/src/components/ui';
import { EffectiveCompetencyBreakdownItem } from '@/src/modules/assessment';

export interface ScoreAdjustmentModalProps {
  readonly isOpen: boolean;
  readonly competency: EffectiveCompetencyBreakdownItem | null;
  readonly originalTotalScore: number;
  readonly effectiveTotalScore: number;
  readonly maxScore: number;
  readonly onClose: () => void;
  readonly onSubmit: (payload: {
    readonly competencyId: string;
    readonly revisedScore: number;
    readonly reason: string;
    readonly supportingExplanation: string;
  }) => void;
}

/**
 * Controlled modal enabling an authorized instructor to document a competency
 * score adjustment without ever overwriting the original automated score.
 */
export function ScoreAdjustmentModal({
  isOpen,
  competency,
  originalTotalScore,
  effectiveTotalScore,
  maxScore,
  onClose,
  onSubmit,
}: ScoreAdjustmentModalProps) {
  const [revisedScoreInput, setRevisedScoreInput] = useState('');
  const [reason, setReason] = useState('');
  const [supportingExplanation, setSupportingExplanation] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && competency) {
      setRevisedScoreInput(String(competency.effectiveScore));
      setReason('');
      setSupportingExplanation('');
      setErrorMessage(null);
    }
  }, [isOpen, competency]);

  function handleSave() {
    if (!competency) return;
    const numeric = Number(revisedScoreInput);
    if (
      revisedScoreInput.trim() === '' ||
      !Number.isFinite(numeric) ||
      numeric < 0 ||
      numeric > competency.maxPoints
    ) {
      setErrorMessage(
        `Revised score must be a number between 0 and ${competency.maxPoints}.`,
      );
      return;
    }

    if (reason.trim().length < 10) {
      setErrorMessage(
        'Provide a mandatory adjustment reason of at least 10 characters.',
      );
      return;
    }

    if (supportingExplanation.trim().length < 15) {
      setErrorMessage(
        'Provide a supporting explanation citing student evidence (at least 15 characters).',
      );
      return;
    }

    setErrorMessage(null);
    onSubmit({
      competencyId: competency.competencyId,
      revisedScore: Math.round(numeric),
      reason: reason.trim(),
      supportingExplanation: supportingExplanation.trim(),
    });
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        competency
          ? `Adjust Competency Score — ${competency.name}`
          : 'Adjust Competency Score'
      }
      description="Original automated scores remain permanently preserved in the audit ledger."
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleSave}>
            <Scale className="h-4 w-4" aria-hidden="true" />
            <span>Record Documented Adjustment</span>
          </Button>
        </>
      }
    >
      {competency && (
        <div className="space-y-4">
          {errorMessage && (
            <Alert tone="error" title="Validation Error">
              {errorMessage}
            </Alert>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs">
            <div>
              <p className="text-slate-500">Original Automated (Locked)</p>
              <p className="mt-1 font-mono text-sm font-bold text-slate-900 tabular-nums">
                {competency.originalScore} / {competency.maxPoints}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Current Effective Score</p>
              <p className="mt-1 font-mono text-sm font-bold text-blue-700 tabular-nums">
                {competency.effectiveScore} / {competency.maxPoints}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Assessment Total (Orig / Curr)</p>
              <p className="mt-1 font-mono text-sm font-semibold text-slate-800 tabular-nums">
                {originalTotalScore} / {effectiveTotalScore} of {maxScore}
              </p>
            </div>
          </div>

          <div className="text-xs text-slate-600 bg-white border border-slate-200 rounded-lg p-3">
            <span className="font-semibold text-slate-800">
              Evidence Baseline:
            </span>{' '}
            {competency.evidenceSummary}
          </div>

          <Input
            label={`Revised Competency Score (0–${competency.maxPoints})`}
            type="number"
            min={0}
            max={competency.maxPoints}
            value={revisedScoreInput}
            onChange={(e) => setRevisedScoreInput(e.target.value)}
            required
          />

          <Input
            label="Mandatory Adjustment Reason"
            placeholder="e.g., Partial credit awarded for thorough troubleshooting steps in IT-002"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            hint="Minimum 10 characters. Visible in the audit log and to the student upon release."
            required
          />

          <Textarea
            label="Supporting Explanation & Evidence Citation"
            placeholder="Cite the specific ticket resolution notes, spreadsheet formulas, email communications, or decision logs that justify this adjustment..."
            rows={3}
            value={supportingExplanation}
            onChange={(e) => setSupportingExplanation(e.target.value)}
            hint="Minimum 15 characters. Explains how observed student evidence differs from the automated rubric."
            required
          />
        </div>
      )}
    </Modal>
  );
}
