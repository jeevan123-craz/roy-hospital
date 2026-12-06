import React from 'react';
import { Link } from 'react-router-dom';
import { PROCESS_STEPS } from '../data/hospitalData';
import { EyebrowLineDot } from './BrandSvg';

export default function SimpleProcessSection({ locationInfo, onOpenEnquire }) {
  return (
    <section className="stay-section" aria-label="Simple Process and International Helpdesk">
      <div className="ph-container">
        <div className="stay-grid">
          {/* Left 8 Cols: 4-Step Simple Process */}
          <div data-reveal="up">
            <div className="ph-eyebrow-wrap">
              <span className="ph-eyebrow">Simple Process</span>
              <EyebrowLineDot />
            </div>
            <h2 className="ph-section-title">Helping You Stay Strong</h2>

            <div className="process-cards-grid">
              {PROCESS_STEPS.map((item, idx) => (
                <Link
                  key={item.step}
                  to={item.to}
                  className="process-card"
                  data-reveal="up"
                  data-delay={String(idx + 1)}
                >
                  <div className="process-img-wrap">
                    <div className="process-img-box">
                      <img src={item.image} alt={item.title} />
                    </div>
                    <span className="process-step-badge">{item.step}</span>
                  </div>
                  <h4>{item.title}</h4>
                  <p>{item.description}</p>
                </Link>
              ))}
            </div>
          </div>

          {/* Right 4 Cols: Cream International Helpdesk Box */}
          <aside className="helpdesk-card" data-reveal="right" data-delay="2">
            <div>
              <div className="ph-eyebrow-wrap">
                <span className="ph-eyebrow">International Patient</span>
                <EyebrowLineDot />
              </div>
              <h2>International Helpdesk</h2>
              <p className="helpdesk-desc">
                Our international patient helpdesk ensures seamless healthcare with support in
                enquiries, appointments, and travel arrangements. Trust us for personalized
                assistance and the highest standard of care.
              </p>

              <div className="helpdesk-contact-line">
                <strong>Call:</strong>{' '}
                <a href={`tel:${locationInfo.intlPhone.replace(/\s+/g, '')}`}>
                  {locationInfo.intlPhone}
                </a>{' '}
                (WhatsApp)
                <span className="timing">(Timing: 9am-6pm)</span>
              </div>

              <div className="helpdesk-contact-line">
                <strong>Email:</strong>{' '}
                <a href={`mailto:${locationInfo.intlEmail}`}>{locationInfo.intlEmail}</a>
              </div>
            </div>

            <button
              type="button"
              className="btn1 helpdesk-enquire-btn"
              onClick={onOpenEnquire}
            >
              Enquire Now
            </button>
          </aside>
        </div>
      </div>
    </section>
  );
}
