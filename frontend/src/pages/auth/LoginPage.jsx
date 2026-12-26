import { useForm } from 'react-hook-form';
import { SignUpLink } from '../../components/site/SignUpLink.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { EmailInput } from '../../components/ui/EmailInput.jsx';
import { PasswordInput } from '../../components/ui/PasswordInput.jsx';
import { useAuth } from '../../context/auth.js';
import { emailRules } from '../../utils/rules.js';
import { AuthCard, FormError } from './AuthCard.jsx';

export function LoginPage() {
  const { login } = useAuth();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm();
  // After login the route guard opens the home page of the user's role.
  const submit = (values) =>
    login(values).catch((err) => setError('root', { message: err.message }));

  return (
    <AuthCard
      title="Log in"
      description="Log in to PrintX to order printouts and follow your place in the queue."
      footer={
        <>
          New here? <SignUpLink plain className="font-medium text-link underline" />
        </>
      }
    >
      <form onSubmit={handleSubmit(submit)} noValidate className="grid gap-4">
        <FormError message={errors.root?.message} />
        <EmailInput
          autoComplete="email"
          error={errors.email?.message}
          {...register('email', emailRules)}
        />
        <PasswordInput
          label="Password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password', { required: 'Enter your password.' })}
        />
        <Button type="submit" busy={isSubmitting}>
          Log in
        </Button>
      </form>
    </AuthCard>
  );
}
