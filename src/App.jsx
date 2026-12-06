import React, { useState, useEffect } from 'react';
import { HashRouter, Routes, Route, useLocation } from 'react-router-dom';
import { LOCATIONS } from './data/hospitalData';
import { fetchOpenLineStatus } from './data/medguardStore';
import { useGlobalScrollReveal } from './hooks/useMotion';
import Header from './components/Header';
import { Footer } from './components/ReachAndFooter';
import {
  StickyAppointmentTab,
  PixiHealthChatbot,
  EnquireNowModal,
  DoctorAndAppointmentModal,
  OpenLineModal,
  NoticeModal,
} from './components/FloatingWidgets';
import HomePage from './pages/HomePage';
import {
  DoctorsPage,
  DepartmentDetailPage,
  ServiceOrAcademicPage,
  AboutSubPage,
  InternationalPatientsPage,
  ReportsPortalPage,
  BillPaymentPage,
  BlogsPage,
  GenericPage,
} from './pages/SubPages';

function ScrollToTop() {
  const { pathname } = useLocation();
  useGlobalScrollReveal(pathname);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [pathname]);
  return null;
}

export default function App() {
  const [selectedLocation, setSelectedLocation] = useState('kolkata');
  const [enquireOpen, setEnquireOpen] = useState(false);
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const [openlineOpen, setOpenlineOpen] = useState(false);
  const [directorySpecialty, setDirectorySpecialty] = useState('All Specialities');
  const [activeDoctor, setActiveDoctor] = useState(null);
  const [activeNotice, setActiveNotice] = useState(null);
  const [gatewayStatus, setGatewayStatus] = useState({
    online: false,
    error: 'Checking gateway...',
    url: 'http://127.0.0.1:8989',
  });

  const refreshOpenLineStatus = async () => {
    try {
      const res = await fetchOpenLineStatus();
      setGatewayStatus(res);
      return res;
    } catch (err) {
      const fallback = { online: false, error: err.message, url: 'http://127.0.0.1:8989' };
      setGatewayStatus(fallback);
      return fallback;
    }
  };

  useEffect(() => {
    refreshOpenLineStatus();
  }, []);

  const locationInfo = LOCATIONS.find((l) => l.id === selectedLocation) || LOCATIONS[0];

  const handleOpenDirectory = (specialty = 'All Specialities', doctor = null) => {
    setDirectorySpecialty(specialty);
    setActiveDoctor(doctor);
    setDirectoryOpen(true);
  };

  return (
    <HashRouter>
      <ScrollToTop />
      <Header
        selectedLocation={selectedLocation}
        onSelectLocation={setSelectedLocation}
        onOpenOpenLine={() => {
          refreshOpenLineStatus();
          setOpenlineOpen(true);
        }}
        openlineOnline={gatewayStatus.online}
      />

      <Routes>
        <Route
          path="/"
          element={
            <HomePage
              locationInfo={locationInfo}
              onOpenEnquire={() => setEnquireOpen(true)}
              onViewDoctor={(doc) => handleOpenDirectory('All Specialities', doc)}
              onFindSpecialists={(deptName) => handleOpenDirectory(deptName, null)}
              onSelectNotice={(n) => setActiveNotice(n)}
            />
          }
        />
        <Route
          path="/doctors"
          element={
            <DoctorsPage
              onViewDoctor={(doc) => handleOpenDirectory('All Specialities', doc)}
              onBookDoctor={(doc) => handleOpenDirectory(doc.specialtyFilter, doc)}
            />
          }
        />
        <Route
          path="/departments/:slug"
          element={
            <DepartmentDetailPage
              onBookClick={() => handleOpenDirectory('All Specialities', null)}
              onViewDoctor={(doc) => handleOpenDirectory(doc.specialtyFilter, doc)}
            />
          }
        />
        <Route path="/services/:slug" element={<ServiceOrAcademicPage mode="services" />} />
        <Route path="/academics/:slug" element={<ServiceOrAcademicPage mode="academics" />} />
        <Route
          path="/about/:topic"
          element={<AboutSubPage onOpenEnquire={() => setEnquireOpen(true)} />}
        />
        <Route
          path="/patients/:topic"
          element={<AboutSubPage onOpenEnquire={() => setEnquireOpen(true)} />}
        />
        <Route
          path="/international-patients"
          element={
            <InternationalPatientsPage
              locationInfo={locationInfo}
              onOpenEnquire={() => setEnquireOpen(true)}
            />
          }
        />
        <Route path="/reports" element={<ReportsPortalPage />} />
        <Route path="/bill-payment" element={<BillPaymentPage />} />
        <Route
          path="/teleconsultation"
          element={
            <GenericPage
              title="Online Teleconsultation"
              subtitle="Consult securely with Roy Hospital specialists via video consultation from home."
              locationInfo={locationInfo}
              onBookClick={() => handleOpenDirectory('All Specialities', null)}
            />
          }
        />
        <Route path="/blogs" element={<BlogsPage />} />
        <Route path="/blogs/:slug" element={<BlogsPage />} />
        <Route
          path="/testimonials"
          element={
            <GenericPage
              title="Patient Testimonials"
              subtitle="Stories of recovery, gratitude, and compassionate medical care."
              locationInfo={locationInfo}
            />
          }
        />
        <Route
          path="/case-study"
          element={
            <GenericPage
              title="Case of the Week"
              subtitle="Clinical case highlights from Roy Hospital multidisciplinary teams."
              locationInfo={locationInfo}
              onBookClick={() => handleOpenDirectory('All Specialities', null)}
            />
          }
        />
        <Route
          path="/gallery"
          element={
            <GenericPage
              title="Hospital Photo Gallery"
              subtitle="Clinical suites, diagnostic technology, and patient care facilities."
              locationInfo={locationInfo}
            />
          }
        />
        <Route
          path="/contact"
          element={
            <GenericPage
              title="Contact Us"
              subtitle={`${locationInfo.fullName} — ${locationInfo.address}`}
              locationInfo={locationInfo}
            />
          }
        />
        <Route
          path="/corporate-tie-up"
          element={
            <GenericPage
              title="Corporate Tie-Ups & Empanelled TPAs"
              subtitle="Cashless mediclaim and institutional healthcare partnerships."
              locationInfo={locationInfo}
            />
          }
        />
        <Route
          path="/career"
          element={
            <GenericPage
              title="Careers at Roy Hospital"
              subtitle="Join our clinical, nursing, paramedical, and administrative teams."
              locationInfo={locationInfo}
            />
          }
        />
        <Route
          path="/appointment-request"
          element={
            <GenericPage
              title="Appointment Request"
              subtitle="Submit an OPD or specialist consultation request with our scheduling desk."
              locationInfo={locationInfo}
            />
          }
        />
        <Route
          path="/resources/:slug"
          element={
            <GenericPage
              title="Statutory Disclosures & Price Lists"
              subtitle="Bio-Medical Waste Compliance Reports, NPPA Stent Prices & Knee Implant Tariffs."
              locationInfo={locationInfo}
            />
          }
        />
        <Route
          path="*"
          element={
            <HomePage
              locationInfo={locationInfo}
              onOpenEnquire={() => setEnquireOpen(true)}
              onViewDoctor={(doc) => handleOpenDirectory('All Specialities', doc)}
              onFindSpecialists={(deptName) => handleOpenDirectory(deptName, null)}
              onSelectNotice={(n) => setActiveNotice(n)}
            />
          }
        />
      </Routes>

      <Footer locationInfo={locationInfo} onOpenOpenLine={() => setOpenlineOpen(true)} />

      <StickyAppointmentTab onBookClick={() => handleOpenDirectory('All Specialities', null)} />
      <PixiHealthChatbot
        onBookClick={() => handleOpenDirectory('All Specialities', null)}
        onOpenOpenLine={() => {
          refreshOpenLineStatus();
          setOpenlineOpen(true);
        }}
      />

      <EnquireNowModal open={enquireOpen} onClose={() => setEnquireOpen(false)} />
      <DoctorAndAppointmentModal
        open={directoryOpen}
        initialSpecialty={directorySpecialty}
        initialDoctor={activeDoctor}
        onClose={() => {
          setDirectoryOpen(false);
          setActiveDoctor(null);
        }}
      />
      <OpenLineModal
        open={openlineOpen}
        onClose={() => setOpenlineOpen(false)}
        gatewayStatus={gatewayStatus}
        onRefreshStatus={refreshOpenLineStatus}
      />
      <NoticeModal notice={activeNotice} onClose={() => setActiveNotice(null)} />
    </HashRouter>
  );
}
