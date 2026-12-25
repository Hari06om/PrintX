import { Link } from 'react-router';
import { countEvent } from '../../utils/countEvent.js';
import { ArrowLink } from '../ui/ArrowLink.jsx';

/** The one thing we ask a visitor to do, worded the same everywhere. */
export const SIGN_UP_LABEL = 'Create a free account';

/** The main button of the public pages. `plain` makes it an ordinary link, for menus and text. */
export function SignUpLink({ plain = false, onClick, ...props }) {
  const Base = plain ? Link : ArrowLink;
  const click = () => {
    countEvent('signup_click');
    onClick?.();
  };
  return (
    <Base to="/register" onClick={click} {...props}>
      {SIGN_UP_LABEL}
    </Base>
  );
}
