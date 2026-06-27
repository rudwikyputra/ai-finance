'use client';

import Navbar from '@/components/Navbar';
import FinanceContent from '@/components/FinanceContent';

export default function FinancePage() {
  return (
    <div className="flex flex-col h-dvh">
      <Navbar />
      <div className="flex-1 overflow-y-auto pt-0 md:pt-0 pb-16 md:pb-0">
        <div className="max-w-4xl mx-auto p-3 sm:p-4 md:p-6">
          <div className="flex items-center gap-3 mb-4 sm:mb-6">
            <div className="text-2xl sm:text-3xl">💰</div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold">Keuangan</h1>
              <p className="text-xs sm:text-sm text-[var(--text-muted)]">Pantau pemasukan dan pengeluaran kamu</p>
            </div>
          </div>
          <FinanceContent />
        </div>
      </div>
    </div>
  );
}
