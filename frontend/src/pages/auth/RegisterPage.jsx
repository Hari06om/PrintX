import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { Button } from '../../components/ui/Button.jsx';
import { Input } from '../../components/ui/Field.jsx';
import { PasswordInput } from '../../components/ui/PasswordInput.jsx';
import { useAuth } from '../../context/auth.js';
import { useServerErrors } from '../../hooks/useServerErrors.js';
import { AuthCard } from './AuthCard.jsx';
import { emailRules, nameRules, newPasswordRules } from './rules.js';

const FIELDS = ['name', 'email', 'password'];

export function RegisterPage() {
  const { register: createAccount } = useAuth();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm();
  const showErrors = useServerErrors(setError, FIELDS);
  const submit = (values) =>
    createAccount(values).catch((err) => {
      if (err.code === 'EMAIL_TAKEN') {
        setError('email', { message: err.message }, { shouldFocus: true });
      } else showErrors(err);
    });

  return (
    <AuthCard
      title="Create a student account"
      description="Create a free PrintX account and order campus printouts from your phone."
      footer={
        <>
          Have an account?{' '}
          <Link to="/login" className="font-semibold text-link underline">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(submit)} noValidate className="grid gap-4">
        <Input
          label="Name"
          autoComplete="name"
          help="The shop sees this name on your order."
          error={errors.name?.message}
          {...register('name', { value: '', ...nameRules })}
        />
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...register('email', emailRules)}
        />
        <PasswordInput
          label="Password"
          autoComplete="new-password"
          help="At least 8 characters."
          error={errors.password?.message}
          {...register('password', newPasswordRules)}
        />
        {/* A trap for bots: people never see or reach this field. The server checks it. */}
        <div aria-hidden="true" className="absolute -left-[9999px]">
          <label>
            Leave this empty
            <input type="text" tabIndex={-1} autoComplete="off" {...register('subject')} />
          </label>
        </div>
        <p className="text-sm text-muted">
          By creating an account you agree to the{' '}
          <Link to="/terms" className="text-link underline">
            terms
          </Link>{' '}
          and the{' '}
          <Link to="/privacy" className="text-link underline">
            privacy policy
          </Link>
          .
        </p>
        <Button type="submit" busy={isSubmitting}>
          Create account
        </Button>
      </form>
    </AuthCard>
  );
}
