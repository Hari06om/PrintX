import { PublicFrame } from '../../components/layout/PublicLayout.jsx';
import { usePageMeta } from '../../hooks/usePageMeta.js';
import { RegisterSection } from './RegisterSection.jsx';

export function RegisterPage() {
  usePageMeta(
    'Create a student account',
    'Create a free PrintX account and order campus printouts from your phone.',
  );
  return (
    <PublicFrame>
      <RegisterSection heading="h1" />
    </PublicFrame>
  );
}
