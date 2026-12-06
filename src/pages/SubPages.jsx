import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ALL_DEPARTMENTS,
  CONSULTANTS,
  SERVICES_MENU,
  ACADEMICS_MENU,
  BLOGS,
  TESTIMONIALS,
  CASE_STUDY_CONTENT,
} from '../data/hospitalData';
import { EyebrowLineDot } from '../components/BrandSvg';
import { ReachOutSection } from '../components/ReachAndFooter';
import {
  fetchPatientPrescriptions,
  lookupPatientAppointments,
  submitEnquiryApi,
} from '../data/medguardStore';

function SubpageBanner({ title, subtitle, breadcrumb }) {
  return (
    <div className="subpage-hero">
      <div className="ph-container">
        <h1>{title}</h1>
        {subtitle && (
          <p style={{ margin: '0 0 12px', opacity: 0.9, maxWidth: 740, fontSize: 15.5 }}>
            {subtitle}
          </p>
        )}
        <div className="subpage-breadcrumb">
          <Link to="/">Home</Link>
          <span>/</span>
          <span>{breadcrumb || title}</span>
        </div>
      </div>
    </div>
  );
}

export function DoctorsPage({ onViewDoctor, onBookDoctor }) {
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');

  const uniqueDepts = ['ALL', ...Array.from(new Set(CONSULTANTS.map((d) => d.department)))];
  const filtered = CONSULTANTS.filter((doc) => {
    const matchDept = deptFilter === 'ALL' || doc.department === deptFilter;
    const matchQuery =
      doc.name.toLowerCase().includes(search.toLowerCase()) ||
      doc.department.toLowerCase().includes(search.toLowerCase()) ||
      doc.qualification.toLowerCase().includes(search.toLowerCase());
    return matchDept && matchQuery;
  });

  return (
    <main>
      <SubpageBanner
        title="Our Doctors & Specialists"
        subtitle="Consult Eastern India's trusted panel of senior consultants across 30+ medical and surgical specialties at Roy Hospital."
        breadcrumb="Our Doctors"
      />
      <section style={{ padding: '48px 0 70px', background: '#f5f8ff' }}>
        <div className="ph-container">
          {/* Search & Department Filter Bar */}
          <div
            style={{
              background: '#fff',
              padding: 20,
              borderRadius: 12,
              boxShadow: '0 6px 20px rgba(25,61,129,0.06)',
              display: 'grid',
              gridTemplateColumns: '1.5fr 1fr',
              gap: 16,
              marginBottom: 34,
            }}
          >
            <input
              type="text"
              className="ph-input"
              style={{ marginBottom: 0 }}
              placeholder="Search doctor by name, qualification or specialty..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              className="ph-input"
              style={{ marginBottom: 0 }}
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
            >
              {uniqueDepts.map((dept) => (
                <option key={dept} value={dept}>
                  {dept === 'ALL' ? 'All Specialties' : dept}
                </option>
              ))}
            </select>
          </div>

          <div className="consultants-grid" style={{ gap: 28 }}>
            {filtered.map((doc) => (
              <div
                key={doc.id}
                className="consultant-card"
                style={{
                  background: '#fff',
                  padding: '28px 20px',
                  borderRadius: 14,
                  boxShadow: '0 8px 24px rgba(25,61,129,0.07)',
                }}
              >
                <div className="consultant-avatar" style={{ width: 185, height: 185 }}>
                  <img src={doc.image} alt={doc.name} />
                </div>
                <h4>{doc.name}</h4>
                <div className="consultant-specialty">{doc.department}</div>
                <div style={{ fontSize: 12.5, color: '#555', marginBottom: 14 }}>{doc.schedule}</div>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button
                    type="button"
                    className="btn2"
                    style={{ padding: '8px 18px', fontSize: 13.5 }}
                    onClick={() => onViewDoctor(doc)}
                  >
                    Profile
                  </button>
                  <button
                    type="button"
                    className="btn1"
                    style={{ padding: '8px 18px', fontSize: 13.5 }}
                    onClick={() => onBookDoctor(doc)}
                  >
                    Book OPD
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}

export function DepartmentDetailPage({ onBookClick, onViewDoctor }) {
  const { slug } = useParams();
  const dept = ALL_DEPARTMENTS.find((d) => d.slug === slug) || ALL_DEPARTMENTS[0];
  const deptDoctors = CONSULTANTS.filter((c) => c.departmentSlug === dept.slug);

  return (
    <main>
      <SubpageBanner
        title={dept.name}
        subtitle={dept.summary}
        breadcrumb={`Departments / ${dept.name}`}
      />
      <section style={{ padding: '54px 0' }}>
        <div className="ph-container">
          <div style={{ display: 'grid', gridTemplateColumns: '1.6fr 1fr', gap: 32, alignItems: 'start' }}>
            <div>
              <div className="ph-eyebrow-wrap">
                <span className="ph-eyebrow">Centre of Excellence</span>
                <EyebrowLineDot />
              </div>
              <h2 className="ph-section-title">About Department of {dept.name}</h2>
              <p style={{ lineHeight: 1.7, marginBottom: 18 }}>{dept.summary}</p>
              <div style={{ display: 'grid', gap: 12, marginBottom: 28 }}>
                {dept.highlights.map((h) => (
                  <div
                    key={h}
                    style={{
                      background: '#e4edff',
                      padding: '14px 18px',
                      borderRadius: 10,
                      color: '#193d81',
                      fontWeight: 600,
                      fontSize: 14.5,
                    }}
                  >
                    <i className="fa-solid fa-circle-check" style={{ color: '#b90808', marginRight: 10 }} />
                    {h}
                  </div>
                ))}
              </div>

              {deptDoctors.length > 0 && (
                <div>
                  <h3 style={{ fontSize: 28, color: '#193d81', marginBottom: 16 }}>
                    Specialists in {dept.name}
                  </h3>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 20 }}>
                    {deptDoctors.map((doc) => (
                      <div
                        key={doc.id}
                        style={{
                          background: '#f5f8ff',
                          padding: 18,
                          borderRadius: 12,
                          textAlign: 'center',
                        }}
                      >
                        <img
                          src={doc.image}
                          alt={doc.name}
                          style={{ width: 110, height: 110, borderRadius: '50%', margin: '0 auto 12px', objectFit: 'cover' }}
                        />
                        <h4 style={{ color: '#193d81', fontSize: 19 }}>{doc.name}</h4>
                        <p style={{ fontSize: 13, margin: '4px 0 14px' }}>{doc.qualification}</p>
                        <button type="button" className="btn2" style={{ padding: '7px 20px' }} onClick={() => onViewDoctor(doc)}>
                          View Details
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <aside style={{ background: '#fff6e0', padding: 26, borderRadius: 14 }}>
              <h3 style={{ fontSize: 26, color: '#193d81', marginBottom: 12 }}>OPD Information</h3>
              <p style={{ fontSize: 14, marginBottom: 8 }}><strong>Timings:</strong> {dept.opdTimings}</p>
              <p style={{ fontSize: 14, marginBottom: 8 }}><strong>Location:</strong> {dept.floorLocation}</p>
              <p style={{ fontSize: 14, marginBottom: 18 }}><strong>Appointment Desk:</strong> 033 2450 8800</p>
              <button type="button" className="btn1" style={{ width: '100%' }} onClick={onBookClick}>
                Book Appointment
              </button>
            </aside>
          </div>
        </div>
      </section>
    </main>
  );
}

export function ServiceOrAcademicPage({ mode }) {
  const { slug } = useParams();
  const list = mode === 'academics' ? ACADEMICS_MENU : SERVICES_MENU;
  const current = list.find((item) => item.slug === slug) || list[0];

  return (
    <main>
      <SubpageBanner
        title={current.label}
        subtitle={current.desc}
        breadcrumb={`${mode === 'academics' ? 'Academics' : 'Services'} / ${current.label}`}
      />
      <section style={{ padding: '54px 0' }}>
        <div className="ph-container">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 22 }}>
            {list.map((item) => (
              <Link
                key={item.slug}
                to={`/${mode}/${item.slug}`}
                style={{
                  background: item.slug === current.slug ? '#e4edff' : '#fff',
                  border: item.slug === current.slug ? '2px solid #193d81' : '1px solid #e2e8f6',
                  borderRadius: 12,
                  padding: 22,
                }}
              >
                <h4 style={{ fontSize: 22, color: '#193d81', marginBottom: 8 }}>{item.label}</h4>
                <p style={{ fontSize: 14, margin: 0, lineHeight: 1.55 }}>{item.desc}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}

export function AboutSubPage({ onOpenEnquire }) {
  const { topic } = useParams();
  const titleMap = {
    overview: 'Company Overview',
    'mission-vision': 'Mission & Vision',
    'board-of-directors': 'Board of Directors',
    'csr-policy': 'CSR Policy & Governance',
    'remuneration-policy': 'Remuneration Policy',
    'roy-group': 'The Roy Healthcare Group Legacy',
    'patient-guide': 'Patient & Visitor Guide',
  };
  const pageTitle = titleMap[topic] || 'About Roy Hospital';

  return (
    <main>
      <SubpageBanner
        title={pageTitle}
        subtitle="666 Bed Multi-Specialty Corporate Hospital in Kolkata — Over 33 Years of Ethical Healthcare Excellence."
        breadcrumb={pageTitle}
      />
      <section style={{ padding: '56px 0' }}>
        <div className="ph-container">
          <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 36, alignItems: 'center' }}>
            <div>
              <div className="ph-eyebrow-wrap">
                <span className="ph-eyebrow">Roy Heritage</span>
                <EyebrowLineDot />
              </div>
              <h2 className="ph-section-title">33 Years of Experience in Serving Mankind</h2>
              <p style={{ lineHeight: 1.7, marginBottom: 14 }}>
                Built around selfless, single-minded, and sustainable clinical care with ethical
                practice, Roy Hospital &amp; Medical Research Centre stands as a flagship
                multi-specialty healthcare destination in Eastern India.
              </p>
              <p style={{ lineHeight: 1.7, marginBottom: 22 }}>
                Accredited for stringent patient safety and diagnostic accuracy (NABH &amp; NABL),
                our campus brings together 30+ clinical departments, advanced radiation oncology
                (TrueBeam SVC), PET-CT with TOF technology, 14 modular OTs, and round-the-clock
                emergency &amp; trauma units.
              </p>
              <button type="button" className="btn1" onClick={onOpenEnquire}>
                Contact Administration
              </button>
            </div>
            <img
              src="/images/about-doctor-patient.jpg"
              alt="Roy Hospital Campus"
              style={{ borderRadius: 16, width: '100%', boxShadow: '0 10px 30px rgba(25,61,129,0.12)' }}
            />
          </div>
        </div>
      </section>
    </main>
  );
}

export function InternationalPatientsPage({ locationInfo, onOpenEnquire }) {
  return (
    <main>
      <SubpageBanner
        title="International Patient Services"
        subtitle="Dedicated cross-border patient concierge, visa assistance, airport transfers, and tailored care packages."
        breadcrumb="International Patients"
      />
      <section style={{ padding: '54px 0' }}>
        <div className="ph-container">
          <div className="intl-features-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
            {[
              { icon: 'fa-clipboard-check', label: 'Health Check-up Packages' },
              { icon: 'fa-car-side', label: 'Airport Pick Up & Drop' },
              { icon: 'fa-passport', label: 'Visa & Travel Desk' },
              { icon: 'fa-user-tie', label: 'Relationship Managers' },
            ].map((item) => (
              <div key={item.label} className="intl-feature-card">
                <div className="intl-feature-icon"><i className={`fa-solid ${item.icon}`} /></div>
                <h4>{item.label}</h4>
              </div>
            ))}
          </div>
          <div className="intl-helpdesk-strip" style={{ marginTop: 28, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
            <div>
              <h5>International Helpdesk ({locationInfo.intlPhone})</h5>
              <p>Email: {locationInfo.intlEmail} • WhatsApp Support 9am – 6pm IST</p>
            </div>
            <button type="button" className="btn1" onClick={onOpenEnquire}>Enquire Now</button>
          </div>
        </div>
      </section>
    </main>
  );
}

export function ReportsPortalPage() {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState('');
  const [prescriptions, setPrescriptions] = useState([]);
  const [appointments, setAppointments] = useState([]);

  const handleLookup = async (e) => {
    e.preventDefault();
    const cleaned = query.trim();
    if (!cleaned) return;
    setLoading(true);
    setError('');
    setSearched(false);
    try {
      const [rxList, apptList] = await Promise.all([
        fetchPatientPrescriptions(cleaned).catch(() => []),
        lookupPatientAppointments(cleaned).catch(() => []),
      ]);
      setPrescriptions(rxList || []);
      setAppointments(apptList || []);
      setSearched(true);
    } catch (err) {
      setError(err.message || 'Unable to query clinical records right now.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main>
      <SubpageBanner
        title="Investigation & Prescription Records"
        subtitle="Look up real digital prescriptions and OPD consultation records issued by Roy Hospital doctors."
        breadcrumb="Reports & Rx Portal"
      />
      <section style={{ padding: '54px 0', background: '#f5f8ff' }}>
        <div className="ph-container" style={{ maxWidth: 680 }}>
          <form
            onSubmit={handleLookup}
            style={{ background: '#fff', padding: 30, borderRadius: 14, boxShadow: '0 8px 24px rgba(25,61,129,0.08)' }}
          >
            <h3 style={{ fontSize: 28, color: '#193d81', marginBottom: 10 }}>Live Patient Record Lookup</h3>
            <p style={{ fontSize: 13.5, color: '#5b6782', marginTop: 0, marginBottom: 16 }}>
              Enter your registered 10-digit Phone Number, Booking Token (e.g. RH-1001), or Patient Full Name to
              retrieve real records stored in Roy Hospital&apos;s backend.
            </p>
            <input
              type="text"
              className="ph-input"
              placeholder="Phone Number, Token (RH-...), or Patient Full Name"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              required
            />
            {error && (
              <p style={{ color: '#c62828', fontSize: 13, margin: '4px 0 10px' }}>{error}</p>
            )}
            <button type="submit" className="btn1" style={{ width: '100%' }} disabled={loading}>
              {loading ? 'Searching Hospital Database...' : 'Fetch Live Records'}
            </button>

            {searched && (
              <div style={{ marginTop: 22 }}>
                {prescriptions.length === 0 && appointments.length === 0 ? (
                  <div style={{ background: '#fff7e6', border: '1px solid #ffe0a3', padding: 18, borderRadius: 10, color: '#6b4700', fontSize: 13.5 }}>
                    No clinical records or prescriptions found for <strong>&ldquo;{query}&rdquo;</strong>.
                    Book an appointment or check back after your Roy Hospital consultant issues your digital prescription.
                  </div>
                ) : (
                  <div style={{ display: 'grid', gap: 14 }}>
                    {prescriptions.length > 0 && (
                      <div style={{ background: '#e4edff', padding: 18, borderRadius: 10 }}>
                        <h4 style={{ color: '#193d81', fontSize: 18, margin: '0 0 10px' }}>
                          Digital Prescriptions ({prescriptions.length})
                        </h4>
                        {prescriptions.map((rx) => (
                          <div key={rx.id} style={{ background: '#fff', padding: 12, borderRadius: 8, marginBottom: 8, fontSize: 13.5 }}>
                            <div><strong>{rx.patientName}</strong> · Rx #{rx.id}</div>
                            <div style={{ color: '#475569', marginTop: 4 }}>
                              {rx.doctorName || 'Consultant'} · {rx.diagnosis || 'General Consultation'}
                            </div>
                            <div style={{ color: '#0f172a', marginTop: 6 }}>
                              {Array.isArray(rx.medicines) ? (
                                <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>
                                  {rx.medicines.map((m, idx) => (
                                    <li key={idx}>
                                      {typeof m === 'string'
                                        ? m
                                        : `${m.name} — ${m.dosage}${m.duration ? ` · ${m.duration}` : ''}${m.instructions ? ` (${m.instructions})` : ''}`}
                                    </li>
                                  ))}
                                </ul>
                              ) : (
                                String(rx.medicines || '')
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    {appointments.length > 0 && (
                      <div style={{ background: '#eef7f1', padding: 18, borderRadius: 10 }}>
                        <h4 style={{ color: '#14532d', fontSize: 18, margin: '0 0 10px' }}>
                          OPD Consultation Records ({appointments.length})
                        </h4>
                        {appointments.map((appt) => (
                          <div key={appt.id} style={{ background: '#fff', padding: 12, borderRadius: 8, marginBottom: 8, fontSize: 13.5 }}>
                            <div>
                              <strong>{appt.token || `#${appt.id}`}</strong> · {appt.doctorName} ({appt.department})
                            </div>
                            <div style={{ color: '#475569', marginTop: 4 }}>
                              {appt.date} at {appt.slot || appt.timeSlot || 'Scheduled'} · Status: <strong>{appt.status}</strong>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </form>
        </div>
      </section>
    </main>
  );
}

export function BillPaymentPage() {
  const [patientName, setPatientName] = useState('');
  const [phone, setPhone] = useState('');
  const [billRef, setBillRef] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [ticket, setTicket] = useState(null);
  const [matchedAppts, setMatchedAppts] = useState([]);

  const handleBillingLookup = async (e) => {
    e.preventDefault();
    if (!patientName.trim() || !phone.trim()) return;
    setSubmitting(true);
    setError('');
    try {
      const [appts, enq] = await Promise.all([
        lookupPatientAppointments(phone.trim()).catch(() => []),
        submitEnquiryApi({
          name: patientName.trim(),
          phone: phone.trim(),
          subject: `Billing Desk Request (${billRef.trim() || 'OPD/IPD Account'})`,
          message: `Requested live invoice & balance verification for reference: ${billRef.trim() || 'N/A'}`,
          type: 'Billing Enquiry',
        }),
      ]);
      setMatchedAppts(appts || []);
      setTicket(enq.enquiry);
    } catch (err) {
      setError(err.message || 'Unable to contact billing coordination desk.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main>
      <SubpageBanner
        title="Online Bill Enquiry & Billing Desk"
        subtitle="Look up active OPD consultation bookings and send verified billing requests directly to Roy Hospital Admin."
        breadcrumb="Bill Enquiry & Payment"
      />
      <section style={{ padding: '54px 0', background: '#f5f8ff' }}>
        <div className="ph-container" style={{ maxWidth: 640 }}>
          <form
            onSubmit={handleBillingLookup}
            style={{ background: '#fff', padding: 30, borderRadius: 14, boxShadow: '0 8px 24px rgba(25,61,129,0.08)' }}
          >
            <h3 style={{ fontSize: 28, color: '#193d81', marginBottom: 16 }}>Live Billing Desk Request</h3>
            <input
              type="text"
              className="ph-input"
              placeholder="Patient Full Name"
              value={patientName}
              onChange={(e) => setPatientName(e.target.value)}
              required
            />
            <input
              type="tel"
              className="ph-input"
              placeholder="Registered Phone Number"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
            />
            <input
              type="text"
              className="ph-input"
              placeholder="IPD / OPD Bill or Booking Token (e.g. RH-1001)"
              value={billRef}
              onChange={(e) => setBillRef(e.target.value)}
            />
            {error && <p style={{ color: '#c62828', fontSize: 13, margin: '4px 0 10px' }}>{error}</p>}
            <button type="submit" className="btn2" style={{ width: '100%' }} disabled={submitting}>
              {submitting ? 'Submitting Billing Request...' : 'Lookup Bookings & Send Billing Request'}
            </button>
            {ticket && (
              <div style={{ marginTop: 20, background: '#fff6e0', padding: 16, borderRadius: 10, fontSize: 14 }}>
                <strong style={{ color: '#193d81' }}>
                  Billing Request #{ticket.id} Logged for {ticket.name}
                </strong>
                <p style={{ margin: '6px 0 0' }}>
                  Recorded live in Roy Hospital Admin Desk. Matching OPD bookings found: <strong>{matchedAppts.length}</strong>.
                </p>
              </div>
            )}
          </form>
        </div>
      </section>
    </main>
  );
}

export function BlogsPage() {
  const { slug } = useParams();
  const activePost = slug ? BLOGS.find((b) => b.slug === slug) : null;

  if (activePost) {
    return (
      <main>
        <SubpageBanner title={activePost.title} subtitle={`${activePost.date} • ${activePost.author}`} breadcrumb="Blog Article" />
        <section style={{ padding: '50px 0' }}>
          <div className="ph-container" style={{ maxWidth: 860 }}>
            <img
              src={activePost.image}
              alt={activePost.title}
              style={{ width: '100%', borderRadius: 16, marginBottom: 26, maxHeight: 420, objectFit: 'cover' }}
            />
            <div style={{ display: 'grid', gap: 16, fontSize: 16, lineHeight: 1.75 }}>
              {activePost.body.map((para, i) => (
                <p key={i} style={{ margin: 0 }}>{para}</p>
              ))}
            </div>
            <div style={{ marginTop: 32 }}>
              <Link to="/blogs" className="btn1">← Back to All Blogs</Link>
            </div>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main>
      <SubpageBanner title="Health Blogs & Patient Education" subtitle="Evidence-based health insights authored by Roy Hospital specialists." breadcrumb="Blogs" />
      <section style={{ padding: '54px 0' }}>
        <div className="ph-container">
          <div className="blogs-grid">
            {BLOGS.map((post) => (
              <article key={post.slug} className="blog-card">
                <Link to={`/blogs/${post.slug}`} className="blog-thumb">
                  <img src={post.image} alt={post.title} />
                </Link>
                <div className="blog-meta">
                  <span><i className="fa-regular fa-clock" /> {post.date}</span>
                  <span><i className="fa-regular fa-folder" /> {post.category}</span>
                </div>
                <h3><Link to={`/blogs/${post.slug}`}>{post.title}</Link></h3>
                <p className="blog-excerpt">{post.excerpt}</p>
                <div><Link to={`/blogs/${post.slug}`} className="btn2">Read More</Link></div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}

export function GenericPage({ title, subtitle, locationInfo, onBookClick }) {
  return (
    <main>
      <SubpageBanner title={title} subtitle={subtitle} breadcrumb={title} />
      {title === 'Patient Testimonials' && (
        <section style={{ padding: '54px 0' }}>
          <div className="ph-container">
            <div className="testimonial-cards-pair" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))' }}>
              {TESTIMONIALS.map((item) => (
                <div key={item.id} className="testimonial-card">
                  <div className="testimonial-card-body">
                    <div className="testimonial-quote-mark">&ldquo;</div>
                    <p>{item.quote}</p>
                  </div>
                  <div className="testimonial-card-footer">
                    <h5>{item.author}</h5>
                    <span>{item.role}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
      {title === 'Case of the Week' && (
        <section style={{ padding: '54px 0' }}>
          <div className="ph-container" style={{ maxWidth: 880 }}>
            <h2 className="ph-section-title">{CASE_STUDY_CONTENT.title}</h2>
            <p style={{ lineHeight: 1.7, marginBottom: 18 }}>{CASE_STUDY_CONTENT.summary}</p>
            <div style={{ display: 'grid', gap: 10, marginBottom: 24 }}>
              {CASE_STUDY_CONTENT.highlights.map((h) => (
                <div key={h} style={{ background: '#e4edff', padding: '12px 16px', borderRadius: 8, color: '#193d81', fontWeight: 600 }}>
                  ✓ {h}
                </div>
              ))}
            </div>
            <button type="button" className="btn1" onClick={onBookClick}>Consult Head &amp; Neck Oncology</button>
          </div>
        </section>
      )}
      {title === 'Hospital Photo Gallery' && (
        <section style={{ padding: '54px 0' }}>
          <div className="ph-container">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 20 }}>
              {[
                { img: '/images/hero-oncology.jpg', cap: 'Radiation Oncology — TrueBeam SVC Platform' },
                { img: '/images/hero-petct.jpg', cap: 'PET-CT Diagnostic Imaging Suite' },
                { img: '/images/hero-doctors-team.jpg', cap: 'Senior Clinical Team' },
                { img: '/images/about-doctor-patient.jpg', cap: 'Campus Patient Garden & Care' },
                { img: '/images/intl-1.jpg', cap: 'Paediatric & International Outpatient Suite' },
                { img: '/images/blog-screening.jpg', cap: 'Preventive Oncology Counselling' },
              ].map((g) => (
                <div key={g.cap} style={{ borderRadius: 12, overflow: 'hidden', boxShadow: '0 6px 20px rgba(25,61,129,0.08)' }}>
                  <img src={g.img} alt={g.cap} style={{ width: '100%', height: 220, objectFit: 'cover' }} />
                  <div style={{ padding: '12px 16px', fontWeight: 600, color: '#193d81', background: '#fff' }}>{g.cap}</div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
      {locationInfo && <ReachOutSection locationInfo={locationInfo} />}
    </main>
  );
}
