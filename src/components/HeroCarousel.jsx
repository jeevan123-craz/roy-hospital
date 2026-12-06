import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { HERO_SLIDES } from '../data/hospitalData';

export default function HeroCarousel() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 5200);
    return () => clearInterval(timer);
  }, [paused]);

  const prevSlide = () => {
    setActiveIndex((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
  };

  const nextSlide = () => {
    setActiveIndex((prev) => (prev + 1) % HERO_SLIDES.length);
  };

  return (
    <section
      className="hero-banner-section"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-label="Featured Services Banner"
    >
      <div className="hero-slider-track">
        {HERO_SLIDES.map((slide, idx) => (
          <div
            key={slide.id}
            className={`hero-slide ${idx === activeIndex ? 'is-active' : ''}`}
            aria-hidden={idx !== activeIndex}
          >
            <img
              src={slide.image}
              alt={slide.title || `${slide.titleLine1} ${slide.titleLine2}`}
              className={`hero-slide-bg ${
                slide.kind === 'overlay-right' ? 'mask-left' : 'mask-right'
              }`}
              style={{
                objectPosition:
                  slide.kind === 'overlay-right' ? 'center left' : 'center right',
              }}
            />

            {slide.kind === 'graphic-oncology' && (
              <>
                <div className="hero-slide-overlay-gradient-left" />
                <div className="ph-container hero-slide-content-wrap">
                  <div className="hero-text-box" style={{ maxWidth: 640 }}>
                    <Link to={slide.ctaLink} style={{ display: 'block' }}>
                      <div className="hero-oncology-title-red">{slide.titleLine1}</div>
                      <div className="hero-oncology-title-blue">{slide.titleLine2}</div>
                      <div className="hero-graphic-eyebrow">
                        <span className="line" />
                        <span>{slide.eyebrow}</span>
                        <span className="line" />
                      </div>
                      <div className="hero-badges-row">
                        {slide.badges.map((badge) => (
                          <div key={badge.text} className="hero-badge-item">
                            <div className="hero-badge-icon">
                              <i className={`fa-solid ${badge.icon}`} />
                            </div>
                            <div className="hero-badge-text">{badge.text}</div>
                          </div>
                        ))}
                      </div>
                    </Link>
                  </div>
                </div>
              </>
            )}

            {slide.kind === 'graphic-petct' && (
              <>
                <div className="hero-slide-overlay-gradient-left" />
                <div className="ph-container hero-slide-content-wrap">
                  <div className="hero-text-box" style={{ maxWidth: 670 }}>
                    <Link to={slide.ctaLink} style={{ display: 'block' }}>
                      <div className="hero-petct-title">{slide.title}</div>
                      <div
                        className="hero-graphic-eyebrow"
                        style={{ margin: '10px 0 22px', gap: 10 }}
                      >
                        <span style={{ color: '#0b3989' }}>{slide.eyebrow}</span>
                        <span
                          style={{
                            height: 2,
                            width: 110,
                            background: '#0b3989',
                            display: 'inline-block',
                          }}
                        />
                        <span
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: '50%',
                            background: '#0b3989',
                            display: 'inline-block',
                          }}
                        />
                      </div>
                      <div className="hero-badges-row" style={{ gap: 18 }}>
                        {slide.badges.map((badge) => (
                          <div
                            key={badge.text}
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              textAlign: 'center',
                              gap: 8,
                              maxWidth: 132,
                            }}
                          >
                            <div className="hero-badge-icon">
                              <i className={`fa-solid ${badge.icon}`} />
                            </div>
                            <div className="hero-badge-text">{badge.text}</div>
                          </div>
                        ))}
                      </div>
                    </Link>
                  </div>
                </div>
              </>
            )}

            {(slide.kind === 'overlay-left' || slide.kind === 'overlay-right') && (
              <>
                <div
                  className={
                    slide.kind === 'overlay-right'
                      ? 'hero-slide-overlay-gradient-right'
                      : 'hero-slide-overlay-gradient-left'
                  }
                />
                <div className="ph-container hero-slide-content-wrap">
                  <div
                    className={`hero-text-box ${
                      slide.kind === 'overlay-right' ? 'align-right' : ''
                    }`}
                  >
                    <p className="hero-overlay-eyebrow">{slide.eyebrow}</p>
                    <h2 className="hero-overlay-heading">{slide.title}</h2>
                    <p className="hero-overlay-desc">{slide.description}</p>
                    <Link to={slide.ctaLink} className="btn1">
                      {slide.ctaText}
                    </Link>
                  </div>
                </div>
              </>
            )}
          </div>
        ))}
      </div>

      <button
        type="button"
        className="hero-nav-btn prev"
        onClick={prevSlide}
        aria-label="Previous slide"
      >
        <i className="fa-solid fa-chevron-left" />
      </button>
      <button
        type="button"
        className="hero-nav-btn next"
        onClick={nextSlide}
        aria-label="Next slide"
      >
        <i className="fa-solid fa-chevron-right" />
      </button>

      <div className="hero-dots-indicator" aria-label="Hero slide indicator">
        {HERO_SLIDES.map((s, idx) => (
          <button
            key={s.id}
            type="button"
            className={`hero-dot-pill ${idx === activeIndex ? 'active' : ''}`}
            onClick={() => setActiveIndex(idx)}
            aria-label={`Go to slide ${idx + 1}`}
          />
        ))}
      </div>
    </section>
  );
}
