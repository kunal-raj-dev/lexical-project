import React from 'react';
import { Hero } from './Hero';
import { ProblemSection } from './ProblemSection';
import { Architecture } from './Architecture';
import { FeaturesSection } from './FeaturesSection';
import { TrustSection } from './TrustSection';
import { CTASection } from './CTASection';

interface HomePageProps {
  onNavigate: (path: string) => void;
}

export const HomePage: React.FC<HomePageProps> = ({ onNavigate }) => {
  return (
    <div className="space-y-0">
      <Hero onNavigate={onNavigate} />
      <ProblemSection />
      <Architecture />
      <FeaturesSection />
      <TrustSection />
      <CTASection onNavigate={onNavigate} />
    </div>
  );
};
