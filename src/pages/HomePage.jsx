import React from 'react';
import HeroCarousel from '../components/HeroCarousel';
import UpdatesMarquee from '../components/UpdatesMarquee';
import SimpleProcessSection from '../components/SimpleProcessSection';
import AboutSection from '../components/AboutSection';
import PatientServicesSection from '../components/PatientServicesSection';
import InternationalSection from '../components/InternationalSection';
import ConsultantsCarousel from '../components/ConsultantsCarousel';
import DepartmentsSection from '../components/DepartmentsSection';
import CaseAndBannerSection from '../components/CaseAndBannerSection';
import TestimonialsAndBlogs from '../components/TestimonialsAndBlogs';
import { ReachOutSection } from '../components/ReachAndFooter';

export default function HomePage({
  locationInfo,
  onOpenEnquire,
  onViewDoctor,
  onFindSpecialists,
  onSelectNotice,
}) {
  return (
    <main>
      <HeroCarousel />
      <UpdatesMarquee onSelectNotice={onSelectNotice} />
      <SimpleProcessSection locationInfo={locationInfo} onOpenEnquire={onOpenEnquire} />
      <AboutSection />
      <PatientServicesSection />
      <InternationalSection locationInfo={locationInfo} />
      <ConsultantsCarousel onViewDoctor={onViewDoctor} />
      <DepartmentsSection onFindSpecialists={onFindSpecialists} />
      <CaseAndBannerSection />
      <TestimonialsAndBlogs />
      <ReachOutSection locationInfo={locationInfo} />
    </main>
  );
}
