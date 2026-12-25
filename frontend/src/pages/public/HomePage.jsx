import { Navigate } from 'react-router';
import { homeOf, useAuth } from '../../context/auth.js';
import { usePageMeta } from '../../hooks/usePageMeta.js';
import { RegisterSection } from '../auth/RegisterSection.jsx';
import {
  FinalCall,
  NumbersBand,
  PeopleRow,
  Questions,
  RoleCards,
  WelcomeBack,
} from './home/ClosingSections.jsx';
import {
  DetailColumns,
  FactTiles,
  FeatureTiles,
  ShopSection,
  StepsBand,
} from './home/FeatureSections.jsx';
import { HeroSection } from './home/HeroSection.jsx';

export function HomePage() {
  const { user } = useAuth();
  usePageMeta(
    'PrintX: campus printing without the wait',
    'Upload your file, see the exact price and follow the queue from your phone. Collect your campus printout with a QR code.',
  );
  if (user) return <Navigate to={homeOf(user)} replace />;
  return (
    <>
      <HeroSection />
      <FeatureTiles />
      <FactTiles />
      <StepsBand />
      <DetailColumns />
      <ShopSection />
      <PeopleRow />
      <RoleCards />
      <NumbersBand />
      <Questions />
      <WelcomeBack />
      <RegisterSection heading="h2" />
      <FinalCall />
    </>
  );
}
