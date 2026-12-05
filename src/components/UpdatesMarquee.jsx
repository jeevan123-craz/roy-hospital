import React from 'react';
import { MARQUEE_NOTICES } from '../data/hospitalData';

export default function UpdatesMarquee({ onSelectNotice }) {
  return (
    <section className="updates-section" aria-label="Hospital Updates">
      <div className="updates-label">
        <h4>Updates</h4>
      </div>
      <div className="updates-marquee-viewport">
        <div className="updates-marquee-track">
          {[0, 1].map((dupIdx) => (
            <div key={dupIdx} style={{ display: 'inline-flex', alignItems: 'center' }}>
              {MARQUEE_NOTICES.map((notice) => (
                <React.Fragment key={`${dupIdx}-${notice.id}`}>
                  <span className="updates-sep">|</span>
                  <button
                    type="button"
                    className={`updates-item ${notice.type}`}
                    onClick={() => onSelectNotice(notice)}
                  >
                    {notice.text}
                  </button>
                </React.Fragment>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
