import React, { useRef, useEffect } from 'react';
import { List } from 'lucide-react';

/**
 * Reusable select dropdown that turns into an editable text input in-place
 * when the "Other" option is selected (no separate second input box below).
 */
export default function SelectWithOther({
  name,
  value,
  otherValue,
  otherOptionValue = 'Other',
  onChangeValue,
  onChangeOther,
  options = [],
  placeholderOption,
  otherPlaceholder = 'Please specify...',
  backToListTitle = 'Back to list',
  required = false,
  otherRequired = false,
  className = 'brand-input'
}) {
  const isOther = value === otherOptionValue;
  const inputRef = useRef(null);
  const prevIsOther = useRef(isOther);

  useEffect(() => {
    if (isOther && !prevIsOther.current) {
      inputRef.current?.focus();
    }
    prevIsOther.current = isOther;
  }, [isOther]);

  if (isOther) {
    return (
      <div className="relative flex items-center">
        <input
          ref={inputRef}
          type="text"
          name={name ? `${name}Other` : undefined}
          required={otherRequired}
          value={otherValue}
          onChange={(e) => onChangeOther(e.target.value)}
          placeholder={otherPlaceholder}
          className={`${className} pr-9`}
        />
        <button
          type="button"
          onClick={() => {
            onChangeOther('');
            onChangeValue(placeholderOption ? '' : options[0]?.value ?? '');
          }}
          title={backToListTitle}
          className="absolute right-2 p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-700/70 transition-colors cursor-pointer"
        >
          <List className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <select
      name={name}
      value={value}
      required={required}
      onChange={(e) => onChangeValue(e.target.value)}
      className={className}
    >
      {placeholderOption && <option value="">{placeholderOption}</option>}
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}
