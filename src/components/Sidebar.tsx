import { SECONDARY_TABS, TABS } from '../constants';
import type { Band } from '../engine';
import type { Tab } from '../types';
import { Icon } from './Icon';
import { Ring } from './Ring';
import { Skyline } from './Skyline';

interface SidebarProps {
  band: Band | null;
  sample: boolean;
  tab: Tab;
  planBuilt: boolean;
  more: boolean;
  onMore: (open: boolean) => void;
  onGo: (tab: Tab) => void;
}

const isSecondary = (tab: Tab) => SECONDARY_TABS.includes(tab);

/** Brand, band ring, section navigation and the More sheet for the secondary pages. */
export function Sidebar({ band, sample, tab, planBuilt, more, onMore, onGo }: SidebarProps) {
  return (
    <aside className="ap-side">
      <div className="ap-brand">
        <Icon d="M3 9h11a3 3 0 1 0-3-3M3 15h15a3 3 0 1 1-3 3M3 12h7" size={26} strokeWidth={2.2} />
        <span>Hawa Sahi</span>
        <i lang="hi">हवा सही</i>
      </div>
      <Ring band={band} sample={sample} />
      <nav className="ap-nav" aria-label="Sections">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            className={`${tab === t.key ? 'on' : ''}${isSecondary(t.key) ? ' sec' : ''}`}
            aria-current={tab === t.key ? 'page' : undefined}
            onClick={() => onGo(t.key)}
          >
            <Icon d={t.icon} />
            <span>{t.label}</span>
            {t.key === 'plan' && planBuilt && <u />}
          </button>
        ))}
        <button
          type="button"
          className={`more${isSecondary(tab) ? ' on' : ''}`}
          aria-expanded={more}
          aria-haspopup="true"
          onClick={() => onMore(!more)}
        >
          <Icon d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth={3} />
          <span>More</span>
        </button>
      </nav>
      {more && (
        <div className="ap-more" onClick={() => onMore(false)}>
          <div className="ap-sheet" onClick={(e) => e.stopPropagation()}>
            {TABS.filter((t) => isSecondary(t.key)).map((t) => (
              <button
                key={t.key}
                type="button"
                className={tab === t.key ? 'on' : ''}
                onClick={() => onGo(t.key)}
              >
                <Icon d={t.icon} size={24} />
                {t.label}
              </button>
            ))}
          </div>
        </div>
      )}
      <Skyline />
      <p className="ap-tag">Don't just check the air. Replan your day around it.</p>
    </aside>
  );
}
