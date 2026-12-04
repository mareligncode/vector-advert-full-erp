import React from 'react';
import { MessageSquare } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export default function CustomerCareFeedback() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
          <MessageSquare className="w-6 h-6 text-[#00ced1]" />
          <span>{isAmharic ? 'የደንበኛ አስተያየት' : 'Feedback'}</span>
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          {isAmharic ? 'የደንበኞችን አስተያየት እና ግምገማ ይመዝግቡ።' : 'Collect and review client feedback.'}
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] p-8 text-center">
        <MessageSquare className="w-10 h-10 text-slate-400 mx-auto mb-3" />
        <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
          {isAmharic ? 'የደንበኛ አስተያየት መመዝገቢያ።' : 'Customer feedback management module.'}
        </p>
      </div>
    </div>
  );
}
