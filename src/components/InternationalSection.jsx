import React from 'react';
import { Link } from 'react-router-dom';
import { EyebrowLineDot } from './BrandSvg';

const INTL_FEATURES = [
  { icon: 'fa-clipboard-check', label: 'Health Check-up Packages' },
  { icon: 'fa-car-side', label: 'Airport Pick Up and Drop' },
  { icon: 'fa-passport', label: 'Travel Desk / Visa Assistance' },
  { icon: 'fa-user-tie', label: 'Dedicated Relationship Managers' },
];

export default function InternationalSection({ locationInfo }) {
  return (
    <section className="international-section" aria-label="Facilities for International Patients">
      <div className="ph-container">
        <div className="international-grid">
          {/* Left 3-photo asymmetric collage */}
          <div className="intl-collage" data-reveal="left">
            <div className="intl-collage-main">
              <img src="/images/intl-1.jpg" alt="International patient clinical care" />
            </div>
            <div className="intl-collage-stack">
              <div className="intl-collage-sub">
                <img src="/images/about-doctor-patient.jpg" alt="Patient mobility assistance" />
              </div>
              <div className="intl-collage-sub">
                <img src="/images/blog-screening.jpg" alt="Specialist diagnostic consultation" />
              </div>
            </div>
          </div>

          {/* Right features & CTA */}
          <div data-reveal="right" data-delay="1">
            <div className="ph-eyebrow-wrap">
              <span className="ph-eyebrow">International Patient</span>
              <EyebrowLineDot />
            </div>
            <h2 className="ph-section-title">Facilities for International Patients</h2>

            <div className="intl-features-grid">
              {INTL_FEATURES.map((feat, idx) => (
                <div
                  key={feat.label}
                  className="intl-feature-card"
                  data-reveal="up"
                  data-delay={String(idx + 1)}
                >
                  <div className="intl-feature-icon">
                    <i className={`fa-solid ${feat.icon}`} />
                  </div>
                  <h4>{feat.label}</h4>
                </div>
              ))}
            </div>

            <div className="intl-helpdesk-strip">
              <h5>International Helpdesk :</h5>
              <p>
                {locationInfo.intlPhone} / {locationInfo.intlEmail}
              </p>
            </div>

            <Link to="/international-patients" className="btn2" style={{ width: 168 }}>
              Know More
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
