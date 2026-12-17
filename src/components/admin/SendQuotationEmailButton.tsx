'use client';

import React, { useState } from 'react';
import { Mail, Check, RotateCw, Loader2 } from 'lucide-react';
import { emailQuotation } from '@/actions/cotizaciones_email';
import toast from 'react-hot-toast';

type Status = 'idle' | 'loading' | 'success' | 'error';

const STATES: Record<Status, { icon: React.ReactNode; label: string; className: string }> = {
  idle: {
    icon: <Mail size={18} />,
    label: 'Enviar al cliente por email',
    className: 'text-brand-teal border-brand-light hover:text-white hover:bg-brand-teal hover:border-brand-teal',
  },
  loading: {
    icon: <Loader2 size={18} className="animate-spin" />,
    label: 'Enviando...',
    className: 'text-amber-500 bg-amber-50 border-amber-200',
  },
  success: {
    icon: <Check size={18} />,
    label: 'Enviado',
    className: 'text-emerald-600 bg-emerald-50 border-emerald-200',
  },
  error: {
    icon: <RotateCw size={18} />,
    label: 'Error al enviar. Reintentar',
    className: 'text-red-600 bg-red-50 hover:bg-red-100 border-red-200',
  },
};

export function SendQuotationEmailButton({ id }: { id: string }) {
  const [status, setStatus] = useState<Status>('idle');

  const handleSend = async () => {
    setStatus('loading');
    const toastId = toast.loading('Enviando cotización por correo...');

    try {
      const result = await emailQuotation(id);

      if (result.success) {
        setStatus('success');
        toast.success('Correo enviado exitosamente', { id: toastId });
      } else {
        setStatus('error');
        const err: unknown = result.error;
        const errorMsg = typeof err === 'string'
          ? err
          : (err && typeof err === 'object' && 'message' in err && typeof err.message === 'string')
            ? err.message
            : 'Error al enviar el correo';
        toast.error(errorMsg, { id: toastId });
      }
    } catch {
      setStatus('error');
      toast.error('Error de conexión', { id: toastId });
    }
    setTimeout(() => setStatus('idle'), 3000);
  };

  const state = STATES[status];
  const disabled = status === 'loading' || status === 'success';

  return (
    <button
      type="button"
      onClick={handleSend}
      disabled={disabled}
      title={state.label}
      aria-label={state.label}
      className={`p-2 rounded-md border transition-colors ${state.className}`}
    >
      {state.icon}
    </button>
  );
}
