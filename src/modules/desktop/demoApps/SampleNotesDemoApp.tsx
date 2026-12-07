import { useState } from 'react';
import { BellRing } from 'lucide-react';
import { Button, Input, Textarea } from '@/src/components/ui';
import { SimulationAppComponentProps } from '../types';

/**
 * Generic demonstration application proving dynamic app registration,
 * local React state preservation across minimize/restore cycles, and multi-instance support.
 */
export function SampleNotesDemoApp({
  instanceNumber,
  notify,
}: SimulationAppComponentProps) {
  const [noteTitle, setNoteTitle] = useState(
    `Working Notes #${instanceNumber}`,
  );
  const [noteBody, setNoteBody] = useState('');

  return (
    <div className="p-5 space-y-4">
      <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Workplace Scratchpad
          </h3>
          <p className="text-xs text-slate-500">
            Draft observations here. Minimizing this window preserves your text.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            notify({
              title: 'Notes Saved to Draft',
              message: `${noteTitle || 'Untitled note'} (${noteBody.length} characters)`,
              tone: 'info',
            })
          }
        >
          <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Send Ping</span>
        </Button>
      </div>

      <Input
        label="Note Title"
        value={noteTitle}
        onChange={(event) => setNoteTitle(event.target.value)}
      />

      <Textarea
        label="Draft Content"
        rows={6}
        placeholder="Type workplace notes, action rationale, or follow-up items..."
        value={noteBody}
        onChange={(event) => setNoteBody(event.target.value)}
      />
    </div>
  );
}
