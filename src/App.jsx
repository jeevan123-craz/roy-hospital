import React, { useState, useEffect } from 'react';
import { HashRouter, Routes, Route, useLocation } from 'react-router-dom';
import { LOCATIONS } from './data/hospitalData';
import {
  loadMedguardState,
  saveMedguardState,
  probeOpenLineGateway,
  triggerOpenLineOutboundCall,
} from './data/medguardStore';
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
import AdminPage from './pages/AdminPage';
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

  const [medguardState, setMedguardState] = useState(() => loadMedguardState());
  const [gatewayStatus, setGatewayStatus] = useState({
    online: false,
    mode: 'simulation',
    device: { name: 'Nothing Phone (2a)', carrier: 'JIO 4G', battery: 98, audio: '16 kHz PCM · Live AI' },
  });

  useEffect(() => {
    saveMedguardState(medguardState);
  }, [medguardState]);

  const handleProbeGateway = async () => {
    const res = await probeOpenLineGateway(medguardState.openlineUrl, medguardState.openlineApiKey);
    setGatewayStatus(res);
    return res;
  };

  useEffect(() => {
    handleProbeGateway();
  }, []);

  const locationInfo = LOCATIONS.find((l) => l.id === selectedLocation) || LOCATIONS[0];

  const handleOpenDirectory = (specialty = 'All Specialities', doctor = null) => {
    setDirectorySpecialty(specialty);
    setActiveDoctor(doctor);
    setDirectoryOpen(true);
  };

  const handleAddAppointment = ({
    doctor,
    date,
    slot,
    patientName,
    phone,
    email,
    reason,
    consultType,
    source = 'Web OPD',
  }) => {
    const booking = {
      id: `RH-${Math.floor(100000 + Math.random() * 900000)}`,
      doctorId: doctor.id,
      doctorName: doctor.name,
      department: doctor.department,
      date,
      slot,
      consultType,
      patientName,
      phone,
      email,
      reason: reason || `${doctor.specialtyFilter} OPD Consultation`,
      source,
      status: 'Confirmed',
      createdAt: new Date().toISOString(),
    };
    const newLog = {
      id: `log-${Date.now()}`,
      source: source === 'AI Receptionist' ? 'AI Receptionist' : 'Patient Portal',
      type: source === 'AI Receptionist' ? 'ai' : 'user',
      title: `New Booking #${booking.id}`,
      message: `${patientName} booked ${doctor.name} on ${date} at ${slot} (${consultType}).`,
      timestamp: new Date().toISOString(),
    };
    setMedguardState((prev) => ({
      ...prev,
      bookings: [booking, ...prev.bookings],
      logs: [newLog, ...prev.logs],
    }));
    return booking;
  };

  const handleCancelAppointment = (id) => {
    setMedguardState((prev) => ({
      ...prev,
      bookings: prev.bookings.map((b) => (b.id === id ? { ...b, status: 'Cancelled' } : b)),
      logs: [
        {
          id: `log-${Date.now()}`,
          source: 'Admin Portal',
          type: 'user',
          title: 'Appointment Cancelled',
          message: `Cancelled appointment reference #${id}.`,
          timestamp: new Date().toISOString(),
        },
        ...prev.logs,
      ],
    }));
  };

  const handlePlaceOpenLineCall = async ({ patientName, phone, reason }) => {
    const callRes = await triggerOpenLineOutboundCall({
      patientName,
      phone,
      reason,
      openlineUrl: medguardState.openlineUrl,
      apiKey: medguardState.openlineApiKey,
    });
    const newCall = {
      id: callRes.callId,
      patientName,
      phone: callRes.dialPhone || phone,
      callType: `${reason} · OpenLine AI`,
      timestamp: new Date().toISOString(),
      status: callRes.live ? 'Live SIM Active' : 'Completed (34s)',
      provider: callRes.provider,
      transcript: `Roy AI: Hello ${patientName}, calling from Roy Hospital OpenLine regarding: ${reason}.`,
    };
    const newLog = {
      id: `log-call-${Date.now()}`,
      source: 'OpenLine',
      type: 'calls',
      title: 'Outbound OpenLine AI Call',
      message: `Called ${patientName} (${newCall.phone}) via ${callRes.provider}.`,
      timestamp: new Date().toISOString(),
    };
    setMedguardState((prev) => ({
      ...prev,
      calls: [newCall, ...prev.calls],
      logs: [newLog, ...prev.logs],
    }));
    return callRes;
  };

  const handleSavePrescription = (rxData) => {
    const newRx = {
      id: `RX-2026-${Math.floor(200 + Math.random() * 800)}`,
      date: new Date().toISOString().slice(0, 10),
      createdAt: new Date().toISOString(),
      ...rxData,
    };
    const newLog = {
      id: `log-rx-${Date.now()}`,
      source: 'Doctor Desk',
      type: 'rx',
      title: `Digital Rx Published (#${newRx.id})`,
      message: `Issued prescription for ${rxData.patientName} (${rxData.diagnosis}).`,
      timestamp: new Date().toISOString(),
    };
    setMedguardState((prev) => ({
      ...prev,
      prescriptions: [newRx, ...prev.prescriptions],
      logs: [newLog, ...prev.logs],
    }));
  };

  return (
    <HashRouter>
      <ScrollToTop />
      <Header
        selectedLocation={selectedLocation}
        onSelectLocation={setSelectedLocation}
        onOpenOpenLine={() => setOpenlineOpen(true)}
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
          path="/admin"
          element={
            <AdminPage
              medguardState={medguardState}
              gatewayStatus={gatewayStatus}
              onProbeGateway={handleProbeGateway}
              onUpdateGatewayConfig={({ openlineUrl, openlineApiKey }) =>
                setMedguardState((prev) => ({ ...prev, openlineUrl, openlineApiKey }))
              }
              onPlaceOpenLineCall={handlePlaceOpenLineCall}
              onCancelAppointment={handleCancelAppointment}
              onSavePrescription={handleSavePrescription}
              onOpenBookingDirectory={() => handleOpenDirectory('All Specialities', null)}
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
        onOpenOpenLine={() => setOpenlineOpen(true)}
        onQuickBook={handleAddAppointment}
      />

      <EnquireNowModal open={enquireOpen} onClose={() => setEnquireOpen(false)} />
      <DoctorAndAppointmentModal
        open={directoryOpen}
        initialSpecialty={directorySpecialty}
        initialDoctor={activeDoctor}
        appointments={medguardState.bookings}
        prescriptions={medguardState.prescriptions}
        onAddAppointment={handleAddAppointment}
        onCancelAppointment={handleCancelAppointment}
        onTriggerOpenLineCall={handlePlaceOpenLineCall}
        onClose={() => {
          setDirectoryOpen(false);
          setActiveDoctor(null);
        }}
      />
      <OpenLineModal
        open={openlineOpen}
        onClose={() => setOpenlineOpen(false)}
        gatewayStatus={gatewayStatus}
        onPlaceCall={handlePlaceOpenLineCall}
        recentCalls={medguardState.calls}
      />
      <NoticeModal notice={activeNotice} onClose={() => setActiveNotice(null)} />
    </HashRouter>
  );
}
