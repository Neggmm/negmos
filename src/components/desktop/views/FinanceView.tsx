"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CalendarClock,
  Check,
  DollarSign,
  Loader2,
  Plus,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  type Debt,
  type DebtStatus,
  type PaymentMethod,
  type IncomingMoney as IncomingMoneyType,
  type PaymentRecord,
} from "@/lib/mock-data";
import {
  getProfile,
  getDebts,
  getPayments,
  getIncomingMoney,
  markDebtAsPaid,
  creditCurrentBalance,
  type Profile,
} from "@/lib/supabase/queries";
import { supabase } from "@/lib/supabase/client";
import {
  cn,
  formatCurrency,
  formatDate,
  formatRelativeTime,
  initials,
} from "@/lib/utils";

// ============================================================
// FinanceView — money management (real data + Add debt form)
// ============================================================

type LoadStatus = "loading" | "ready" | "error";

const DEBT_STATUS_LABEL: Record<DebtStatus, string> = {
  pending: "Pending",
  partial: "Partial",
  paid: "Paid",
  overdue: "Overdue",
};

const DEBT_STATUS_STYLES: Record<DebtStatus, string> = {
  pending: "bg-surface-elevated text-ink-tertiary border-line-subtle",
  partial: "bg-blue-500/10 text-blue-300 border-blue-500/20",
  paid: "bg-emerald-500/10 text-emerald-300 border-emerald-500/20",
  overdue: "bg-red-500/10 text-red-300 border-red-500/20",
};

