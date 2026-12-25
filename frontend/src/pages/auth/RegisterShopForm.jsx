import { MapPin, Store, UserRound } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { Button } from '../../components/ui/Button.jsx';
import { EmailInput } from '../../components/ui/EmailInput.jsx';
import { Input } from '../../components/ui/Field.jsx';
import { PasswordInput } from '../../components/ui/PasswordInput.jsx';
import { useServerErrors } from '../../hooks/useServerErrors.js';
import { api } from '../../services/api.js';
import { rupeesToPaise } from '../../utils/format.js';
import { emailRules, rateRules, textRules } from '../../utils/rules.js';
import { nameRules, newPasswordRules } from './rules.js';
import { Agreement, BotTrap } from './SignUpParts.jsx';
import { useBotCheck } from './useBotCheck.jsx';

const FIELDS = ['name', 'email', 'password', 'shopName', 'location'];
const EMPTY = { name: '', email: '', password: '', shopName: '', location: '', bw: '', color: '' };

/** Asks the campus admin to add a shop. The account works only after they approve it. */
export function RegisterShopForm() {
  const [sentTo, setSentTo] = useState(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: EMPTY });
  const showErrors = useServerErrors(setError, FIELDS);
  const botCheck = useBotCheck();

  const submit = async ({ bw, color, ...values }) => {
    if (!botCheck.passed()) return;
    const pricing = { bwPerPagePaise: rupeesToPaise(bw), colorPerPagePaise: rupeesToPaise(color) };
    try {
      const body = botCheck.sign({ ...values, pricing });
      await api('/auth/register-shop', { method: 'POST', body });
      setSentTo(values.email.trim());
    } catch (err) {
      botCheck.renew();
      if (['EMAIL_TAKEN', 'REQUEST_PENDING'].includes(err.code)) {
        setError('email', { message: err.message }, { shouldFocus: true });
      } else showErrors(err);
    }
  };

  if (sentTo) return <RequestSent email={sentTo} />;
  return (
    <form
      onSubmit={handleSubmit(submit)}
      onFocus={botCheck.start}
      noValidate
      className="grid gap-4"
    >
      <h2 className="text-title font-bold text-ink">Your shop</h2>
      <Input
        label="Shop name"
        icon={Store}
        autoComplete="organization"
        placeholder="Block 34 Print Point"
        error={errors.shopName?.message}
        {...register('shopName', textRules(80))}
      />
      <Input
        label="Location on campus"
        icon={MapPin}
        placeholder="Block 34, ground floor"
        error={errors.location?.message}
        {...register('location', textRules(120))}
      />
      <div>
        <div className="grid grid-cols-2 items-start gap-4">
          <Input
            label="B/W, ₹ per page"
            inputMode="decimal"
            placeholder="2"
            error={errors.bw?.message}
            {...register('bw', rateRules)}
          />
          <Input
            label="Colour, ₹ per page"
            inputMode="decimal"
            placeholder="10"
            error={errors.color?.message}
            {...register('color', rateRules)}
          />
        </div>
        <p className="mt-1 text-sm text-muted">You can change the rates later in Settings.</p>
      </div>
      <h2 className="mt-4 text-title font-bold text-ink">Your account</h2>
      <Input
        label="Your name"
        icon={UserRound}
        autoComplete="name"
        placeholder="Enter your name"
        error={errors.name?.message}
        {...register('name', nameRules)}
      />
      <EmailInput
        autoComplete="email"
        error={errors.email?.message}
        {...register('email', emailRules)}
      />
      <PasswordInput
        label="Password"
        autoComplete="new-password"
        minLength={8}
        error={errors.password?.message}
        {...register('password', newPasswordRules)}
      />
      <BotTrap {...register('subject')} />
      <Agreement />
      {botCheck.element}
      <Button type="submit" busy={isSubmitting}>
        Send for approval
      </Button>
    </form>
  );
}

function RequestSent({ email }) {
  const ref = useRef(null);
  useEffect(() => ref.current.focus(), []); // the button that was pressed is gone
  return (
    <div>
      <h2 ref={ref} tabIndex={-1} className="text-title font-bold text-ink outline-none">
        Your request was sent
      </h2>
      <p className="mt-3">
        The campus admin now checks your shop. PrintX does not send emails, so{' '}
        <Link to="/login" className="font-medium text-link underline">
          log in
        </Link>{' '}
        with <strong className="break-words">{email}</strong> to see whether it was approved.
      </p>
      <p className="mt-3">
        Your shop starts closed. Open it in Settings when you are ready for orders.
      </p>
    </div>
  );
}
