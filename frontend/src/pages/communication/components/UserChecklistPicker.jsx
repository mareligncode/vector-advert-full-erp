import { useId, useMemo, useState } from 'react';
import { Search } from 'lucide-react';

/**
 * Accessible checkbox-based user picker replacing native <select multiple> controls.
 */
export default function UserChecklistPicker({
  legend,
  users = [],
  currentUserId,
  selectedIds = [],
  onChange,
  singleSelect = false,
  maxHeightClass = 'max-h-44',
  error = ''
}) {
  const [filter, setFilter] = useState('');
  const searchId = useId();
  const errorId = useId();

  const availableUsers = useMemo(
    () => users.filter((u) => String(u._id) !== String(currentUserId)),
    [users, currentUserId]
  );

  const filteredUsers = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return availableUsers;
    return availableUsers.filter((u) => {
      const name = String(u.fullName || '').toLowerCase();
      const email = String(u.email || '').toLowerCase();
      return name.includes(q) || email.includes(q);
    });
  }, [availableUsers, filter]);

  const selectedSet = useMemo(
    () => new Set(selectedIds.map(String)),
    [selectedIds]
  );

  const handleToggle = (id) => {
    const strId = String(id);
    if (singleSelect) {
      onChange(selectedSet.has(strId) ? [] : [strId]);
      return;
    }
    if (selectedSet.has(strId)) {
      onChange(selectedIds.filter((x) => String(x) !== strId));
    } else {
      onChange([...selectedIds, strId]);
    }
  };

  return (
    <fieldset
      className="rounded-2xl border border-slate-200 dark:border-slate-700 p-3 space-y-2"
      aria-describedby={error ? errorId : undefined}
    >
      <legend className="px-1 font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
        <span>{legend}</span>
        {selectedIds.length > 0 && (
          <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-[#00ced1]/15 text-[#008182] dark:text-[#00ced1]">
            {selectedIds.length} selected
          </span>
        )}
      </legend>

      {availableUsers.length > 0 && (
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <label htmlFor={searchId} className="sr-only">
              Filter users
            </label>
            <input
              id={searchId}
              type="search"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter by name or email..."
              className="w-full pl-8 pr-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-[#00ced1]"
            />
          </div>
          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={() => onChange([])}
              className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer shrink-0"
            >
              Clear
            </button>
          )}
        </div>
      )}

      <div className={`${maxHeightClass} overflow-y-auto space-y-1 pr-0.5`}>
        {filteredUsers.length === 0 ? (
          <p className="text-[11px] text-slate-400 py-3 text-center">
            {availableUsers.length === 0 ? 'No other users available.' : 'No matching users.'}
          </p>
        ) : (
          filteredUsers.map((u) => {
            const checked = selectedSet.has(String(u._id));
            return (
              <label
                key={u._id}
                className={`flex items-center gap-2.5 px-2.5 py-2 rounded-xl border text-xs cursor-pointer transition-colors ${
                  checked
                    ? 'bg-[#00ced1]/10 border-[#00ced1]/40 text-slate-900 dark:text-white'
                    : 'bg-slate-50/70 dark:bg-[#121c2e] border-transparent hover:border-slate-200 dark:hover:border-slate-700'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => handleToggle(u._id)}
                  className="w-4 h-4 rounded accent-[#00ced1] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#00ced1] focus-visible:outline-offset-2 shrink-0"
                />
                <span className="min-w-0 flex-1 truncate">
                  <span className="font-bold">{u.fullName || u.email}</span>
                  {u.fullName && u.email && (
                    <span className="text-slate-500 dark:text-slate-400 ml-1.5">
                      ({u.email})
                    </span>
                  )}
                </span>
              </label>
            );
          })
        )}
      </div>

      {error && (
        <p id={errorId} role="alert" className="text-[11px] font-semibold text-rose-500">
          {error}
        </p>
      )}
    </fieldset>
  );
}
