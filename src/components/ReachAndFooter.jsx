import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { EyebrowLineDot } from './BrandSvg';
import { submitEnquiryApi } from '../data/medguardStore';

export function ReachOutSection({ locationInfo }) {
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    subject: '',
    message: '',
  });
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.phone.trim()) return;
    setSubmitting(true);
    setError('');
    try {
      await submitEnquiryApi({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        subject: form.subject.trim() || 'General Contact Enquiry',
        message: form.message.trim(),
        type: 'Contact Enquiry',
      });
      setSubmitted(true);
      setForm({ name: '', email: '', phone: '', subject: '', message: '' });
      setTimeout(() => {
        setSubmitted(false);
      }, 4500);
    } catch (err) {
      setError(err.message || 'Unable to submit enquiry right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="reach-section" aria-label="Reach Out to Us">
      <div className="ph-container">
        <div className="ph-eyebrow-wrap">
          <span className="ph-eyebrow">Contact Us</span>
          <EyebrowLineDot />
        </div>
        <h2 className="ph-section-title">Reach Out to Us</h2>

        <div className="reach-grid">
          {/* Left Navy Form Card */}
          <div className="reach-form-card" data-reveal="left">
            <h3>Get In Touch With Us</h3>
            <p>
              Please fill out the form below for any queries and we will get back to you within
              24-48 hours.
            </p>

            {submitted ? (
              <div
                style={{
                  background: 'rgba(255,255,255,0.14)',
                  borderRadius: 10,
                  padding: '28px 20px',
                  textAlign: 'center',
                }}
              >
                <i
                  className="fa-solid fa-circle-check"
                  style={{ fontSize: 38, color: '#e4a400', marginBottom: 12 }}
                />
                <h4 style={{ fontSize: 22, marginBottom: 8 }}>Thank You for Reaching Out!</h4>
                <p style={{ margin: 0 }}>
                  Our care coordination desk at {locationInfo.name} has received your query and
                  will respond shortly.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit}>
                <input
                  type="text"
                  className="ph-input"
                  placeholder="Full Name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
                <input
                  type="email"
                  className="ph-input"
                  placeholder="Email Id"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  required
                />
                <input
                  type="tel"
                  className="ph-input"
                  placeholder="Phone No"
                  maxLength={10}
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  required
                />
                <input
                  type="text"
                  className="ph-input"
                  placeholder="Enter Your Subject"
                  value={form.subject}
                  onChange={(e) => setForm({ ...form, subject: e.target.value })}
                  required
                />
                <textarea
                  className="ph-textarea"
                  placeholder="Messages"
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  required
                />
                {error && (
                  <p style={{ color: '#ffd4d4', fontSize: 13, margin: '4px 0 8px' }}>{error}</p>
                )}
                <button type="submit" className="reach-submit-btn" disabled={submitting}>
                  {submitting ? 'Submitting...' : 'Submit'}
                </button>
              </form>
            )}
          </div>

          {/* Right Connect & Follow Us */}
          <div className="connect-block" style={{ paddingTop: 6 }} data-reveal="right" data-delay="1">
            <h4>Connect</h4>
            <div className="connect-list">
              <a
                href={`tel:${locationInfo.enquiryPhone.replace(/\s+/g, '')}`}
                className="connect-item"
              >
                <span className="crimson-circle-icon">
                  <i className="fa-solid fa-phone" />
                </span>
                <span>{locationInfo.enquiryPhone}</span>
              </a>

              <a href={`mailto:${locationInfo.email}`} className="connect-item">
                <span className="crimson-circle-icon">
                  <i className="fa-solid fa-envelope" />
                </span>
                <span>{locationInfo.email}</span>
              </a>

              <a
                href="https://maps.google.com/?q=EM+Bypass+Panchasayar+Kolkata"
                target="_blank"
                rel="noreferrer"
                className="connect-item"
              >
                <span className="crimson-circle-icon">
                  <i className="fa-solid fa-location-dot" />
                </span>
                <span>{locationInfo.address}</span>
              </a>
            </div>

            <h4>Follow Us</h4>
            <div className="social-circles-row">
              <a
                href="https://www.facebook.com"
                target="_blank"
                rel="noreferrer"
                className="social-circle-link"
                aria-label="Facebook"
              >
                <i className="fa-brands fa-facebook-f" />
              </a>
              <a
                href="https://www.youtube.com"
                target="_blank"
                rel="noreferrer"
                className="social-circle-link"
                aria-label="YouTube"
              >
                <i className="fa-brands fa-youtube" />
              </a>
              <a
                href="https://www.instagram.com"
                target="_blank"
                rel="noreferrer"
                className="social-circle-link"
                aria-label="Instagram"
              >
                <i className="fa-brands fa-instagram" />
              </a>
              <a
                href="https://x.com"
                target="_blank"
                rel="noreferrer"
                className="social-circle-link"
                aria-label="X Twitter"
              >
                <i className="fa-brands fa-x-twitter" />
              </a>
              <a
                href="https://www.linkedin.com"
                target="_blank"
                rel="noreferrer"
                className="social-circle-link"
                aria-label="LinkedIn"
              >
                <i className="fa-brands fa-linkedin-in" />
              </a>
              <Link to="/blogs" className="social-circle-link" aria-label="Blogs">
                <i className="fa-brands fa-blogger-b" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Footer({ locationInfo, onOpenOpenLine }) {
  return (
    <footer>
      <div className="top-footer">
        <div className="ph-container">
          <div className="footer-grid">
            {/* Column 1: Patients Info */}
            <div className="footer-col">
              <h4>Patients Info</h4>
              <div className="foot-line" />
              <ul className="footer-links">
                <li><Link to="/doctors">Find a Doctor</Link></li>
                <li><Link to="/bill-payment">Inpatient Payment</Link></li>
                <li><Link to="/reports">Reports Download</Link></li>
                <li><Link to="/contact">Enquiry</Link></li>
                <li><Link to="/testimonials">Feedback</Link></li>
                <li><Link to="/international-patients">International Patient</Link></li>
                <li><Link to="/about/overview">Organ Transplant Compliance</Link></li>
              </ul>
            </div>

            {/* Column 2: Other Links */}
            <div className="footer-col">
              <h4>Other Links</h4>
              <div className="foot-line" />
              <ul className="footer-links">
                <li><Link to="/contact">Contact</Link></li>
                <li><Link to="/corporate-tie-up">Corporate Tie-up</Link></li>
                <li><Link to="/career">Career</Link></li>
                <li><Link to="/appointment-request">Appointment Request</Link></li>
                <li>
                  <button
                    type="button"
                    onClick={onOpenOpenLine}
                    style={{
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      color: '#e4a400',
                      fontWeight: 600,
                      fontSize: 14,
                      cursor: 'pointer',
                    }}
                  >
                    OpenLine AI Voice Call
                  </button>
                </li>
                <li><Link to="/about/csr-policy">Privacy Policy</Link></li>
              </ul>
            </div>

            {/* Column 3: Resources */}
            <div className="footer-col">
              <h4>Resources</h4>
              <div className="foot-line" />
              <ul className="footer-links">
                <li><Link to="/resources/bio-medical-waste">Bio Medical Waste Report</Link></li>
                <li><Link to="/resources/stent-prices">Stent Prices</Link></li>
                <li><Link to="/resources/knee-implant-price">Knee Implant Price</Link></li>
              </ul>
            </div>

            {/* Column 4: Interactive Campus Map Card */}
            <div className="footer-col">
              <div className="footer-map-box">
                <div style={{ position: 'relative', height: 210, background: '#eef4fb', overflow: 'hidden' }}>
                  <svg viewBox="0 0 360 210" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
                    <rect width="360" height="210" fill="#e8eff8" />
                    {/* Parkland blocks */}
                    <rect x="24" y="18" width="96" height="58" rx="6" fill="#d8ead3" />
                    <rect x="235" y="128" width="105" height="65" rx="6" fill="#d8ead3" />
                    <rect x="135" y="24" width="84" height="44" rx="4" fill="#dde6f2" />
                    {/* Major roads */}
                    <path d="M-10 140 Q130 120 370 86" stroke="#ffffff" strokeWidth="14" fill="none" />
                    <path d="M-10 140 Q130 120 370 86" stroke="#f7cb77" strokeWidth="8" fill="none" />
                    <path d="M98 -10 L146 220" stroke="#ffffff" strokeWidth="12" fill="none" />
                    <path d="M232 -10 L195 220" stroke="#ffffff" strokeWidth="8" fill="none" />
                    <path d="M20 75 L340 165" stroke="#ffffff" strokeWidth="7" fill="none" />
                    {/* Road labels */}
                    <text x="245" y="96" fontSize="9" fontWeight="700" fill="#64748b" transform="rotate(-8 245 96)">
                      EM BYPASS
                    </text>
                    <text x="122" y="176" fontSize="8.5" fontWeight="700" fill="#64748b">
                      Panchasayar Rd
                    </text>
                    {/* Hospital Pin with Radar Ping */}
                    <g transform="translate(178, 86)">
                      <circle cx="0" cy="24" r="14" fill="#b90808" fillOpacity="0.24" className="map-radar-pulse" />
                      <circle cx="0" cy="24" r="14" fill="#193d81" fillOpacity="0.18" />
                      <path
                        d="M0 24 C-12 10 -15 -4 -15 -10 C-15 -19 -8 -26 0 -26 C8 -26 15 -19 15 -10 C15 -4 12 10 0 24 Z"
                        fill="#b90808"
                        stroke="#ffffff"
                        strokeWidth="2"
                      />
                      <rect x="-2.5" y="-16" width="5" height="12" fill="#ffffff" />
                      <rect x="-6" y="-12.5" width="12" height="5" fill="#ffffff" />
                    </g>
                  </svg>
                  <div
                    style={{
                      position: 'absolute',
                      top: 10,
                      left: 10,
                      background: 'rgba(255,255,255,0.96)',
                      padding: '7px 11px',
                      borderRadius: 8,
                      boxShadow: '0 4px 12px rgba(0,0,0,0.12)',
                      color: '#193d81',
                    }}
                  >
                    <div style={{ fontSize: 12.5, fontWeight: 700, lineHeight: 1.2 }}>
                      Roy Hospital
                    </div>
                    <div style={{ fontSize: 10.5, color: '#474747' }}>
                      142 E.M. Bypass, Kolkata 700094
                    </div>
                  </div>
                </div>
                <div
                  style={{
                    padding: '10px 14px',
                    fontSize: 12.5,
                    color: 'rgba(255,255,255,0.88)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    background: '#13264a',
                  }}
                >
                  <span>
                    <i className="fa-solid fa-location-dot" style={{ color: '#e4a400', marginRight: 6 }} />
                    {locationInfo.name} Campus
                  </span>
                  <a
                    href="https://maps.google.com/?q=EM+Bypass+Panchasayar+Kolkata"
                    target="_blank"
                    rel="noreferrer"
                    style={{ color: '#e4a400', fontWeight: 600 }}
                  >
                    Directions →
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="bottom-footer">
        Copyright© 2026 Roy Hospital
      </div>
    </footer>
  );
}
