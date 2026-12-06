import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { CONSULTANTS } from '../data/hospitalData';
import { EyebrowLineDot } from './BrandSvg';

export default function ConsultantsCarousel({ onViewDoctor }) {
  const [page, setPage] = useState(0);
  const perPage = 4;
  const totalPages = 3;

  useEffect(() => {
    CONSULTANTS.forEach((doc) => {
      const img = new Image();
      img.src = doc.image;
    });
  }, []);

  const getSlice = (pageIdx) => {
    const start = pageIdx * 2;
    return Array.from({ length: perPage }, (_, i) => CONSULTANTS[(start + i) % CONSULTANTS.length]);
  };

  const visibleDoctors = getSlice(page);

  return (
    <section className="consultants-section" aria-label="Our Consultants">
      <div className="ph-container">
        <div className="section-header-row" data-reveal="up">
          <div>
            <div className="ph-eyebrow-wrap">
              <span className="ph-eyebrow">Doctors</span>
              <EyebrowLineDot />
            </div>
            <h2 className="ph-section-title">Our Consultants</h2>
          </div>
          <Link to="/doctors" className="btn1">
            View All
          </Link>
        </div>

        <div className="consultants-grid">
          {visibleDoctors.map((doc) => (
            <div key={`${page}-${doc.id}`} className="consultant-card">
              <div className="consultant-avatar-ring">
                <div className="consultant-avatar">
                  <img src={doc.image} alt={doc.name} />
                </div>
              </div>
              <h4>{doc.name}</h4>
              <div className="consultant-specialty">{doc.department}</div>
              <button
                type="button"
                className="btn2"
                onClick={() => onViewDoctor(doc)}
              >
                View Details
              </button>
            </div>
          ))}
        </div>

        <div className="owl-dots-row" role="tablist" aria-label="Consultants pages">
          {Array.from({ length: totalPages }).map((_, idx) => (
            <button
              key={idx}
              type="button"
              className={`owl-dot-btn ${page === idx ? 'active' : ''}`}
              onClick={() => setPage(idx)}
              aria-label={`Consultant slide ${idx + 1}`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
