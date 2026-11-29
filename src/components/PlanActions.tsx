import { buildIcs, planText, todayStr } from '../util';
import { copyText, downloadFile, whatsappUrl } from '../browser';
import type { Band, PlanItem } from '../engine';
import type { DiaryEntry } from '../types';

interface PlanActionsProps {
  band: Band;
  plan: PlanItem[];
  counts: { moved: number; swapped: number; trimmed: number; kept: number; locked: number };
  aiOn: boolean;
  busy: boolean;
  onNote: (message: string) => void;
  onSaveDiary: (entry: DiaryEntry) => void;
  onReword: () => void;
  onStartOver: () => void;
}

function GhostButton({
  onClick,
  disabled,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  children: string;
}) {
  return (
    <button type="button" className="ap-ghost" disabled={disabled} onClick={onClick}>
      {children}
    </button>
  );
}

/** Copy, share, calendar, diary, print and reset buttons under a built plan. */
export function PlanActions({
  band,
  plan,
  counts,
  aiOn,
  busy,
  onNote,
  onSaveDiary,
  onReword,
  onStartOver,
}: PlanActionsProps) {
  const text = () => planText(band, plan);

  const copy = async () =>
    onNote(
      (await copyText(text()))
        ? 'Plan copied. Paste it into WhatsApp.'
        : 'Could not copy. Use Print instead.',
    );

  const share = async () => {
    if (navigator.share) {
      await navigator.share({ title: 'Hawa Sahi plan', text: text() }).catch(() => undefined);
      return;
    }
    onNote((await copyText(text())) ? 'Plan copied. Paste it into WhatsApp.' : 'Could not share.');
  };

  const addToCalendar = () => {
    downloadFile('hawa-sahi-plan.ics', buildIcs(band, plan), 'text/calendar');
    onNote("Calendar file downloaded. Open it to add today's plan with 10-minute reminders.");
  };

  const saveToDiary = () => {
    onSaveDiary({
      d: todayStr(),
      band: band.i,
      changed: counts.moved + counts.swapped + counts.trimmed,
      kept: counts.kept,
      locked: counts.locked,
    });
    onNote('Saved to your diary on this device.');
  };

  return (
    <div className="ap-actions">
      <GhostButton onClick={() => void copy()}>Copy plan</GhostButton>
      <GhostButton onClick={() => void share()}>Share</GhostButton>
      <GhostButton onClick={() => window.open(whatsappUrl(text()), '_blank', 'noopener')}>
        WhatsApp
      </GhostButton>
      <GhostButton onClick={addToCalendar}>Add to calendar</GhostButton>
      <GhostButton onClick={saveToDiary}>Save to diary</GhostButton>
      <GhostButton onClick={() => window.print()}>Print</GhostButton>
      <GhostButton onClick={onStartOver}>Start over</GhostButton>
      {aiOn && (
        <GhostButton disabled={busy} onClick={onReword}>
          Reword with Gemini
        </GhostButton>
      )}
    </div>
  );
}
