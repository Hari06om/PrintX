import { useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate } from 'react-router';
import { Button } from '../../components/ui/Button.jsx';
import { PasswordInput } from '../../components/ui/PasswordInput.jsx';
import { homeOf, useAuth } from '../../context/auth.js';
import { useServerErrors } from '../../hooks/useServerErrors.js';
import { notifySuccess } from '../../utils/notify.js';
import { AuthCard } from './AuthCard.jsx';
import { newPasswordRules } from './rules.js';

const FIELDS = ['currentPassword', 'newPassword'];

/** Reached from the account menu, or after the first login with a temporary password. */
export function ChangePasswordPage() {
  const { user, changePassword } = useAuth();
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm();
  const showErrors = useServerErrors(setError, FIELDS);
  if (!user) return <Navigate to="/login" replace />;

  const temporary = user.mustChangePassword;
  const submit = async (values) => {
    try {
      const updated = await changePassword(values);
      notifySuccess('Your password was changed.');
      navigate(homeOf(updated), { replace: true });
    } catch (err) {
      showErrors(err);
    }
  };
  return (
    <AuthCard
      title={temporary ? 'Choose your own password' : 'Change password'}
      intro={temporary && 'You logged in with a temporary password. Replace it to continue.'}
      footer={
        !temporary && (
          <Link to={homeOf(user)} className="font-semibold text-link underline">
            Go back
          </Link>
        )
      }
    >
      <form onSubmit={handleSubmit(submit)} noValidate className="grid gap-4">
        <PasswordInput
          label={temporary ? 'Temporary password' : 'Current password'}
          autoComplete="current-password"
          error={errors.currentPassword?.message}
          {...register('currentPassword', { required: 'Enter this password.' })}
        />
        <PasswordInput
          label="New password"
          autoComplete="new-password"
          help="At least 8 characters."
          error={errors.newPassword?.message}
          {...register('newPassword', newPasswordRules)}
        />
        <Button type="submit" busy={isSubmitting}>
          Save password
        </Button>
      </form>
    </AuthCard>
  );
}
