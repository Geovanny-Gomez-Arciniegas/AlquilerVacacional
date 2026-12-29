'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  UserCircleIcon,
  PhoneIcon,
  KeyIcon,
  ShieldCheckIcon,
  CheckCircleIcon,
  ExclamationCircleIcon,
  EyeIcon,
  EyeSlashIcon,
  BuildingOffice2Icon,
  SparklesIcon,
} from '@heroicons/react/24/outline';
import { updateUserProfile, changeUserPassword } from '@/app/lib/actions';
import type { Role } from '@/app/lib/definitions';
import {
  PHONE_COUNTRIES,
  splitStoredPhone,
  normalizePhoneInput,
  formatPhoneDisplay,
  isFounderPromoHostName,
} from '@/app/lib/phone';
import { useCurrency } from '@/app/ui/currency-context';

interface ProfileClientProps {
  initialProfile: {
    id: string;
    name: string;
    email: string;
    role: Role;
    phone: string | null;
    phone_country: string | null;
    display_name: string | null;
    bio: string | null;
    allow_public_whatsapp: boolean;
  };
}

export default function ProfileClient({ initialProfile }: ProfileClientProps) {
  const router = useRouter();
  const { locale } = useCurrency();
  const isEn = locale === 'en';

  const parsedInitialPhone = splitStoredPhone(
    initialProfile.phone,
    initialProfile.phone_country
  );

  const isHostOrAdmin =
    initialProfile.role === 'host' || initialProfile.role === 'admin';
  const isFounder = isFounderPromoHostName(initialProfile.name);
  const isPhoneRequired = initialProfile.role === 'host' || isFounder;
  const canTogglePromoWhatsapp =
    isFounder ||
    initialProfile.role === 'admin' ||
    initialProfile.allow_public_whatsapp;

  // Profile Form State
  const [name, setName] = useState(initialProfile.name);
  const [email, setEmail] = useState(initialProfile.email);
  const [phoneCountry, setPhoneCountry] = useState(parsedInitialPhone.countryCode);
  const [phoneNumber, setPhoneNumber] = useState(parsedInitialPhone.localNumber);
  const [displayName, setDisplayName] = useState(initialProfile.display_name || '');
  const [bio, setBio] = useState(initialProfile.bio || '');
  const [allowPublicWhatsapp, setAllowPublicWhatsapp] = useState(
    initialProfile.allow_public_whatsapp
  );

  const [isSavingProfile, startProfileTransition] = useTransition();
  const [profileMessage, setProfileMessage] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  // Password Form State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPwd, setShowCurrentPwd] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [isSavingPassword, startPasswordTransition] = useTransition();
  const [passwordMessage, setPasswordMessage] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  const liveNormalizedPhone = normalizePhoneInput(phoneCountry, phoneNumber);
  const liveFormattedPhone = liveNormalizedPhone
    ? formatPhoneDisplay(liveNormalizedPhone, phoneCountry)
    : '';

  const selectedCountryMeta =
    PHONE_COUNTRIES.find((c) => c.code === phoneCountry) || PHONE_COUNTRIES[0];

  const translateProfileError = (code?: string): string => {
    switch (code) {
      case 'invalid_name':
        return isEn
          ? 'Please enter your full name (at least 2 characters).'
          : 'Ingresa tu nombre completo (mínimo 2 caracteres).';
      case 'invalid_email':
        return isEn
          ? 'Please enter a valid email address.'
          : 'Ingresa un correo electrónico válido.';
      case 'email_taken':
        return isEn
          ? 'This email address is already used by another account.'
          : 'Este correo electrónico ya está en uso por otra cuenta.';
      case 'phone_required_host':
        return isEn
          ? 'A valid phone / WhatsApp number is required for hosts.'
          : 'Un número válido de teléfono / WhatsApp es obligatorio para los anfitriones.';
      case 'invalid_phone':
        return isEn
          ? 'Please enter a valid phone number (digits only, e.g. 324 550 7630).'
          : 'Ingresa un número de teléfono válido (ej. 324 550 7630).';
      default:
        return isEn
          ? 'Could not update your profile. Please try again.'
          : 'No se pudieron guardar los cambios. Inténtalo de nuevo.';
    }
  };

  const translatePasswordError = (code?: string): string => {
    switch (code) {
      case 'wrong_current_password':
        return isEn
          ? 'Your current password is incorrect.'
          : 'Tu contraseña actual no es correcta.';
      case 'password_too_short':
        return isEn
          ? 'The new password must be at least 8 characters long.'
          : 'La nueva contraseña debe tener al menos 8 caracteres.';
      case 'passwords_mismatch':
        return isEn
          ? 'The new password and confirmation do not match.'
          : 'La nueva contraseña y su confirmación no coinciden.';
      case 'same_password':
        return isEn
          ? 'Your new password must be different from your current password.'
          : 'La nueva contraseña debe ser diferente a la contraseña actual.';
      default:
        return isEn
          ? 'Could not update your password. Please try again.'
          : 'No se pudo actualizar la contraseña. Inténtalo de nuevo.';
    }
  };

  const handleProfileSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setProfileMessage(null);

    const formData = new FormData();
    formData.append('name', name);
    formData.append('email', email);
    formData.append('phoneCountry', phoneCountry);
    formData.append('phoneNumber', phoneNumber);
    if (isHostOrAdmin) {
      formData.append('displayName', displayName);
      formData.append('bio', bio);
    }
    if (canTogglePromoWhatsapp) {
      formData.append(
        'allowPublicWhatsapp',
        allowPublicWhatsapp ? 'true' : 'false'
      );
    }

    startProfileTransition(async () => {
      const res = await updateUserProfile(formData);
      if (res.ok) {
        setProfileMessage({
          type: 'ok',
          text: isEn
            ? 'Profile updated successfully.'
            : 'Datos de perfil actualizados correctamente.',
        });
        router.refresh();
      } else {
        setProfileMessage({
          type: 'err',
          text: translateProfileError(res.errorCode),
        });
      }
    });
  };

  const handlePasswordSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPasswordMessage(null);

    if (newPassword.length < 8) {
      setPasswordMessage({
        type: 'err',
        text: translatePasswordError('password_too_short'),
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordMessage({
        type: 'err',
        text: translatePasswordError('passwords_mismatch'),
      });
      return;
    }

    const formData = new FormData();
    formData.append('currentPassword', currentPassword);
    formData.append('newPassword', newPassword);
    formData.append('confirmPassword', confirmPassword);

    startPasswordTransition(async () => {
      const res = await changeUserPassword(formData);
      if (res.ok) {
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setPasswordMessage({
          type: 'ok',
          text: isEn
            ? 'Your password has been changed successfully.'
            : 'Tu contraseña se actualizó correctamente.',
        });
      } else {
        setPasswordMessage({
          type: 'err',
          text: translatePasswordError(res.errorCode),
        });
      }
    });
  };

  const roleBadgeLabel =
    initialProfile.role === 'admin'
      ? isEn
        ? 'Administrator'
        : 'Administrador'
      : initialProfile.role === 'host'
        ? isEn
          ? 'Host Account'
          : 'Cuenta Anfitrión'
        : isEn
          ? 'Guest Account'
          : 'Cuenta Huésped';

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in duration-300">
      {/* Encabezado Hero */}
      <div className="bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 rounded-3xl p-6 sm:p-8 text-white shadow-md border border-slate-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-emerald-400">
              <UserCircleIcon className="w-4 h-4" />
              <span>{roleBadgeLabel}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {isEn ? 'My Profile & Security' : 'Mi Perfil y Seguridad'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl font-light">
              {isEn
                ? 'Manage your contact details, WhatsApp phone number, and account password.'
                : 'Actualiza tus datos personales, tu número de WhatsApp y la contraseña de tu cuenta.'}
            </p>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-300 font-black text-xl shrink-0">
            {name ? name.charAt(0).toUpperCase() : 'U'}
          </div>
        </div>
      </div>

      {/* Formulario 1: Datos Personales y Teléfono */}
      <form
        onSubmit={handleProfileSubmit}
        className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6"
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-700 pb-4">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <PhoneIcon className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <span>
                {isEn
                  ? 'Personal Information & WhatsApp'
                  : 'Datos Personales y WhatsApp'}
              </span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {isEn
                ? 'For your privacy, phone numbers are only shared between host and guest once a booking is confirmed.'
                : 'Por privacidad, el teléfono solo se comparte entre anfitrión y huésped cuando una reserva está confirmada.'}
            </p>
          </div>
        </div>

        {profileMessage && (
          <div
            className={`p-3.5 rounded-2xl border text-xs font-semibold flex items-center gap-2.5 ${
              profileMessage.type === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                : 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200'
            }`}
          >
            {profileMessage.type === 'ok' ? (
              <CheckCircleIcon className="w-5 h-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <ExclamationCircleIcon className="w-5 h-5 shrink-0 text-rose-600 dark:text-rose-400" />
            )}
            <span>{profileMessage.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label
              htmlFor="profile-name"
              className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5"
            >
              {isEn ? 'Full Name *' : 'Nombre Completo *'}
            </label>
            <input
              id="profile-name"
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label
              htmlFor="profile-email"
              className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5"
            >
              {isEn ? 'Email Address *' : 'Correo Electrónico *'}
            </label>
            <input
              id="profile-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>

        {/* Teléfono / WhatsApp con selector de país y vista previa en vivo */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="profile-phone"
              className="block text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              {isEn ? 'Phone / WhatsApp' : 'Teléfono / WhatsApp'}{' '}
              {isPhoneRequired ? (
                <span className="text-rose-600 dark:text-rose-400">
                  * ({isEn ? 'Required for hosts' : 'Obligatorio para anfitriones'})
                </span>
              ) : (
                <span className="text-slate-400 font-normal">
                  ({isEn ? 'Optional for guests' : 'Opcional para huéspedes'})
                </span>
              )}
            </label>

            {liveFormattedPhone && (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-2.5 py-0.5 rounded-full">
                <span>WhatsApp:</span>
                <span>{liveFormattedPhone}</span>
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div className="sm:col-span-5">
              <select
                aria-label={isEn ? 'Country code' : 'Indicativo de país'}
                value={phoneCountry}
                onChange={(e) => setPhoneCountry(e.target.value)}
                className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {PHONE_COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {isEn ? c.labelEn : c.labelEs}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-7">
              <input
                id="profile-phone"
                type="tel"
                inputMode="tel"
                required={isPhoneRequired}
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder={selectedCountryMeta.placeholder}
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {isEn
              ? 'Displayed automatically with clean spacing (e.g. +57 324 550 7630) and direct 1-click WhatsApp link.'
              : 'Se mostrará automáticamente con espacios legibles (ej. +57 324 550 7630) y botón directo a WhatsApp.'}
          </p>
        </div>

        {/* Campos adicionales de Anfitrión */}
        {isHostOrAdmin && (
          <div className="pt-4 border-t border-slate-100 dark:border-slate-700 space-y-4">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              <BuildingOffice2Icon className="w-4 h-4" />
              <span>
                {isEn ? 'Public Host Profile' : 'Perfil Público de Anfitrión'}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4">
              <div>
                <label
                  htmlFor="profile-display-name"
                  className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  {isEn
                    ? 'Public Host Name on Listings (optional)'
                    : 'Nombre público en tus anuncios (opcional)'}
                </label>
                <input
                  id="profile-display-name"
                  type="text"
                  maxLength={150}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder={
                    isEn
                      ? `Leave blank to show "${name}"`
                      : `Déjalo vacío para mostrar "${name}"`
                  }
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label
                  htmlFor="profile-bio"
                  className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  {isEn
                    ? 'Short Host Bio (optional)'
                    : 'Presentación corta como anfitrión (opcional)'}
                </label>
                <textarea
                  id="profile-bio"
                  rows={3}
                  maxLength={600}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder={
                    isEn
                      ? 'Tell guests a bit about your hospitality style...'
                      : 'Cuéntales brevemente a tus huéspedes sobre tu atención y experiencia...'
                  }
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
                />
              </div>
            </div>

            {canTogglePromoWhatsapp && (
              <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 flex items-start gap-3">
                <input
                  id="allow-public-whatsapp"
                  type="checkbox"
                  checked={allowPublicWhatsapp}
                  onChange={(e) => setAllowPublicWhatsapp(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-emerald-300 text-emerald-600 focus:ring-emerald-500"
                />
                <label
                  htmlFor="allow-public-whatsapp"
                  className="text-xs text-slate-700 dark:text-slate-200 space-y-1 cursor-pointer"
                >
                  <span className="font-extrabold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                    <SparklesIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    {isEn
                      ? 'Promotional Positioning Mode: Show my WhatsApp on shared listing links & pages'
                      : 'Modo Posicionamiento: Mostrar mi WhatsApp al compartir enlaces y en mis anuncios'}
                  </span>
                  <span className="block text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    {isEn
                      ? 'Enabled exclusively for your founder account while growing the platform. Future hosts automatically keep their phone private until a booking is confirmed. Uncheck anytime to switch your own listings to confirmed-booking-only mode.'
                      : 'Habilitado para tu cuenta mientras posicionas la plataforma (incluye tu número en la vista previa, botón Compartir y anuncio). Los futuros anfitriones mantienen su número oculto hasta confirmar reserva. Puedes desmarcarlo cuando quieras pasar también tus anuncios a modo privado.'}
                  </span>
                </label>
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={isSavingProfile}
            className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-extrabold uppercase tracking-wide shadow-sm transition-colors cursor-pointer"
          >
            {isSavingProfile
              ? isEn
                ? 'Saving...'
                : 'Guardando...'
              : isEn
                ? 'Save profile changes'
                : 'Guardar datos del perfil'}
          </button>
        </div>
      </form>

      {/* Formulario 2: Cambiar Contraseña */}
      <form
        onSubmit={handlePasswordSubmit}
        className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6"
      >
        <div className="border-b border-slate-100 dark:border-slate-700 pb-4">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <ShieldCheckIcon className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <span>{isEn ? 'Change Password' : 'Cambiar Contraseña'}</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isEn
              ? 'Enter your current password to set a new one (minimum 8 characters).'
              : 'Verifica tu contraseña actual para establecer una nueva (mínimo 8 caracteres).'}
          </p>
        </div>

        {passwordMessage && (
          <div
            className={`p-3.5 rounded-2xl border text-xs font-semibold flex items-center gap-2.5 ${
              passwordMessage.type === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                : 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200'
            }`}
          >
            {passwordMessage.type === 'ok' ? (
              <CheckCircleIcon className="w-5 h-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <ExclamationCircleIcon className="w-5 h-5 shrink-0 text-rose-600 dark:text-rose-400" />
            )}
            <span>{passwordMessage.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="current-password"
              className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5"
            >
              {isEn ? 'Current Password *' : 'Contraseña Actual *'}
            </label>
            <div className="relative">
              <input
                id="current-password"
                type={showCurrentPwd ? 'text' : 'password'}
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-3.5 pr-9 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <button
                type="button"
                onClick={() => setShowCurrentPwd((v) => !v)}
                aria-label={
                  showCurrentPwd
                    ? isEn
                      ? 'Hide password'
                      : 'Ocultar contraseña'
                    : isEn
                      ? 'Show password'
                      : 'Mostrar contraseña'
                }
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                {showCurrentPwd ? (
                  <EyeSlashIcon className="w-4 h-4" />
                ) : (
                  <EyeIcon className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="new-password"
              className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5"
            >
              {isEn ? 'New Password (min 8) *' : 'Nueva Contraseña (mín. 8) *'}
            </label>
            <div className="relative">
              <input
                id="new-password"
                type={showNewPwd ? 'text' : 'password'}
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-3.5 pr-9 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <button
                type="button"
                onClick={() => setShowNewPwd((v) => !v)}
                aria-label={
                  showNewPwd
                    ? isEn
                      ? 'Hide password'
                      : 'Ocultar contraseña'
                    : isEn
                      ? 'Show password'
                      : 'Mostrar contraseña'
                }
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                {showNewPwd ? (
                  <EyeSlashIcon className="w-4 h-4" />
                ) : (
                  <EyeIcon className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="confirm-password"
              className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5"
            >
              {isEn ? 'Confirm New Password *' : 'Confirmar Nueva Contraseña *'}
            </label>
            <input
              id="confirm-password"
              type={showNewPwd ? 'text' : 'password'}
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={isSavingPassword}
            className="px-6 py-3 bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl text-xs font-extrabold uppercase tracking-wide shadow-sm transition-colors inline-flex items-center gap-2 cursor-pointer"
          >
            <KeyIcon className="w-4 h-4" />
            <span>
              {isSavingPassword
                ? isEn
                  ? 'Updating...'
                  : 'Actualizando...'
                : isEn
                  ? 'Update password'
                  : 'Actualizar contraseña'}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
}