export function FinanceView() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [debts, setDebts] = useState<Debt[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [incoming, setIncoming] = useState<IncomingMoneyType[]>([]);
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [confirmingDebtId, setConfirmingDebtId] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);

  const confirmingDebt = debts.find((d) => d.id === confirmingDebtId) ?? null;

  const fetchAll = useCallback(async () => {
    setStatus("loading");
    const [p, d, pay, inc] = await Promise.all([
      getProfile(),
      getDebts(),
      getPayments(20),
      getIncomingMoney(),
    ]);
    setProfile(p);
    setDebts(d);
    setPayments(pay);
    setIncoming(inc);
    setStatus("ready");
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const totalOutstanding = useMemo(
    () => debts.reduce((s, d) => s + d.outstanding, 0),
    [debts],
  );
  const totalIncoming = useMemo(
    () => incoming.filter((i) => i.status === "scheduled").reduce((s, i) => s + i.amount, 0),
    [incoming],
  );

  const monthlySummary = useMemo(() => {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const income = payments
      .filter((p) => new Date(p.receivedAt) >= monthStart)
      .reduce((s, p) => s + p.amount, 0);
    return { income, expenses: 0, net: income };
  }, [payments]);

  const handleConfirmPaid = useCallback(async () => {
    if (!confirmingDebt) return;
    setProcessing(true);

    const outstanding = confirmingDebt.outstanding;

    const markResult = await markDebtAsPaid(confirmingDebt.id);
    if (!markResult.success) {
      setProcessing(false);
      return;
    }

    await supabase.from("payments").insert({
      person_name: confirmingDebt.personName,
      amount: outstanding,
      method: "wallet",
      note: confirmingDebt.note ?? null,
      received_at: new Date().toISOString(),
    });

    await creditCurrentBalance(outstanding);

    await supabase.from("activity_log").insert({
      kind: "payment",
      description: `Received ${formatCurrency(outstanding)} from ${confirmingDebt.personName}`,
    });

    await fetchAll();
    setProcessing(false);
    setConfirmingDebtId(null);
  }, [confirmingDebt, fetchAll]);

  const handleCreateDebt = useCallback(
    async (data: {
      personName: string;
      amount: number;
      dueDate: string | null;
      note: string | null;
    }) => {
      const { error } = await supabase.from("debts").insert({
        person_name: data.personName,
        amount: data.amount,
        outstanding: data.amount,
        due_date: data.dueDate,
        note: data.note,
        status: "pending",
      });

      if (error) {
        console.error("[NEGM OS] createDebt error:", error.message);
        return false;
      }

      await supabase.from("activity_log").insert({
        kind: "debt",
        description: `New debt recorded — ${data.personName}, ${formatCurrency(data.amount)}`,
      });

      await fetchAll();
      return true;
    },
    [fetchAll],
  );

  if (status === "loading") {
    return (
      <div className="mx-auto flex max-w-6xl flex-col gap-8 p-6 sm:p-10">
        <div className="flex flex-col items-center justify-center gap-2 py-20 text-center">
          <Loader2 className="h-6 w-6 animate-spin text-ink-tertiary" strokeWidth={1.5} />
          <p className="text-[13px] text-ink-tertiary">Loading finance data…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8 p-6 sm:p-10">
      {/* Header */}
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="flex flex-col gap-2"
      >
        <p className="font-mono text-[10px] uppercase tracking-widest text-ink-quaternary">
          Section
        </p>
        <h1 className="text-3xl font-light tracking-tight text-ink-primary sm:text-4xl">
          Finance
        </h1>
        <p className="flex items-center gap-2 text-[13px] text-ink-tertiary">
          <span className="inline-block h-1 w-1 rounded-full bg-emerald-400/60" />
          Synced with Supabase · Mark-as-paid and add debt persist
        </p>
      </motion.section>

      {/* Balance cards */}
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
        className="grid gap-3 md:grid-cols-3"
      >
        <BalanceCard
          label="Current Balance"
          amount={profile?.current_balance ?? 0}
          icon={Wallet}
          accent="emerald"
          actions={[
            { label: "Add", icon: Plus, onClick: () => {} },
            { label: "Withdraw", icon: ArrowUpRight, onClick: () => {} },
          ]}
        />
        <BalanceCard
          label="Savings"
          amount={profile?.savings_balance ?? 0}
          icon={TrendingUp}
          actions={[
            { label: "Add", icon: Plus, onClick: () => {} },
            { label: "Withdraw", icon: ArrowUpRight, onClick: () => {} },
          ]}
        />
        <MonthlySummaryCard summary={monthlySummary} />
      </motion.section>

      {/* Mini stat row */}
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
        className="grid gap-3 sm:grid-cols-2"
      >
        <MiniStat
          label="Total Outstanding"
          value={formatCurrency(totalOutstanding)}
          icon={ArrowDownLeft}
          accent="warning"
        />
        <MiniStat
          label="Expected Incoming"
          value={formatCurrency(totalIncoming)}
          icon={ArrowUpRight}
          accent="emerald"
        />
      </motion.section>

      {/* Money owed to me */}
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="flex flex-col rounded-xl border border-line-subtle bg-surface-panel/40 p-5"
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <DollarSign className="h-4 w-4 text-emerald-300" strokeWidth={1.5} />
            <h2 className="text-[13px] font-medium text-ink-primary">
              Money Owed to Me
            </h2>
            <span className="font-mono text-[10px] tabular text-ink-tertiary">
              {debts.length}
            </span>
          </div>
          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-medium text-emerald-300 transition-all hover:bg-emerald-500/20 hover:shadow-glow-sm"
          >
            <Plus className="h-3 w-3" strokeWidth={1.5} />
            Add debt
          </button>
        </div>
        {debts.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
            <Check className="h-6 w-6 text-emerald-300/60" strokeWidth={1.5} />
            <p className="text-[13px] text-ink-tertiary">
              All settled. No outstanding debts.
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-1">
            {debts.map((debt) => (
              <DebtRow
                key={debt.id}
                debt={debt}
                onMarkPaid={() => setConfirmingDebtId(debt.id)}
              />
            ))}
          </ul>
        )}
      </motion.section>

      {/* Two-column — expected incoming + payment history */}
      <div className="grid gap-6 lg:grid-cols-2">
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col rounded-xl border border-line-subtle bg-surface-panel/40 p-5"
        >
          <div className="mb-4 flex items-center gap-2">
            <ArrowDownLeft className="h-4 w-4 text-emerald-300" strokeWidth={1.5} />
            <h2 className="text-[13px] font-medium text-ink-primary">
              Expected Incoming
            </h2>
          </div>
          {incoming.length === 0 ? (
            <p className="py-8 text-center text-[12px] text-ink-tertiary">
              No expected incoming.
            </p>
          ) : (
            <ul className="flex flex-col gap-1">
              {incoming.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center gap-3 rounded-lg px-2 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] text-ink-primary">
                      {item.source}
                    </p>
                    <p className="truncate text-[11px] text-ink-tertiary">
                      {formatRelativeTime(item.expectedDate)}
                      {item.note ? ` · ${item.note}` : ""}
                    </p>
                  </div>
                  <span className="font-mono text-[13px] tabular text-emerald-300">
                    +{formatCurrency(item.amount)}
                  </span>
                  <IncomingStatusBadge status={item.status} />
                </li>
              ))}
            </ul>
          )}
        </motion.section>

        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col rounded-xl border border-line-subtle bg-surface-panel/40 p-5"
        >
          <div className="mb-4 flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-emerald-300" strokeWidth={1.5} />
            <h2 className="text-[13px] font-medium text-ink-primary">
              Payment History
            </h2>
            <span className="font-mono text-[10px] tabular text-ink-tertiary">
              {payments.length}
            </span>
          </div>
          {payments.length === 0 ? (
            <p className="py-8 text-center text-[12px] text-ink-tertiary">
              No payments recorded yet.
            </p>
          ) : (
            <ul className="flex flex-col gap-1">
              {payments.slice(0, 8).map((payment) => (
                <li
                  key={payment.id}
                  className="flex items-center gap-3 rounded-lg px-2 py-2"
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line-subtle bg-surface-elevated">
                    <span className="font-mono text-[9px] font-medium uppercase tracking-wide text-ink-secondary">
                      {initials(payment.personName)}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] text-ink-primary">
                      {payment.personName}
                    </p>
                    <p className="truncate text-[11px] text-ink-tertiary">
                      {formatDate(payment.receivedAt, {
                        month: "short",
                        day: "numeric",
                      })}
                      {payment.note ? ` · ${payment.note}` : ""}
                    </p>
                  </div>
                  <PaymentMethodBadge method={payment.method} />
                  <span className="font-mono text-[13px] tabular text-ink-secondary">
                    +{formatCurrency(payment.amount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </motion.section>
      </div>

      {/* Mark-as-paid confirmation dialog */}
      <AnimatePresence>
        {confirmingDebt && (
          <ConfirmPaidDialog
            debt={confirmingDebt}
            processing={processing}
            onCancel={() => !processing && setConfirmingDebtId(null)}
            onConfirm={handleConfirmPaid}
          />
        )}
      </AnimatePresence>

      {/* Add debt modal */}
      <AnimatePresence>
        {showAddModal && (
          <AddDebtModal
            onClose={() => setShowAddModal(false)}
            onSubmit={handleCreateDebt}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

// --- Balance card ---------------------------------------------------------

interface BalanceAction {
  label: string;
  icon: LucideIcon;
  onClick: () => void;
}

function BalanceCard({
  label,
  amount,
  icon: Icon,
  accent = "default",
  actions,
}: {
  label: string;
  amount: number;
  icon: LucideIcon;
  accent?: "emerald" | "default";
  actions: BalanceAction[];
}) {
  return (
    <div className="flex flex-col gap-4 rounded-xl border border-line-subtle bg-surface-panel/40 p-5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] uppercase tracking-widest text-ink-tertiary">
          {label}
        </span>
        <Icon
          className={cn(
            "h-3.5 w-3.5",
            accent === "emerald" ? "text-emerald-300" : "text-ink-tertiary",
          )}
          strokeWidth={1.5}
        />
      </div>
      <span
        className={cn(
          "font-mono text-[26px] font-light tabular",
          accent === "emerald" ? "text-emerald-300" : "text-ink-primary",
        )}
      >
        {formatCurrency(amount)}
      </span>
      <div className="flex items-center gap-2">
        {actions.map((action) => (
          <button
            key={action.label}
            onClick={action.onClick}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-line-subtle bg-surface-panel/60 px-3 py-1.5 text-[11px] text-ink-secondary transition-all hover:border-line-strong hover:bg-surface-elevated hover:text-ink-primary"
          >
            <action.icon className="h-3 w-3" strokeWidth={1.5} />
            {action.label}
          </button>
        ))}
      </div>
    </div>
  );
}

// --- Monthly summary card ------------------------------------
