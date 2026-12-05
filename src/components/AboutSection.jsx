import React from 'react';
import { Link } from 'react-router-dom';
import { EyebrowLineDot } from './BrandSvg';

export default function AboutSection() {
  return (
    <section className="about-section" aria-label="About Roy Hospital">
      <div className="ph-container">
        <div className="about-banner-frame">
          <div className="about-banner-rounded">
            <img
              src="/images/about-doctor-patient.jpg"
              alt="Roy Hospital compassionate care"
            />
          </div>
        </div>

        <div className="about-content-grid">
          <div className="about-content-left">
            <div className="ph-eyebrow-wrap">
              <h1 className="ph-eyebrow">Welcome to Roy Hospital</h1>
              <EyebrowLineDot />
            </div>
            <h2>33 Years of Experience in Serving Mankind</h2>
            <Link to="/about/overview" className="btn2">
              Read More
            </Link>
          </div>

          <div className="about-content-right">
            <p>
              For decades, the Roy name has been synonymous with clinical trust. Trust that has
              been won and retained by successive generations of Roy clinicians and caregivers, who
              have made it their mission to give back to society more than what it draws from it.
            </p>
            <p>
              Roy Hospital &amp; Medical Research Centre, our 666-bed Multi-Specialty Corporate
              Hospital, is built around the core principle of selfless, single-minded, and
              sustainable service with ethical practice. Holding a pioneering status in the
              healthcare domain across Eastern India, it remains a world-class facility backed by
              some of the most acclaimed medical practitioners in their fields of excellence.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
