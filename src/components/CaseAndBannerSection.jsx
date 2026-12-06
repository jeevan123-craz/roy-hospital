import React from 'react';
import { Link } from 'react-router-dom';
import { CASE_STUDY_CONTENT, INFOCUS_CONTENT } from '../data/hospitalData';
import { EyebrowLineDot, PeerlessOneLogo } from './BrandSvg';

export default function CaseAndBannerSection() {
  return (
    <>
      {/* Case of the Week and Infocus */}
      <section className="case-study-section" aria-label="Case of the Week and Infocus">
        <div className="ph-container">
          <div style={{ textAlign: 'center', marginBottom: 34 }} data-reveal="up">
            <div className="ph-eyebrow-wrap" style={{ justifyContent: 'center' }}>
              <span className="ph-eyebrow">Case Study</span>
              <EyebrowLineDot />
            </div>
            <h2 className="ph-section-title" style={{ marginBottom: 0 }}>
              Case of the Week and Infocus
            </h2>
          </div>

          <div className="case-grid">
            {/* Left Card: Case of the Week */}
            <article className="editorial-case-card" data-reveal="left" data-delay="1">
              <img
                src="/images/case-oral-cancer.jpg"
                alt=""
                aria-hidden="true"
                className="editorial-merged-bg"
              />
              <div className="editorial-case-top">
                <span className="editorial-badge-red">{CASE_STUDY_CONTENT.badge}</span>
                <span className="editorial-meta">{CASE_STUDY_CONTENT.meta}</span>
              </div>
              <h3>{CASE_STUDY_CONTENT.title}</h3>
              <p className="editorial-summary">{CASE_STUDY_CONTENT.summary}</p>
              <div className="editorial-outcome-box">{CASE_STUDY_CONTENT.outcome}</div>
              <div className="editorial-case-footer">
                <span className="editorial-team">{CASE_STUDY_CONTENT.team}</span>
                <Link to="/case-study" className="btn2" style={{ padding: '7px 22px', fontSize: 13.5 }}>
                  View More
                </Link>
              </div>
            </article>

            {/* Right Card: Infocus */}
            <article className="editorial-case-card" data-reveal="right" data-delay="2">
              <img
                src="/images/hero-petct.jpg"
                alt=""
                aria-hidden="true"
                className="editorial-merged-bg"
              />
              <div className="editorial-case-top">
                <span className="editorial-badge-red">{INFOCUS_CONTENT.badge}</span>
                <span className="editorial-meta">{INFOCUS_CONTENT.meta}</span>
              </div>
              <h3>{INFOCUS_CONTENT.title}</h3>
              <p className="editorial-summary">{INFOCUS_CONTENT.summary}</p>
              <div className="editorial-outcome-box">{INFOCUS_CONTENT.outcome}</div>
              <div className="editorial-case-footer">
                <span className="editorial-team">{INFOCUS_CONTENT.team}</span>
                <Link to="/departments/radiology-imaging" className="btn2" style={{ padding: '7px 22px', fontSize: 13.5 }}>
                  View More
                </Link>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* Roy One Promotional Strip */}
      <section className="peerless-one-section" aria-label="Roy One Services">
        <div className="ph-container">
          <Link to="/services/our-clinics" className="peerless-one-banner">
            <div className="peerless-one-left">
              <span
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  top: 12,
                  left: 36,
                  color: '#e60000',
                  fontSize: 13,
                  letterSpacing: 4,
                  fontWeight: 800,
                }}
              >
                •••••
              </span>
              <span
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  top: 14,
                  left: '28%',
                  display: 'inline-flex',
                  gap: 2,
                  fontSize: 18,
                }}
              >
                <span style={{ color: '#fbbf24' }}>▶</span>
                <span style={{ color: '#e60000' }}>▶</span>
              </span>
              <span
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  bottom: 12,
                  right: '14%',
                  display: 'inline-flex',
                  gap: 2,
                  fontSize: 18,
                }}
              >
                <span style={{ color: '#fbbf24' }}>▶</span>
                <span style={{ color: '#4f46e5' }}>▶</span>
              </span>

              <div className="peerless-one-tagline">
                EXPLORE ALL <span className="red">ROY SERVICES</span> UNDER ONE ROOF
              </div>
            </div>

            <div className="peerless-one-right">
              <PeerlessOneLogo />
            </div>
          </Link>
        </div>
      </section>
    </>
  );
}
