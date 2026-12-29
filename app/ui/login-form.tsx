'use client';

import { useState, useRef, useActionState } from 'react';
import { useRouter } from 'next/navigation';
import { useFormStatus } from 'react-dom';
import { authenticate, registerUser } from '@/app/lib/actions';
import { useCurrency } from '@/app/ui/currency-context';
import {
  AtSymbolIcon,
  KeyIcon,
  UserIcon,
  ExclamationCircleIcon,
  CheckCircleIcon,
  SparklesIcon,
  BuildingOffice2Icon,
  UserGroupIcon,
  LockClosedIcon,
  PhoneIcon,
} from '@heroicons/react/24/outline';
import { ArrowRightIcon } from '@heroicons/react/20/solid';
import { PHONE_COUNTRIES } from '@/app/lib/phone';

const ALLOW_HOST_REGISTRATION = false;

export default function LoginForm() {
  const router = useRouter();
  const { locale, setLocale } = useCurrency();
  const isEn = locale === 'en';
  const [activeTab, setActiveTab] = useState<'login' | 'register'>('login');
  
  // Estado del formulario de login (NextAuth authenticate)
  const [loginError, dispatchLogin] = useActionState(authenticate, undefined);

  // Estado del formulario de registro
  const [registerRole, setRegisterRole] = useState<'guest' | 'host'>('guest');
  const [registerSuccess, setRegisterSuccess] = useState(false);
  const [registerError, setRegisterError] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);
  const submittingRef = useRef(false);

  const handleRegister = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submittingRef.current || isRegistering || registerSuccess) return;

    submittingRef.current = true;
    setRegisterError('');
    setIsRegistering(true);

    try {
      const formData = new FormData(e.currentTarget);
      formData.append('role', registerRole);

      const res = await registerUser(formData);

      if (res.error) {
        setRegisterError(res.error);
      } else if (res.success) {
        setRegisterSuccess(true);
        setTimeout(() => {
          setRegisterSuccess(false);
          setActiveTab('login');
          router.replace('/login?registered=1');
        }, 2000);
      }
    } catch {
      setRegisterError(
        isEn
          ? 'An error occurred while creating your account. Please try again.'
          : 'Ocurrió un error al crear la cuenta. Inténtalo de nuevo.'
      );
    } finally {
      setIsRegistering(false);
      submittingRef.current = false;
    }
  };

  return (
    <div className="w-full max-w-md mx-auto space-y-6">
      
      {/* Contenedor Principal Glassmorphic */}
      <div className="bg-white/90 dark:bg-slate-800/95 backdrop-blur-xl border border-slate-200/80 dark:border-slate-700 rounded-3xl p-6 sm:p-8 shadow-2xl shadow-slate-900/10 space-y-6 animate-in fade-in zoom-in-95 duration-300">
        <div className="flex justify-end">
          <div className="inline-flex items-center rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-0.5 text-[11px] font-extrabold">
            <button
              type="button"
              onClick={() => setLocale('es')}
              className={`px-2 py-0.5 rounded-full transition-all cursor-pointer ${
                !isEn ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-sm' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              ES
            </button>
            <button
              type="button"
              onClick={() => setLocale('en')}
              className={`px-2 py-0.5 rounded-full transition-all cursor-pointer ${
                isEn ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-sm' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              EN
            </button>
          </div>
        </div>
        
        {/* Pestañas Login / Registro */}
        <div className="grid grid-cols-2 p-1.5 bg-slate-100/90 dark:bg-slate-900/80 rounded-2xl border border-slate-200/60 dark:border-slate-700 text-xs font-bold">
          <button
            type="button"
            onClick={() => setActiveTab('login')}
            className={`py-2.5 rounded-xl transition-all ${
              activeTab === 'login'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-md shadow-slate-200 dark:shadow-none'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            {isEn ? 'Sign In' : 'Iniciar Sesión'}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('register')}
            className={`py-2.5 rounded-xl transition-all ${
              activeTab === 'register'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-md shadow-slate-200 dark:shadow-none'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            {isEn ? 'Create Account' : 'Crear Cuenta'}
          </button>
        </div>

        {/* =================================================== */}
        {/* FORMULARIO DE INICIAR SESIÓN */}
        {/* =================================================== */}
        {activeTab === 'login' && (
          <form action={dispatchLogin} className="space-y-4 animate-in fade-in duration-200">
            <input type="hidden" name="redirectTo" value={isEn ? '/en?welcome=1' : '/?welcome=1'} />
            <div className="space-y-1">
              <h2 className="text-xl font-black text-slate-900 dark:text-slate-100 tracking-tight">
                {isEn ? 'Welcome back' : 'Bienvenido de nuevo'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isEn
                  ? 'Enter your credentials to access your account.'
                  : 'Ingresa tus credenciales para acceder a tu cuenta.'}
              </p>
            </div>

            {loginError && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 rounded-2xl flex items-center gap-2 text-rose-700 dark:text-rose-200 text-xs font-semibold animate-in fade-in">
                <ExclamationCircleIcon className="w-5 h-5 shrink-0" />
                <span>
                  {isEn && loginError.includes('Credenciales inválidas')
                    ? 'Invalid credentials. Please check your email and password.'
                    : loginError}
                </span>
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1" htmlFor="login-email">
                  {isEn ? 'Email Address' : 'Correo Electrónico'}
                </label>
                <div className="relative">
                  <input
                    id="login-email"
                    type="email"
                    name="email"
                    placeholder={isEn ? 'you@ecobooking.com' : 'ejemplo@ecobooking.com'}
                    required
                    className="w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white dark:focus:bg-slate-900 transition-all"
                  />
                  <AtSymbolIcon className="w-5 h-5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1" htmlFor="login-password">
                  {isEn ? 'Password' : 'Contraseña'}
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type="password"
                    name="password"
                    placeholder="••••••••"
                    required
                    minLength={6}
                    className="w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white dark:focus:bg-slate-900 transition-all"
                  />
                  <KeyIcon className="w-5 h-5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                </div>
              </div>
            </div>

            <LoginSubmitButton isEn={isEn} />
          </form>
        )}

        {/* =================================================== */}
        {/* FORMULARIO DE REGISTRO */}
        {/* =================================================== */}
        {activeTab === 'register' && (
          <form onSubmit={handleRegister} className="space-y-4 animate-in fade-in duration-200">
            <div className="space-y-1">
              <h2 className="text-xl font-black text-slate-900 dark:text-slate-100 tracking-tight">
                {isEn ? 'Join EcoBooking' : 'Únete a EcoBooking'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isEn
                  ? 'Create your account to book stays across Colombia.'
                  : 'Crea tu cuenta para reservar o publicar alojamientos.'}
              </p>
            </div>

            {registerSuccess && (
              <div className="p-4 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-2xl flex items-center gap-3 text-emerald-800 dark:text-emerald-200 text-xs font-bold animate-in fade-in">
                <CheckCircleIcon className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div>
                  <p>{isEn ? 'Account created successfully!' : '¡Cuenta creada exitosamente!'}</p>
                  <p className="text-[11px] font-normal text-emerald-700 dark:text-emerald-300 mt-0.5">
                    {isEn ? 'Redirecting to sign in...' : 'Redirigiendo al inicio de sesión...'}
                  </p>
                </div>
              </div>
            )}

            {registerError && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 rounded-2xl flex items-center gap-2 text-rose-700 dark:text-rose-200 text-xs font-semibold animate-in fade-in">
                <ExclamationCircleIcon className="w-5 h-5 shrink-0" />
                <span>{registerError}</span>
              </div>
            )}

            {/* Selector de Rol */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                {isEn ? 'Account Type' : 'Tipo de Cuenta'}
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setRegisterRole('guest')}
                  className={`p-3 rounded-2xl border text-left flex flex-col gap-1 transition-all ${
                    registerRole === 'guest'
                      ? 'bg-emerald-50/80 dark:bg-emerald-950/60 border-emerald-500 text-emerald-950 dark:text-emerald-100 ring-2 ring-emerald-500/20'
                      : 'bg-slate-50 dark:bg-slate-900/70 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100/80'
                  }`}
                >
                  <UserGroupIcon className={`w-5 h-5 ${registerRole === 'guest' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`} />
                  <span className="text-xs font-bold">{isEn ? 'Guest' : 'Huésped'}</span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">
                    {isEn ? 'Book stays' : 'Reservar viajes'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={!ALLOW_HOST_REGISTRATION}
                  aria-disabled={!ALLOW_HOST_REGISTRATION}
                  title={
                    ALLOW_HOST_REGISTRATION
                      ? isEn
                        ? 'Create host account'
                        : 'Crear cuenta como anfitrión'
                      : isEn
                        ? 'Host registration temporarily paused'
                        : 'Registro de anfitriones temporalmente deshabilitado'
                  }
                  onClick={() => {
                    if (ALLOW_HOST_REGISTRATION) {
                      setRegisterRole('host');
                    }
                  }}
                  className={`relative p-3 rounded-2xl border text-left flex flex-col gap-1 transition-all ${
                    !ALLOW_HOST_REGISTRATION
                      ? 'bg-slate-100/90 dark:bg-slate-900/60 border-slate-200 dark:border-slate-700 text-slate-400 opacity-70 cursor-not-allowed'
                      : registerRole === 'host'
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/60 border-emerald-500 text-emerald-950 dark:text-emerald-100 ring-2 ring-emerald-500/20'
                        : 'bg-slate-50 dark:bg-slate-900/70 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100/80'
                  }`}
                >
                  {!ALLOW_HOST_REGISTRATION && (
                    <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-slate-200/90 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[9px] font-bold uppercase tracking-wide">
                      <LockClosedIcon className="w-2.5 h-2.5" />
                      {isEn ? 'Paused' : 'Pausado'}
                    </span>
                  )}
                  <BuildingOffice2Icon
                    className={`w-5 h-5 ${
                      !ALLOW_HOST_REGISTRATION
                        ? 'text-slate-400'
                        : registerRole === 'host'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-400'
                    }`}
                  />
                  <span className="text-xs font-bold">{isEn ? 'Host' : 'Anfitrión'}</span>
                  <span className="text-[10px] text-slate-400">
                    {ALLOW_HOST_REGISTRATION
                      ? isEn
                        ? 'List properties'
                        : 'Publicar propiedades'
                      : isEn
                        ? 'Temporarily closed'
                        : 'Temporalmente cerrado'}
                  </span>
                </button>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1" htmlFor="register-name">
                  {isEn ? 'Full Name' : 'Nombre Completo'}
                </label>
                <div className="relative">
                  <input
                    id="register-name"
                    type="text"
                    name="name"
                    placeholder={isEn ? 'John Doe' : 'Juan Pérez'}
                    required
                    className="w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white dark:focus:bg-slate-900 transition-all"
                  />
                  <UserIcon className="w-5 h-5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1" htmlFor="register-email">
                  {isEn ? 'Email Address' : 'Correo Electrónico'}
                </label>
                <div className="relative">
                  <input
                    id="register-email"
                    type="email"
                    name="email"
                    placeholder={isEn ? 'john@example.com' : 'juan@ejemplo.com'}
                    required
                    className="w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white dark:focus:bg-slate-900 transition-all"
                  />
                  <AtSymbolIcon className="w-5 h-5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1" htmlFor="register-phone">
                  {isEn ? 'Phone / WhatsApp' : 'Teléfono / WhatsApp'}{' '}
                  {registerRole === 'host' ? (
                    <span className="text-rose-600 dark:text-rose-400">*</span>
                  ) : (
                    <span className="text-[10px] font-normal text-slate-400">
                      ({isEn ? 'optional' : 'opcional'})
                    </span>
                  )}
                </label>
                <div className="grid grid-cols-12 gap-2">
                  <select
                    name="phoneCountry"
                    defaultValue="+57"
                    aria-label={isEn ? 'Country code' : 'Indicativo'}
                    className="col-span-5 px-2.5 py-3 bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    {PHONE_COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.iso} {c.code}
                      </option>
                    ))}
                  </select>
                  <div className="col-span-7 relative">
                    <input
                      id="register-phone"
                      type="tel"
                      inputMode="tel"
                      name="phoneNumber"
                      required={registerRole === 'host'}
                      placeholder="324 550 7630"
                      className="w-full pl-9 pr-3 py-3 bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white dark:focus:bg-slate-900 transition-all"
                    />
                    <PhoneIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1" htmlFor="register-password">
                  {isEn ? 'Password' : 'Contraseña'}
                </label>
                <div className="relative">
                  <input
                    id="register-password"
                    type="password"
                    name="password"
                    placeholder={isEn ? 'Minimum 6 characters' : 'Mínimo 6 caracteres'}
                    required
                    minLength={6}
                    className="w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white dark:focus:bg-slate-900 transition-all"
                  />
                  <KeyIcon className="w-5 h-5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={isRegistering || registerSuccess}
              className="w-full py-3.5 bg-emerald-500 hover:bg-emerald-600 disabled:bg-slate-300 text-white rounded-2xl font-bold text-sm shadow-md hover:shadow-lg hover:-translate-y-[1px] active:translate-y-0 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
            >
              {isRegistering ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>{isEn ? 'Creating account...' : 'Creando cuenta...'}</span>
                </>
              ) : (
                <>
                  <span>
                    {isEn
                      ? `Register as ${registerRole === 'host' ? 'Host' : 'Guest'}`
                      : `Registrarme como ${registerRole === 'host' ? 'Anfitrión' : 'Huésped'}`}
                  </span>
                  <ArrowRightIcon className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        )}

      </div>
    </div>
  );
}

function LoginSubmitButton({ isEn }: { isEn: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full py-3.5 bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 disabled:bg-slate-400 text-white rounded-2xl font-bold text-sm shadow-md hover:shadow-lg hover:-translate-y-[1px] active:translate-y-0 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
    >
      {pending ? (
        <>
          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
          <span>{isEn ? 'Signing in...' : 'Ingresando...'}</span>
        </>
      ) : (
        <>
          <span>{isEn ? 'Sign in to my account' : 'Ingresar a mi cuenta'}</span>
          <ArrowRightIcon className="w-4 h-4" />
        </>
      )}
    </button>
  );
}
