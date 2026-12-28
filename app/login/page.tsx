import type { Metadata } from 'next';
import LoginForm from '@/app/ui/login-form';
import LoginShell from './login-shell';

export const metadata: Metadata = {
  title: 'Iniciar sesión',
  robots: {
    index: false,
    follow: true,
  },
};

export default function LoginPage() {
  return (
    <LoginShell>
      <LoginForm />
    </LoginShell>
  );
}
