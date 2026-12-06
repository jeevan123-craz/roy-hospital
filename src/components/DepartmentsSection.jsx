import React, { useState } from 'react';
import { FEATURED_DEPARTMENTS } from '../data/hospitalData';
import { EyebrowLineDot } from './BrandSvg';

const FILTER_TABS = [
  'All',
  'Centres of Excellence',
  'Medical Specialities',
  'Surgical Specialities',
  'Diagnostics & Support',
];

export default function DepartmentsSection({ onFindSpecialists }) {
  const [activeTab, setActiveTab] = useState('All');

  const visibleDepartments =
    activeTab === 'All'
      ? FEATURED_DEPARTMENTS
      : FEATURED_DEPARTMENTS.filter((d) => d.category === activeTab);

  return (
    <section className="departments-section" aria-label="Departments and Specialities">
      <img
        src="/images/hero-petct.jpg"
        alt=""
        aria-hidden="true"
        className="section-merged-backdrop"
      />
      <div className="ph-container">
        <div className="departments-header-row" data-reveal="up">
          <div>
            <div className="ph-eyebrow-wrap">
              <span className="ph-eyebrow">Clinical Excellence</span>
              <EyebrowLineDot />
            </div>
            <h2 className="ph-section-title" style={{ marginBottom: 0 }}>
              Departments &amp; Specialities
            </h2>
          </div>

          <div className="dept-filter-tabs" role="tablist" aria-label="Filter departments">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={activeTab === tab}
                className={`dept-filter-pill ${activeTab === tab ? 'active' : ''}`}
                onClick={() => setActiveTab(tab)}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <div className="departments-grid">
          {visibleDepartments.map((dept) => (
            <article key={`${activeTab}-${dept.id}`} className="dept-card">
              <div className="dept-card-top">
                <span className="dept-category-label">{dept.category}</span>
                {dept.available24x7 && (
                  <span className="dept-24x7-badge">24×7 Available</span>
                )}
              </div>

              <h3>{dept.name}</h3>
              <p className="dept-card-desc">{dept.description}</p>

              <div className="dept-procedures-box">
                <strong>Key procedures:</strong> {dept.procedures}
              </div>

              <div className="dept-card-footer">
                <span className="dept-location">{dept.location}</span>
                <button
                  type="button"
                  className="dept-find-btn"
                  onClick={() => onFindSpecialists(dept.name)}
                >
                  Find Specialists <span aria-hidden="true">→</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
