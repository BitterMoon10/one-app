import { useEffect, useRef } from 'react';
import { ABOUT_ME } from '../pirate/data';
import CinematicOverlay from './CinematicOverlay';
import type { RoomPanelKind } from './types';

type RoomPanelProps = {
  kind: RoomPanelKind | null;
  onClose: () => void;
  onWatch: () => void;
};

const PANEL_TITLES: Record<RoomPanelKind, string> = {
  about: '关于我',
  media: '片单与书单',
  works: ABOUT_ME.worksTitle,
  thoughts: ABOUT_ME.thoughtsTitle,
};

const RoomPanel = ({ kind, onClose, onWatch }: RoomPanelProps) => {
  const panelRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (kind !== null) panelRef.current?.focus({ preventScroll: true });
  }, [kind]);

  if (kind === null) return null;
  const titleId = `room-panel-${kind}-title`;

  if (kind === 'about') {
    return (
      <CinematicOverlay kind="about" label="关于我" panel="about" onClose={onClose}>
        <header className="cinematic-header room-panel-header">
          <p className="cinematic-kicker">PERSONAL SIGNAL · 1995</p>
          <h2>{PANEL_TITLES.about}</h2>
        </header>
        <section className="cinematic-about-content" aria-label={ABOUT_ME.profileTitle}>
          <h3 className="room-panel-heading">{ABOUT_ME.profileTitle}</h3>
          <dl className="room-profile-list">
            {ABOUT_ME.profile.map((row) => (
              <div className="room-profile-row" key={row.label}>
                <dt className="room-profile-label">{row.label}：</dt>
                <dd className="room-profile-value">
                  {Array.isArray(row.value)
                    ? row.value.map((part, index) =>
                        part.del ? (
                          <del className="room-profile-deleted" key={`${part.text}-${index}`}>
                            {part.text}
                          </del>
                        ) : (
                          <span key={`${part.text}-${index}`}>{part.text}</span>
                        )
                      )
                    : row.value}
                </dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="cinematic-about-content" aria-label={ABOUT_ME.introTitle}>
          <h3 className="room-panel-heading">{ABOUT_ME.introTitle}</h3>
          <p className="room-panel-text room-intro">{ABOUT_ME.intro}</p>
        </section>
      </CinematicOverlay>
    );
  }

  return (
    <aside
      ref={panelRef}
      id="room-information-panel"
      className="room-panel"
      data-room-panel={kind}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      tabIndex={0}
      onClick={onClose}
    >
      <header className="room-panel-header">
        <h2 className="room-panel-title" id={titleId}>
          {PANEL_TITLES[kind]}
        </h2>
        <span className="room-panel-close-hint" aria-hidden="true">Esc</span>
      </header>

      <div className="room-panel-content">
        {kind === 'thoughts' && (
          <div className="room-thought-groups">
            {ABOUT_ME.thoughts.map((group) => (
              <section className="room-thought-group" key={group.group} aria-label={group.group}>
                <h3 className="room-panel-heading">{group.group}</h3>
                <ul className="room-thought-list">
                  {group.items.map((item) => (
                    <li className="room-panel-text" key={item}>{item}</li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}

        {kind === 'works' && (
          <ul className="room-work-list">
            {ABOUT_ME.works.map((work) => (
              <li className="room-work-card" key={work.title}>
                <h3 className="room-work-title">{work.title}</h3>
                <p className="room-work-description">{work.desc}</p>
                {work.title === '《one day》' ? (
                  <span
                    className="room-watch-link"
                    role="link"
                    tabIndex={0}
                    onClick={(event) => {
                      event.stopPropagation();
                      onWatch();
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        event.stopPropagation();
                        onWatch();
                      }
                    }}
                  >
                    {work.linkText}
                  </span>
                ) : (
                  <span className="room-work-status">筹拍中</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
};

export default RoomPanel;
