'use client';

import { useState } from 'react';
import {
  ShareIcon,
  ClipboardDocumentCheckIcon,
  ClipboardDocumentIcon,
} from '@heroicons/react/24/outline';
import { formatPhoneDisplay } from '@/app/lib/phone';
import { buildPropertyLocationTitle } from '@/app/lib/site-url';

interface PropertyShareActionsProps {
  title: string;
  city: string;
  canonicalUrl: string;
  publicWhatsapp?: string | null;
  isEn: boolean;
}

export default function PropertyShareActions({
  title,
  city,
  canonicalUrl,
  publicWhatsapp,
  isEn,
}: PropertyShareActionsProps) {
  const [copied, setCopied] = useState(false);

  const formattedPhone = publicWhatsapp
    ? formatPhoneDisplay(publicWhatsapp)
    : '';

  const buildShareText = () => {
    const heading = buildPropertyLocationTitle(title, city);
    if (formattedPhone) {
      return `${heading}\n📲 WhatsApp: ${formattedPhone}\n${canonicalUrl}`;
    }
    return `${heading}\n${canonicalUrl}`;
  };

  const handleCopy = async () => {
    const textToCopy = buildShareText();
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback silencioso
    }
  };

  const handleShareWhatsApp = () => {
    const text = buildShareText();
    const waShareUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(waShareUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={handleShareWhatsApp}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/70 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800 transition-colors cursor-pointer"
      >
        <ShareIcon className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
        <span>
          {isEn ? 'Share on WhatsApp' : 'Compartir en WhatsApp'}
        </span>
      </button>

      <button
        type="button"
        onClick={handleCopy}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
      >
        {copied ? (
          <>
            <ClipboardDocumentCheckIcon className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="text-emerald-700 dark:text-emerald-300 font-bold">
              {formattedPhone
                ? isEn
                  ? 'Copied with WhatsApp!'
                  : '¡Copiado con WhatsApp!'
                : isEn
                  ? 'Link copied!'
                  : '¡Enlace copiado!'}
            </span>
          </>
        ) : (
          <>
            <ClipboardDocumentIcon className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
            <span>
              {formattedPhone
                ? isEn
                  ? 'Copy link + WhatsApp'
                  : 'Copiar enlace + WhatsApp'
                : isEn
                  ? 'Copy link'
                  : 'Copiar enlace'}
            </span>
          </>
        )}
      </button>
    </div>
  );
}
