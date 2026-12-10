'use client';

import { useState, useRef, useEffect } from 'react';
import { ChevronDownIcon } from '@heroicons/react/24/outline';

interface PositiveNumberComboboxProps {
  value: number;
  onChange: (value: number) => void;
  options: number[];
  formatOption?: (num: number) => string;
  ariaLabel: string;
  toggleAriaLabel?: string;
  required?: boolean;
  id?: string;
  placeholder?: string;
}

export default function PositiveNumberCombobox({
  value,
  onChange,
  options,
  formatOption = (num) => String(num),
  ariaLabel,
  toggleAriaLabel = 'Mostrar opciones',
  required = true,
  id,
  placeholder = '1',
}: PositiveNumberComboboxProps) {
  const safeValue = Math.max(1, Number.isFinite(value) ? Math.floor(value) : 1);
  const [inputText, setInputText] = useState<string>(String(safeValue));
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setInputText(String(safeValue));
  }, [safeValue]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Permitir únicamente dígitos y bloquear el cero inicial o números negativos
    const cleaned = e.target.value.replace(/\D/g, '').replace(/^0+/, '');
    setInputText(cleaned);

    if (cleaned !== '') {
      const parsed = parseInt(cleaned, 10);
      if (parsed >= 1) {
        onChange(parsed);
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (['-', '+', 'e', 'E', '.', ','].includes(e.key)) {
      e.preventDefault();
      return;
    }
    if (e.key === 'Escape' || e.key === 'Tab') {
      setIsOpen(false);
    }
  };

  const handleBlur = () => {
    if (inputText === '' || parseInt(inputText, 10) < 1) {
      setInputText(String(safeValue));
    }
  };

  const handleSelectOption = (num: number) => {
    setInputText(String(num));
    onChange(num);
    setIsOpen(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <div className="relative flex items-center">
        <input
          ref={inputRef}
          id={id}
          type="text"
          inputMode="numeric"
          pattern="[1-9][0-9]*"
          required={required}
          value={inputText}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          onFocus={(e) => {
            setIsOpen(true);
            e.currentTarget.select();
          }}
          onClick={(e) => {
            setIsOpen(true);
            e.currentTarget.select();
          }}
          onBlur={handleBlur}
          placeholder={placeholder}
          aria-label={ariaLabel}
          aria-expanded={isOpen}
          autoComplete="off"
          className="w-full pl-3 pr-8 py-2 border rounded-xl text-xs bg-white text-slate-800 focus:outline-none focus:border-emerald-500"
        />
        <button
          type="button"
          tabIndex={-1}
          aria-label={toggleAriaLabel}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            if (isOpen) {
              setIsOpen(false);
            } else {
              setIsOpen(true);
              inputRef.current?.focus();
              inputRef.current?.select();
            }
          }}
          className="absolute right-2 p-0.5 text-slate-400 hover:text-slate-600 transition-colors"
        >
          <ChevronDownIcon
            className={`w-4 h-4 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`}
          />
        </button>
      </div>

      {isOpen && (
        <ul
          role="listbox"
          className="absolute left-0 right-0 mt-1 max-h-48 overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-lg z-30 py-1 text-xs"
        >
          {options.map((num) => {
            const isSelected = num === safeValue && inputText === String(num);
            return (
              <li key={num}>
                <button
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleSelectOption(num)}
                  className={`w-full text-left px-3 py-1.5 transition-colors flex items-center justify-between ${
                    isSelected
                      ? 'bg-emerald-50 text-emerald-700 font-bold'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span>{formatOption(num)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

const GUEST_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20];
const BEDROOM_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 10];
const BATHROOM_OPTIONS = [1, 2, 3, 4, 5, 6, 8];
const PRICE_OPTIONS = [
  50000, 100000, 150000, 200000, 250000, 300000, 400000, 500000, 750000, 1000000, 1500000,
];

const formatCOP = (val: number) =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(val);

interface PresetInputProps {
  value: number;
  onChange: (value: number) => void;
  required?: boolean;
  id?: string;
}

export function GuestCountInput({ value, onChange, required, id }: PresetInputProps) {
  return (
    <PositiveNumberCombobox
      value={value}
      onChange={onChange}
      required={required}
      id={id}
      options={GUEST_OPTIONS}
      formatOption={(num) => `${num} ${num === 1 ? 'huésped' : 'huéspedes'}`}
      ariaLabel="Número de huéspedes"
      toggleAriaLabel="Mostrar opciones de huéspedes"
      placeholder="1"
    />
  );
}

export function BedroomCountInput({ value, onChange, required, id }: PresetInputProps) {
  return (
    <PositiveNumberCombobox
      value={value}
      onChange={onChange}
      required={required}
      id={id}
      options={BEDROOM_OPTIONS}
      formatOption={(num) => `${num} ${num === 1 ? 'habitación' : 'habitaciones'}`}
      ariaLabel="Número de habitaciones"
      toggleAriaLabel="Mostrar opciones de habitaciones"
      placeholder="1"
    />
  );
}

export function BathroomCountInput({ value, onChange, required, id }: PresetInputProps) {
  return (
    <PositiveNumberCombobox
      value={value}
      onChange={onChange}
      required={required}
      id={id}
      options={BATHROOM_OPTIONS}
      formatOption={(num) => `${num} ${num === 1 ? 'baño' : 'baños'}`}
      ariaLabel="Número de baños"
      toggleAriaLabel="Mostrar opciones de baños"
      placeholder="1"
    />
  );
}

export function PricePerNightInput({ value, onChange, required, id }: PresetInputProps) {
  return (
    <PositiveNumberCombobox
      value={value}
      onChange={onChange}
      required={required}
      id={id}
      options={PRICE_OPTIONS}
      formatOption={formatCOP}
      ariaLabel="Precio por noche"
      toggleAriaLabel="Mostrar opciones de precio por noche"
      placeholder="100000"
    />
  );
}
