import { render } from '@testing-library/react';
import { expect, it } from 'vitest';
import { statusMeta } from '../../utils/statusMeta.js';
import { StatusBadge } from './Badge.jsx';

it.each(Object.keys(statusMeta))('shows a word and an icon for %s', (status) => {
  const { container } = render(<StatusBadge status={status} />);
  expect(container.textContent).toBe(statusMeta[status].label);
  expect(container.querySelector('svg')).not.toBeNull();
});
