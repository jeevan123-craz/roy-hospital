import React from 'react';
import { Link } from 'react-router-dom';
import { EyebrowLineDot } from './BrandSvg';

const SERVICE_CARDS = [
  {
    icon: 'fa-address-card',
    title: 'Patient Info',
    links: [
      { label: 'Patient Guide', to: '/patients/patient-guide' },
      { label: 'International Patient', to: '/international-patients' },
      { label: 'Inpatient Payment', to: '/bill-payment' },
      { label: 'Reports Download', to: '/reports' },
      { label: 'List of Empanelled Corporates and TPAs', to: '/corporate-tie-up' },
    ],
  },
  {
    icon: 'fa-calendar-check',
    title: 'Appointments',
    links: [
      { label: 'Online Appointment', to: '/doctors' },
      { label: 'Appointment Request', to: '/appointment-request' },
      { label: 'Teleconsultation', to: '/teleconsultation' },
      { label: 'Appointment by Phone', to: '/contact' },
    ],
  },
  {
    icon: 'fa-truck-medical',
    title: '24/7 Services',
    links: [
      { label: 'Emergency and Trauma', to: '/departments/emergency-trauma-care' },
      { label: 'Ambulance Service', to: '/contact' },
      { label: 'Blood Centre', to: '/services/blood-centre' },
      { label: 'Laboratory', to: '/services/diagnostic-services' },
      { label: 'Radiology', to: '/departments/radiology-imaging' },
      { label: 'Operation Theatre', to: '/services/operation-theatre' },
      { label: 'Pharmacy', to: '/services/day-care-unit' },
    ],
  },
];

export default function PatientServicesSection() {
  return (
    <section className="patient-service-section" aria-label="Patient Services">
      <img
        src="/images/hero-doctors-team.jpg"
        alt=""
        aria-hidden="true"
        className="section-merged-backdrop"
      />
      <div className="ph-container">
        <div data-reveal="up">
          <div className="ph-eyebrow-wrap">
            <span className="ph-eyebrow">Why Choose Us</span>
            <EyebrowLineDot />
          </div>
          <h2 className="ph-section-title">Patient Services</h2>
        </div>

        <div className="patient-service-grid">
          {SERVICE_CARDS.map((card, idx) => (
            <div
              key={card.title}
              className="patient-service-card"
              data-reveal="up"
              data-delay={String(idx + 1)}
            >
              <div className="ps-icon-circle">
                <i className={`fa-solid ${card.icon}`} />
              </div>
              <h4>{card.title}</h4>
              <div className="ps-links-inline">
                {card.links.map((lnk, idx) => (
                  <React.Fragment key={lnk.label}>
                    <Link to={lnk.to}>{lnk.label}</Link>
                    {idx < card.links.length - 1 ? ', ' : '.'}
                  </React.Fragment>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
