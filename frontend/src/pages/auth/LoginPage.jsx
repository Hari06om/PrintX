import { useForm } from 'react-hook-form';
import { Link, useLocation } from 'react-router';
import { Button } from '../../components/ui/Button.jsx';
import { Input } from '../../components/ui/Field.jsx';
import { PasswordInput } from '../../components/ui/PasswordInput.jsx';
import { useAuth } from '../../context/auth.js';
import { AuthCard, FormError } from './AuthCard.jsx';
import { emailRules } from './rules.js';

export function LoginPage() {
  const { login } = useAuth();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: { email: useLocation().state?.email ?? '' } }); // from the home page
  // After login the route guard opens the home page of the user's role.
  const submit = (values) =>
    login(values).catch((err) => setError('root', { message: err.message }));

  return (
    <AuthCard
      title="Log in"
      description="Log in to PrintX to order printouts and follow your place in the queue."
      footer={
        <>
          New here?{' '}
          <Link to="/register" className="font-medium text-link underline">
            Create a student account
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(submit)} noValidate className="grid gap-4">
        <FormError message={errors.root?.message} />
        <Input
          label="Email"
          type="email"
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
