import { Wrench } from 'lucide-react';

export default function ITSectionPlaceholder({ title, phase }) {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 p-8 text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-[#00ced1]/15 text-[#00ced1] flex items-center justify-center mx-auto">
          <Wrench className="w-6 h-6" />
        </div>
        <h1 className="text-lg font-black text-slate-900 dark:text-white">{title}</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Backend APIs are ready and active. This management view is scheduled in {phase}.
        </p>
      </div>
    </div>
  );
}
