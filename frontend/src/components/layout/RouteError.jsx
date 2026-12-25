import { ErrorState } from '../ui/States.jsx';

/** Also catches a page file that is gone because a new version was deployed. */
export function RouteError() {
  return (
    <ErrorState
      error={{ message: 'This page could not be shown. Load it again.' }}
      onRetry={() => window.location.reload()}
    />
  );
}
