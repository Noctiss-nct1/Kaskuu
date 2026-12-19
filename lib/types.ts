export type TxnType = "masuk" | "keluar";
export type TxnStatus = "tercatat" | "perlu_ditinjau" | "diabaikan";
export type TxnSource = "manual" | "email" | "teks" | "webhook";
/** biasa = pemasukan/pengeluaran; transfer = pindah antar dompet; setoran = uang masuk ke dana cicilan. */
export type TxnKind = "biasa" | "transfer" | "setoran" | "tabungan";
export type AccountKind = "bank" | "ewallet" | "tunai";

export interface Account {
  id: string;
  name: string;
  kind: AccountKind;
  bank_key: "bca" | "mandiri" | null;
  /** Hanya untuk e-wallet. Null bila e-wallet lain atau kolom belum ada di database. */
  wallet_key?: "ovo" | "gopay" | "shopeepay" | "dana" | null;
  last4: string | null;
  opening_balance: number;
  archived: boolean;
  /** Dompet "dana cicilan": dipisah dari Total saldo. Kosong bila kolomnya belum ada di database. */
  is_fund?: boolean;
}

export interface AccountWithBalance extends Account {
  balance: number;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  type: TxnType;
}

export interface Transaction {
  id: string;
  account_id: string | null;
  category_id: string | null;
  type: TxnType;
  amount: number;
  occurred_at: string;
  merchant: string | null;
  note: string | null;
  status: TxnStatus;
  source: TxnSource;
  bank_key: string | null;
  source_last4: string | null;
  ref_bank: string | null;
  confidence: number | null;
  raw_message_id: string | null;
  created_at?: string;
  /** Kosong (dianggap biasa) bila kolomnya belum ada di database. */
  kind?: TxnKind;
  transfer_id?: string | null;
  savings_goal_id?: string | null;
}

export interface Rule {
  id: string;
  pattern: string;
  category_id: string;
}

export interface Budget {
  id: string;
  category_id: string;
  monthly_limit: number;
}

export interface RawMessage {
  id: string;
  channel: "forward" | "share" | "webhook";
  sender: string | null;
  subject: string | null;
  received_at: string;
  body_enc: string | null;
  parse_status: "parsed" | "review" | "unread" | "duplicate" | "ignored";
  parse_result: { reason?: string } | null;
}

export const KIND_LABEL: Record<AccountKind, string> = { bank: "Bank", ewallet: "E-wallet", tunai: "Tunai" };
export const SOURCE_LABEL: Record<TxnSource, string> = {
  manual: "Manual", email: "Email", teks: "Teks dibagikan", webhook: "Webhook",
};

export interface CustomProvider {
  id: string;
  name: string;
  color: string;
  logo_data: string | null;
}

export interface Installment {
  id: string;
  name: string;
  provider_key: string | null;
  provider_id: string | null;
  type: "bulanan" | "fleksibel";
  monthly_amount: number | null;
  due_day: number | null;
  start_date: string | null;
  tenor: number | null;
  late_fee: number;
  total_debt: number | null;
  borrowed_on: string | null;
  due_on: string | null;
  account_id: string | null;
  note: string | null;
  archived: boolean;
  created_at: string;
  /** Alokasi per periode untuk simulasi pelunasan. Kosong bila kolomnya belum ada di database. */
  allocation?: number;
}

export interface InstallmentPayment {
  id: string;
  installment_id: string;
  amount: number;
  paid_at: string;
  transaction_id: string | null;
  txn_created: boolean;
  note: string | null;
}
