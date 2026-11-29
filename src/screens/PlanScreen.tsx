import { ActivityEditor } from '../components/ActivityEditor';
import { Mascot } from '../components/Mascot';
import { PlanActions } from '../components/PlanActions';
import { Row } from '../components/Row';
import { Timeline } from '../components/Timeline';
import { HINGLISH } from '../constants';
import { bandFromReading } from '../engine';
import type { Band } from '../engine';
import type { useBandEntry } from '../hooks/useBandEntry';
import type { useDiary } from '../hooks/useDiary';
import type { usePlanner } from '../hooks/usePlanner';

interface PlanScreenProps {
  band: Band | null;
  entry: ReturnType<typeof useBandEntry>;
  planner: ReturnType<typeof usePlanner>;
  diary: ReturnType<typeof useDiary>;
  aiOn: boolean;
  canBuild: boolean;
  hasText: boolean;
  onBuild: () => void;
  onGo: (tab: 'day' | 'air') => void;
  onStartOver: () => void;
}

function EntryStamp({ band, entry }: { band: Band; entry: PlanScreenProps['entry'] }) {
  const { prov, reading, source, asOf } = entry;
  if (prov === 'sample') {
    return (
      <p className="ap-stamp">
        <b>Illustrative sample: {band.name} day.</b> Not a live reading.
      </p>
    );
  }
  const shownReading = reading && bandFromReading(parseFloat(reading)) ? ` (${reading})` : '';
  return (
    <p className="ap-stamp">
      Band you entered:{' '}
      <b>
        {band.name}
        {shownReading}
      </b>
      {source ? `, from ${source}` : ', source not entered'}
      {asOf ? `, as of ${asOf}` : ''}. Copied by you from an official source; Hawa Sahi has not verified it.
    </p>
  );
}

function EmptyPlan({
  canBuild,
  hasText,
  busy,
  onBuild,
  onGo,
}: Pick<PlanScreenProps, 'canBuild' | 'hasText' | 'onBuild' | 'onGo'> & { busy: boolean }) {
  const label = canBuild ? 'Build my plan' : hasText ? "Pick today's band" : 'Add your day';
  return (
    <section className="ap-sec ap-empty">
      <h2 className="ap-h">No plan yet</h2>
      <p className="ap-lead">
        Add your day and today's band, then build. You get a before and after for every activity, with the
        reason and the source.
      </p>
      <button
        type="button"
        className="ap-cta"
        disabled={busy}
        onClick={() => (canBuild ? onBuild() : onGo(hasText ? 'air' : 'day'))}
      >
        {label}
      </button>
    </section>
  );
}

export function PlanScreen(props: PlanScreenProps) {
  const { band, entry, planner, diary, aiOn, onStartOver } = props;
  const { plan, summary: sum, acts, built, busy, note } = planner;
  if (!built || !band) return <EmptyPlan {...props} busy={busy} />;
  const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
  return (
    <section className="ap-sec" aria-live="polite">
      <p className="ap-hi">
        <Mascot i={band.i} />
        <span>
          <b>{HINGLISH[band.i]}</b> Maine tumhara din dobara bana diya.
        </span>
      </p>
      <EntryStamp band={band} entry={entry} />
      <div className="ap-stats">
        <div>
          <b>{sum.moved + sum.swapped}</b>
          <span>moved or swapped</span>
        </div>
        <div>
          <b>{sum.trimmed}</b>
          <span>adjusted</span>
        </div>
        <div>
          <b>{sum.kept + sum.locked}</b>
          <span>kept as is</span>
        </div>
        <div>
          <b>{sum.locked}</b>
          <span>locked by you</span>
        </div>
      </div>
      <p className="ap-fine">
        {sum.exposure} {plural(sum.exposure, 'change is', 'changes are')} about what you breathe.{' '}
        {sum.emissions} {plural(sum.emissions, 'is', 'are')} about what the family puts out. Staying indoors
        changes your exposure, not the city's pollution. Counts of choices, not health scores.
      </p>
      <Timeline plan={plan} />
      <PlanActions
        band={band}
        plan={plan}
        counts={sum}
        aiOn={aiOn}
        busy={busy}
        onNote={planner.setNote}
        onSaveDiary={diary.add}
        onReword={() => void planner.reword()}
        onStartOver={onStartOver}
      />
      {note && (
        <p className="ap-stamp" role="status">
          {note}
        </p>
      )}
      <div className="ap-rows">
        {plan.map((p) => (
          <Row key={p.id} p={p} onLock={planner.toggleLock} />
        ))}
      </div>
      {plan.length === 0 && (
        <p className="ap-fine">I couldn't find any activities. Add a time and a line per activity.</p>
      )}
      <ActivityEditor acts={acts} onChange={planner.update} onRemove={planner.remove} onAdd={planner.add} />
    </section>
  );
}
