import { UserRound } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { SIGN_UP_LABEL } from '../../components/site/SignUpLink.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Input } from '../../components/ui/Field.jsx';
import { EmailInput } from '../../components/ui/EmailInput.jsx';
import { PasswordInput } from '../../components/ui/PasswordInput.jsx';
import { useAuth } from '../../context/auth.js';
import { useServerErrors } from '../../hooks/useServerErrors.js';
import { countEvent } from '../../utils/countEvent.js';
import { emailRules } from '../../utils/rules.js';
import { nameRules, newPasswordRules } from './rules.js';
import { Agreement, BotTrap } from './SignUpParts.jsx';
import { useBotCheck } from './useBotCheck.jsx';

const FIELDS = ['name', 'email', 'password'];

/** The sign-up form, on its own page and on the home page. */
export function RegisterForm() {
  const { register: createAccount } = useAuth();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm();
  const showErrors = useServerErrors(setError, FIELDS);

  const botCheck = useBotCheck();

  const submit = async (values) => {
    if (!botCheck.passed()) return;
    try {
      await createAccount(botCheck.sign(values));
      countEvent('signup_done');
    } catch (err) {
      botCheck.renew();
      if (err.code === 'EMAIL_TAKEN') {
        setError('email', { message: err.message }, { shouldFocus: true });
      } else showErrors(err);
    }
  };

  return (
    <form
      onSubmit={handleSubmit(submit)}
      noValidate
      onFocus={botCheck.start}
      className="grid gap-4"
    >
      <Input
        label="Name"
        icon={UserRound}
        autoComplete="name"
        placeholder="Enter your name"
        help="The shop sees this name on your order."
        error={errors.name?.message}
        {...register('name', { value: '', ...nameRules })}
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
        {SIGN_UP_LABEL}
      </Button>
    </form>
  );
}
