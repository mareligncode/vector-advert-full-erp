import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ChevronDown, X, Check } from 'lucide-react';

/**
 * Reusable Inline Searchable Dropdown (combobox style).
 * Users type directly into the main field — no separate search box inside the menu.
 *
 * Props:
 * - options: [{ value: string, label: string, sublabel?: string, searchText?: string }]
 * - value: string
 * - onChange: (value: string) => void
 * - placeholder?: string
 * - searchPlaceholder?: string
 * - disabled?: boolean
 * - required?: boolean
 * - className?: string
 * - emptyText?: string
 */
export default function SearchableSelect({
  options = [],
  value = '',
  onChange,
  placeholder = 'Select...',
  searchPlaceholder = '',
  disabled = false,
  required = false,
  className = '',
  emptyText = 'No matching options'
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef(null);
  const inputRef = useRef(null);

  const selectedOption = useMemo(
    () => options.find((opt) => String(opt.value) === String(value)) || null,
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => {
      const hay = `${opt.label || ''} ${opt.sublabel || ''} ${opt.searchText || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [options, query]);

  useEffect(() => {
    if (!open) return undefined;
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
        setQuery('');
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setQuery('');
        inputRef.current?.blur();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleSelect = (val) => {
    onChange?.(val);
    setOpen(false);
    setQuery('');
    inputRef.current?.blur();
  };

  const displayValue = open ? query : selectedOption ? selectedOption.label : '';
  const inputPlaceholder = open
    ? selectedOption?.label || searchPlaceholder || placeholder
    : placeholder;

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      {/* Hidden input to participate in native HTML5 required validation */}
      {required && (
        <input
          type="text"
          value={value || ''}
          onChange={() => {}}
          required
          tabIndex={-1}
          aria-hidden="true"
          className="sr-only"
        />
      )}

      <div className="relative flex items-center">
        <input
          ref={inputRef}
          type="text"
          disabled={disabled}
          value={displayValue}
          placeholder={inputPlaceholder}
          onFocus={() => {
            if (disabled) return;
            setOpen(true);
            setQuery('');
          }}
          onClick={() => {
            if (disabled || open) return;
            setOpen(true);
            setQuery('');
          }}
          onChange={(e) => {
            if (!open) setOpen(true);
            setQuery(e.target.value);
          }}
          autoComplete="off"
          className={`w-full pl-3 pr-14 py-2 rounded-xl bg-slate-50 dark:bg-[#121c2e] border text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 transition-colors focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed ${
            open
              ? 'border-[#00ced1] ring-1 ring-[#00ced1]/30'
              : 'border-slate-200 dark:border-slate-700 hover:border-[#00ced1]/60'
          }`}
        />

        <span className="absolute right-2.5 flex items-center gap-1">
          {(value || query) && !disabled && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                if (query) {
                  setQuery('');
                  inputRef.current?.focus();
                } else if (!required) {
                  onChange?.('');
                  setQuery('');
                }
              }}
              className="p-0.5 rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              aria-label="Clear"
            >
              <X className="w-3 h-3" />
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            disabled={disabled}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              if (disabled) return;
              if (open) {
                setOpen(false);
                setQuery('');
                inputRef.current?.blur();
              } else {
                setOpen(true);
                setQuery('');
                inputRef.current?.focus();
              }
            }}
            className="p-0.5 text-slate-400 cursor-pointer disabled:cursor-not-allowed"
            aria-label="Toggle dropdown"
          >
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180 text-[#00ced1]' : ''}`}
            />
          </button>
        </span>
      </div>

      {open && (
        <div className="absolute left-0 right-0 mt-1 z-50 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
          <div className="max-h-56 overflow-y-auto py-1">
            {filteredOptions.length === 0 ? (
              <div className="px-3 py-4 text-center text-[11px] text-slate-400">
                {emptyText}
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = String(opt.value) === String(value);
                return (
                  <button
                    key={String(opt.value)}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleSelect(opt.value)}
                    className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#00ced1]/15 text-[#00ced1] font-semibold'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate">{opt.label}</div>
                      {opt.sublabel && (
                        <div className="text-[10px] text-slate-400 truncate">
                          {opt.sublabel}
                        </div>
                      )}
                    </div>
                    {isSelected && <Check className="w-3.5 h-3.5 shrink-0 text-[#00ced1]" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
