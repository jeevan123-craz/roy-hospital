import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  LOCATIONS,
  ABOUT_MENU,
  PATIENTS_MENU,
  DEPARTMENTS_COLUMNS,
  SERVICES_MENU,
  ACADEMICS_MENU,
} from '../data/hospitalData';
import { PeerlessLogo } from './BrandSvg';

export default function Header({
  selectedLocation,
  onSelectLocation,
  onOpenOpenLine,
  openlineOnline,
}) {
  const [scrolled, setScrolled] = useState(false);
  const [locOpen, setLocOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileAccordion, setMobileAccordion] = useState(null);
  const locRef = useRef(null);
  const location = useLocation();

  const currentLoc = LOCATIONS.find((l) => l.id === selectedLocation) || LOCATIONS[0];

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setLocOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (locRef.current && !locRef.current.contains(e.target)) {
        setLocOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  return (
    <header className={`ph-header ${scrolled ? 'scrolled' : ''}`}>
      {/* Top Navy Bar */}
      <div className="top_head">
        <div className="ph-container top_head_inner">
          <div className="top_head_contacts">
            <a href={`tel:${currentLoc.emergency.replace(/\s+/g, '')}`}>
              Emergency &amp; Ambulance Helpline : {currentLoc.emergency}
            </a>
            <span className="top_head_divider" aria-hidden="true" />
            <a href={`tel:${currentLoc.appointment.replace(/\s+/g, '')}`}>
              Appointment : {currentLoc.appointment}
            </a>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="openline-top-btn"
              onClick={onOpenOpenLine}
              title="Launch OpenLine AI Voice & SIM Call Line"
            >
              <span className={`openline-live-dot ${openlineOnline ? 'live' : ''}`} />
              <i className="fa-solid fa-phone-volume" />
              <span>OpenLine AI</span>
            </button>

            <Link to="/admin" className="admin-top-btn" title="Open Hospital Admin Portal">
              <i className="fa-solid fa-shield-halved" />
              <span>Admin</span>
            </Link>

            <div className="location-dropdown" ref={locRef}>
              <button
                type="button"
                className="location-pill-btn"
                onClick={() => setLocOpen((prev) => !prev)}
                aria-expanded={locOpen}
              >
                <span>{selectedLocation === 'kolkata' ? 'Location' : currentLoc.name}</span>
                <i className="fa-solid fa-caret-down" />
              </button>
              {locOpen && (
                <div className="location-menu" role="menu">
                  {LOCATIONS.map((loc) => (
                    <button
                      key={loc.id}
                      type="button"
                      className={loc.id === selectedLocation ? 'active' : ''}
                      onClick={() => {
                        onSelectLocation(loc.id);
                        setLocOpen(false);
                      }}
                    >
                      <span>{loc.name}</span>
                      {loc.id === selectedLocation && <i className="fa-solid fa-check" />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Main White Navigation Bar */}
      <div className="bottom_head">
        <div className="ph-container bottom_head_inner">
          <Link to="/" className="ph-logo-link" aria-label="Roy Hospital Home">
            <PeerlessLogo height={38} />
          </Link>

          <ul className="nav-links">
            <li>
              <button type="button" className="nav-trigger">
                About Us <i className="fa-solid fa-caret-down nav-caret" />
              </button>
              <ul className="drop-menu">
                {ABOUT_MENU.map((item) => (
                  <li key={item.to}>
                    <Link to={item.to}>{item.label}</Link>
                  </li>
                ))}
              </ul>
            </li>

            <li>
              <button type="button" className="nav-trigger">
                Patients <i className="fa-solid fa-caret-down nav-caret" />
              </button>
              <ul className="drop-menu">
                {PATIENTS_MENU.map((item) => (
                  <li key={item.label}>
                    <Link to={item.to}>{item.label}</Link>
                  </li>
                ))}
              </ul>
            </li>

            <li className="has-mega">
              <button type="button" className="nav-trigger">
                Departments <i className="fa-solid fa-caret-down nav-caret" />
              </button>
              <div className="mega-box">
                <div className="ph-container">
                  <div className="mega-grid">
                    {DEPARTMENTS_COLUMNS.map((col, idx) => (
                      <ul key={idx} className="mega-links">
                        {col.map((dept) => (
                          <li key={dept.slug}>
                            <Link to={`/departments/${dept.slug}`}>{dept.name}</Link>
                          </li>
                        ))}
                      </ul>
                    ))}
                  </div>
                </div>
              </div>
            </li>

            <li>
              <button type="button" className="nav-trigger">
                Services <i className="fa-solid fa-caret-down nav-caret" />
              </button>
              <ul className="drop-menu">
                {SERVICES_MENU.map((srv) => (
                  <li key={srv.slug}>
                    <Link to={`/services/${srv.slug}`}>{srv.label}</Link>
                  </li>
                ))}
              </ul>
            </li>

            <li>
              <Link to="/doctors" className={location.pathname === '/doctors' ? 'active' : ''}>
                Our Doctors
              </Link>
            </li>

            <li>
              <button type="button" className="nav-trigger">
                Academics <i className="fa-solid fa-caret-down nav-caret" />
              </button>
              <ul className="drop-menu" style={{ minWidth: '280px' }}>
                {ACADEMICS_MENU.map((ac) => (
                  <li key={ac.slug}>
                    <Link to={`/academics/${ac.slug}`}>{ac.label}</Link>
                  </li>
                ))}
              </ul>
            </li>

            <li>
              <Link to="/gallery" className={location.pathname === '/gallery' ? 'active' : ''}>
                Gallery
              </Link>
            </li>

            <li>
              <Link to="/blogs" className={location.pathname.startsWith('/blogs') ? 'active' : ''}>
                Blogs
              </Link>
            </li>

            <li>
              <Link to="/contact" className={location.pathname === '/contact' ? 'active' : ''}>
                Contact Us
              </Link>
            </li>
          </ul>

          <button
            type="button"
            className="mobile-toggle-btn"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
          >
            <i className="fa-solid fa-bars" />
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <>
          <div className="mobile-drawer-backdrop" onClick={() => setMobileOpen(false)} />
          <nav className="mobile-drawer" aria-label="Mobile Navigation">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
              <PeerlessLogo height={30} />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                style={{ background: 'none', border: 'none', fontSize: 22, cursor: 'pointer', color: '#193d81' }}
              >
                <i className="fa-solid fa-xmark" />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {[
                { key: 'about', label: 'About Us', items: ABOUT_MENU.map((x) => ({ label: x.label, to: x.to })) },
                { key: 'patients', label: 'Patients', items: PATIENTS_MENU.map((x) => ({ label: x.label, to: x.to })) },
                {
                  key: 'departments',
                  label: 'Departments',
                  items: DEPARTMENTS_COLUMNS.flat().map((x) => ({ label: x.name, to: `/departments/${x.slug}` })),
                },
                {
                  key: 'services',
                  label: 'Services',
                  items: SERVICES_MENU.map((x) => ({ label: x.label, to: `/services/${x.slug}` })),
                },
                {
                  key: 'academics',
                  label: 'Academics',
                  items: ACADEMICS_MENU.map((x) => ({ label: x.label, to: `/academics/${x.slug}` })),
                },
              ].map((group) => (
                <div key={group.key} style={{ borderBottom: '1px solid #eef2fb', paddingBottom: 8 }}>
                  <button
                    type="button"
                    onClick={() => setMobileAccordion(mobileAccordion === group.key ? null : group.key)}
                    style={{
                      width: '100%',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      background: 'none',
                      border: 'none',
                      padding: '8px 4px',
                      color: '#003baa',
                      fontSize: 15,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    <span>{group.label}</span>
                    <i className={`fa-solid fa-chevron-${mobileAccordion === group.key ? 'up' : 'down'}`} />
                  </button>
                  {mobileAccordion === group.key && (
                    <div style={{ display: 'flex', flexDirection: 'column', paddingLeft: 12, gap: 4 }}>
                      {group.items.map((item) => (
                        <Link
                          key={item.to + item.label}
                          to={item.to}
                          style={{ padding: '6px 4px', fontSize: 13.5, color: '#3b4a66' }}
                        >
                          {item.label}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              ))}

              {[
                { label: 'Our Doctors', to: '/doctors' },
                { label: 'Gallery', to: '/gallery' },
                { label: 'Blogs', to: '/blogs' },
                { label: 'Contact Us', to: '/contact' },
                { label: 'Admin Portal', to: '/admin' },
              ].map((link) => (
                <Link
                  key={link.to}
                  to={link.to}
                  style={{
                    padding: '10px 4px',
                    borderBottom: '1px solid #eef2fb',
                    color: '#003baa',
                    fontSize: 15,
                    fontWeight: 600,
                  }}
                >
                  {link.label}
                </Link>
              ))}

              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenOpenLine?.();
                }}
                style={{
                  marginTop: 10,
                  padding: '10px 14px',
                  borderRadius: 8,
                  border: 'none',
                  background: '#193d81',
                  color: '#fff',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                }}
              >
                <i className="fa-solid fa-phone-volume" />
                OpenLine AI Voice Line
              </button>
            </div>
          </nav>
        </>
      )}
    </header>
  );
}
