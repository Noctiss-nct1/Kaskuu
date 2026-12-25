"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { parseAccountNumber, parsePhoneNumber } from "./account-number";
import { encryptText } from "./crypto";
import { getSession } from "./data";
import { dayKey, fromLocalInput } from "./format";
import { getT } from "./i18n/server";
import { isIsoDate, parseInstallment, parseRupiah, summarize, type InstallmentRow } from "./installments";
import { checkAllocation } from "./installment-plan";
import { checkGoal } from "./savings";
import { PROVIDER_BY_KEY, isSafeLogoData } from "./providers";
import { checkTransfer, isMissingKind } from "./wallets";
import { ingestMessage } from "./ingest";
import { pushConfigured, sendToUser } from "./push";
import { createAdminClient } from "./supabase/admin";
import { createClient } from "./supabase/server";

export interface ActionState {
  ok?: boolean;
  error?: string;
  message?: string;
  /** Hasil pemrosesan teks yang dibagikan. */
  status?: string;
}

const MAX_AMOUNT = 9_000_000_000_000;

const str = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === "string" ? v.trim() : "";
};
const refresh = () => revalidatePath("/", "layout");
const fail = (error: string): ActionState => ({ error });
const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

function parseAmountInput(s: string): number | null {
  if (!/^\d{1,13}$/.test(s)) return null;
  const n = Number(s);
  return n > 0 && n <= MAX_AMOUNT ? n : null;
}

/** Simpan aturan merchant → kategori; koreksi pengguna menjadi aturan baru (A4). */
async function learnRule(merchant: string | null, categoryId: string | null) {
  const pattern = merchant?.trim().toLowerCase();
  if (!pattern || pattern.length < 3 || !categoryId) return;
  const { supabase, user } = await getSession();
  await supabase.from("rules").upsert({ user_id: user.id, pattern, category_id: categoryId }, { onConflict: "user_id,pattern" });
}

/** Setelah pengguna memilih akun sekali, ingat 4 digit akhir / bank-nya untuk pencocokan berikutnya (A5). */
async function learnAccount(accountId: string, last4: string | null, bank: string | null) {
  if (!last4 && !bank) return;
  const { supabase } = await getSession();
  const { data: a } = await supabase.from("accounts").select("last4,bank_key").eq("id", accountId).single();
  if (!a) return;
  const patch: Record<string, string> = {};
  if (last4 && !a.last4) patch.last4 = last4;
  if (bank && !a.bank_key) patch.bank_key = bank;
  if (Object.keys(patch).length) await supabase.from("accounts").update(patch).eq("id", accountId);
}

// ───────────────────────── Transaksi ─────────────────────────

/** Tambah (tanpa id) atau ubah (dengan id) transaksi. Mengubah transaksi "perlu ditinjau" sekaligus menyetujuinya. */
export async function saveTransaction(_: ActionState, fd: FormData): Promise<ActionState> {
  const tr = await getT();
  const { supabase, user } = await getSession();

  const id = str(fd, "id");
  const type = str(fd, "type");
  const amount = parseAmountInput(str(fd, "amount"));
  const accountId = str(fd, "account_id");
  let categoryId: string | null = str(fd, "category_id") || null;
  // Tanpa isian waktu (mode "otomatis") transaksi baru memakai waktu saat disimpan.
  const rawWhen = str(fd, "occurred_at");
  const when = rawWhen ? fromLocalInput(rawWhen) : id ? null : new Date().toISOString();
  const merchant = str(fd, "merchant").slice(0, 120) || null;
  const note = str(fd, "note").slice(0, 300) || null;

  if (type !== "masuk" && type !== "keluar") return fail(tr("Pilih pemasukan atau pengeluaran."));
  if (!amount) return fail(tr("Jumlah harus lebih dari 0."));
  if (!isUuid(accountId)) return fail(tr("Pilih akun."));
  if (!when) return fail(tr("Tanggal tidak valid."));

  if (categoryId) {
    const { data: c } = await supabase.from("categories").select("type").eq("id", categoryId).maybeSingle();
    if (!c || c.type !== type) categoryId = null;
  }

  const fields = { type, amount, account_id: accountId, category_id: categoryId, occurred_at: when, merchant, note };

  if (id) {
    const { data: old } = await supabase.from("transactions").select("*").eq("id", id).single();
    if (!old) return fail(tr("Transaksi tidak ditemukan."));
    if (old.kind === "transfer") return fail(tr("Transfer tidak bisa diubah. Hapus lalu buat transfer baru."));
    if (old.kind === "tabungan") return fail(tr("Setoran tabungan tidak bisa diubah di sini. Ubah lewat halaman Tabungan."));
    const { error } = await supabase.from("transactions").update({ ...fields, status: "tercatat" }).eq("id", id);
    if (error) return fail(tr("Gagal menyimpan: {detail}", { detail: error.message }));
    if (old.source !== "manual" && categoryId && categoryId !== old.category_id) await learnRule(merchant, categoryId);
    if (old.source !== "manual") await learnAccount(accountId, old.source_last4, old.bank_key);
  } else {
    const { error } = await supabase
      .from("transactions")
      .insert({ ...fields, user_id: user.id, status: "tercatat", source: "manual" });
    if (error) return fail(tr("Gagal menyimpan: {detail}", { detail: error.message }));
  }

  refresh();
  return { ok: true };
}

export async function deleteTransaction(fd: FormData): Promise<void> {
  const { supabase } = await getSession();
  const id = str(fd, "id");
  if (isUuid(id)) {
    // Transfer terdiri dari dua baris (keluar dan masuk); keduanya dihapus bersama supaya saldo tetap seimbang.
    const { data: t } = await supabase.from("transactions").select("transfer_id").eq("id", id).maybeSingle();
    const pair = (t as { transfer_id?: string | null } | null)?.transfer_id;
    if (pair && isUuid(pair)) await supabase.from("transactions").delete().eq("transfer_id", pair);
    else await supabase.from("transactions").delete().eq("id", id);
  }
  refresh();
  redirect("/transaksi");
}

/** Pindahkan uang antar dompet. Dicatat sebagai dua baris berpasangan; bukan pemasukan atau pengeluaran. */
export async function saveTransfer(_: ActionState, fd: FormData): Promise<ActionState> {
  const tr = await getT();
  const { supabase, user } = await getSession();
  const from = str(fd, "from_id");
  const to = str(fd, "to_id");
  const check = checkTransfer(isUuid(from) ? from : "", isUuid(to) ? to : "", str(fd, "amount"));
  if (!check.ok) return fail(tr(check.error));
  const rawWhen = str(fd, "occurred_at");
  const when = rawWhen ? fromLocalInput(rawWhen) : new Date().toISOString();
  if (!when) return fail(tr("Tanggal tidak valid."));
  const note = str(fd, "note").slice(0, 300) || null;

  const { data: accs } = await supabase.from("accounts").select("id,name,archived").in("id", [from, to]);
  const src = accs?.find((a) => a.id === from);
  const dst = accs?.find((a) => a.id === to);
  if (!src || !dst) return fail(tr("Dompet tidak ditemukan."));
  if (src.archived || dst.archived) return fail(tr("Dompet yang diarsipkan tidak bisa dipakai untuk transfer."));

  const transferId = crypto.randomUUID();
  const base = {
    user_id: user.id, amount: check.amount, occurred_at: when, note,
    status: "tercatat", source: "manual", kind: "transfer", transfer_id: transferId,
  };
  const { error } = await supabase.from("transactions").insert([
    { ...base, account_id: from, type: "keluar", merchant: `Transfer ke ${dst.name}`.slice(0, 120) },
    { ...base, account_id: to, type: "masuk", merchant: `Transfer dari ${src.name}`.slice(0, 120) },
  ]);
  if (error) {
    return fail(isMissingKind(error.message) ? tr("Fitur transfer butuh pembaruan database (SQL Tahap 2) yang belum dijalankan.") : tr("Gagal menyimpan transfer: {detail}", { detail: error.message }));
  }
  refresh();
  return { ok: true, message: tr("Transfer {name} berhasil dicatat.", { name: dst.name }) };
}

/** Setujui transaksi otomatis dari antrean tinjauan. */
export async function approveTransaction(fd: FormData): Promise<ActionState> {
  const tr = await getT();
  const { supabase } = await getSession();
  const id = str(fd, "id");
  const chosenAccount = str(fd, "account_id");
  const chosenCategory = str(fd, "category_id") || null;
  if (!isUuid(id)) return fail(tr("Transaksi tidak valid."));

  const { data: t } = await supabase.from("transactions").select("*").eq("id", id).single();
  if (!t) return fail(tr("Transaksi tidak ditemukan."));

  const accountId = isUuid(chosenAccount) ? chosenAccount : t.account_id;
  if (!accountId) return fail(tr("Pilih akun dulu sebelum menyetujui."));

  let categoryId = chosenCategory;
  if (categoryId) {
    const { data: c } = await supabase.from("categories").select("type").eq("id", categoryId).maybeSingle();
    if (!c || c.type !== t.type) categoryId = null;
  }

  const { error } = await supabase
    .from("transactions")
    .update({ status: "tercatat", account_id: accountId, category_id: categoryId })
    .eq("id", id);
  if (error) return fail(tr("Gagal menyetujui: {detail}", { detail: error.message }));

  await learnAccount(accountId, t.source_last4, t.bank_key);
  if (categoryId && categoryId !== t.category_id) await learnRule(t.merchant, categoryId);

  refresh();
  return { ok: true };
}

export async function ignoreTransaction(fd: FormData): Promise<ActionState> {
  const tr = await getT();
  const { supabase } = await getSession();
  const id = str(fd, "id");
  if (!isUuid(id)) return fail(tr("Transaksi tidak valid."));
  const { error } = await supabase.from("transactions").update({ status: "diabaikan" }).eq("id", id);
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}

// ───────────────────────── Akun ─────────────────────────

export async function saveAccount(_: ActionState, fd: FormData): Promise<ActionState> {
  const tr = await getT();
  const { supabase, user } = await getSession();
  const id = str(fd, "id");
  const name = str(fd, "name").slice(0, 60);
  const kind = str(fd, "kind");
  const bank = str(fd, "bank_key");
  const number = str(fd, "account_number");
  const wallet = str(fd, "wallet_key");
  const wasWallet = str(fd, "was_wallet") === "1";
  const isFund = str(fd, "is_fund") === "1";
  const wasFund = str(fd, "was_fund") === "1";
  const opening = str(fd, "opening_balance").replace(/[.\s]/g, "");

  if (!name) return fail(tr("Nama akun wajib diisi."));
  if (!["bank", "ewallet", "tunai"].includes(kind)) return fail(tr("Jenis akun tidak valid."));
  const parsed = number && kind === "bank" ? parseAccountNumber(number) : number && kind === "ewallet" ? parsePhoneNumber(number) : null;
  if (parsed && !parsed.ok) return fail(tr(parsed.error));
  if (bank && !["bca", "mandiri"].includes(bank)) return fail(tr("Bank tidak valid."));
  if (wallet && !["ovo", "gopay", "shopeepay", "dana"].includes(wallet)) return fail(tr("E-wallet tidak valid."));
  if (opening && !/^-?\d{1,13}$/.test(opening)) return fail(tr("Saldo awal harus berupa angka."));

  const row: Record<string, unknown> = {
    name, kind,
    bank_key: kind === "bank" ? bank || null : null,
    opening_balance: opening ? Number(opening) : 0,
  };
  // wallet_key hanya ditulis bila perlu, supaya akun bank tetap bisa disimpan walau kolomnya belum ada di database.
  if (kind === "ewallet") row.wallet_key = wallet || null;
  else if (id && wasWallet) row.wallet_key = null;
  // Sama untuk is_fund: hanya ditulis bila dipakai atau sedang dilepas.
  if (isFund) row.is_fund = true;
  else if (id && wasFund) row.is_fund = false;

  if (kind === "tunai") {
    row.last4 = null;
    if (id) row.number_enc = null;
  } else if (parsed?.ok) {
    // Nomor lengkap hanya disimpan terenkripsi; yang tampil hanya 4 digit akhir.
    row.last4 = parsed.last4;
    row.number_enc = encryptText(parsed.digits);
  } else if (!id) {
    row.last4 = null;
  } else if (wasWallet !== (kind === "ewallet")) {
    // Jenis berganti antara e-wallet dan bank: nomor lama tidak berlaku lagi.
    row.last4 = null;
    row.number_enc = null;
  }
  const { error } = id
    ? await supabase.from("accounts").update(row).eq("id", id)
    : await supabase.from("accounts").insert({ ...row, user_id: user.id });
  if (error) return fail(tr("Gagal menyimpan akun: {detail}", { detail: error.message }));
  refresh();
  return { ok: true };
}

export async function setAccountArchived(fd: FormData): Promise<void> {
  const { supabase } = await getSession();
  const id = str(fd, "id");
  if (isUuid(id)) await supabase.from("accounts").update({ archived: str(fd, "archived") === "1" }).eq("id", id);
  refresh();
}

export async function deleteAccount(_: ActionState, fd: FormData): Promise<ActionState> {
  const tr = await getT();
  const { supabase } = await getSession();
  const id = str(fd, "id");
  if (!isUuid(id)) return fail(tr("Akun tidak valid."));
  const { error } = await supabase.from("accounts").delete().eq("id", id);
  if (error) {
    return fail(error.code === "23503" ? tr("Akun masih punya transaksi. Arsipkan saja, atau hapus transaksinya dulu.") : error.message);
  }
  refresh();
  return { ok: true };
}

// ───────────────────────── Kategori, aturan, anggaran ─────────────────────────

export async function saveCategory(_: ActionState, fd: FormData): Promise<ActionState> {
  const tr = await getT();
  const { supabase, user } = await getSession();
  const id = str(fd, "id");
  const name = str(fd, "name").slice(0, 40);
  const icon = str(fd, "icon").slice(0, 8) || "🏷️";
  const type = str(fd, "type");
  if (!name) return fail(tr("Nama kategori wajib diisi."));
  if (type !== "masuk" && type !== "keluar") return fail(tr("Tipe tidak valid."));

  const { error } = id
    ? await supabase.from("categories").update({ name, icon }).eq("id", id)
    : await supabase.from("categories").insert({ user_id: user.id, name, icon, type });
  if (error) return fail(error.code === "23505" ? tr("Kategori dengan nama itu sudah ada.") : error.message);
  refresh();
  return { ok: true };
}

export async function deleteCategory(fd: FormData): Promise<void> {
  const { supabase } = await getSession();
  const id = str(fd, "id");
  if (isUuid(id)) await supabase.from("categories").delete().eq("id", id);
  refresh();
}

export async function saveRule(_: ActionState, fd: FormData): Promise<ActionState> {
  const tr = await getT();
  const { supabase, user } = await getSession();
  const pattern = str(fd, "pattern").toLowerCase().slice(0, 80);
  const categoryId = str(fd, "category_id");
  if (pattern.length < 2) return fail(tr("Pola merchant minimal 2 huruf."));
  if (!isUuid(categoryId)) return fail(tr("Pilih kategori."));
  const { error } = await supabase.from("rules").upsert({ user_id: user.id, pattern, category_id: categoryId }, { onConflict: "user_id,pattern" });
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}

export async function deleteRule(fd: FormData): Promise<void> {
  const { supabase } = await getSession();
  const id = str(fd, "id");
  if (isUuid(id)) await supabase.from("rules").delete().eq("id", id);
  refresh();
}

export async function saveBudget(_: ActionState, fd: FormData): Promise<ActionState> {
  const tr = await getT();
  const { supabase, user } = await getSession();
  const categoryId = str(fd, "category_id");
  const limit = parseAmountInput(str(fd, "monthly_limit").replace(/[.\s]/g, ""));
  if (!isUuid(categoryId)) return fail(tr("Pilih kategori."));
  if (!limit) return fail(tr("Batas harus lebih dari 0."));
  const { error } = await supabase
    .from("budgets")
    .upsert({ user_id: user.id, category_id: categoryId, monthly_limit: limit }, { onConflict: "user_id,category_id" });
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}

export async function deleteBudget(fd: FormData): Promise<void> {
  const { supabase } = await getSession();
  const id = str(fd, "id");
  if (isUuid(id)) await supabase.from("budgets").delete().eq("id", id);
  refresh();
}

// ───────────────────────── Sumber otomatis ─────────────────────────

/** Tempel / bagikan teks notifikasi atau SMS bank (jalur "share"). */
export async function submitSharedText(_: ActionState, fd: FormData): Promise<ActionState> {
  const tr = await getT();
  const { user } = await getSession();
  const text = str(fd, "text");
  if (text.length < 10) return fail(tr("Tempel teks notifikasi atau email bank terlebih dulu."));
  try {
    const out = await ingestMessage(createAdminClient(), user.id, { channel: "share", text });
    refresh();
    return { ok: true, status: out.status, message: tr(out.message) };
  } catch (e) {
    return fail(e instanceof Error ? e.message : tr("Gagal memproses teks."));
  }
}

export async function deleteRawMessage(fd: FormData): Promise<void> {
  const { supabase } = await getSession();
  const id = str(fd, "id");
  if (isUuid(id)) await supabase.from("raw_messages").delete().eq("id", id);
  refresh();
}

export async function regenerateIngestToken(): Promise<void> {
  const { supabase, user } = await getSession();
  const token = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
  await supabase.from("profiles").update({ ingest_token: token }).eq("id", user.id);
  refresh();
}

// ───────────────────────── Privasi & akun ─────────────────────────

/** Hapus teks email asli, tetapi transaksi tetap disimpan. */
export async function deleteAllRawTexts(): Promise<void> {
  const { supabase, user } = await getSession();
  await supabase.from("raw_messages").delete().eq("user_id", user.id);
  refresh();
}

/** Hapus seluruh akun dan data. Pengguna wajib mengetik HAPUS. */
export async function deleteEverything(_: ActionState, fd: FormData): Promise<ActionState> {
  const tr = await getT();
  const { user } = await getSession();
  if (str(fd, "confirm") !== "HAPUS") return fail(tr("Ketik HAPUS (huruf besar) untuk mengonfirmasi."));
  const { error } = await createAdminClient().auth.admin.deleteUser(user.id);
  if (error) return fail(tr("Gagal menghapus: {detail}", { detail: error.message }));
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

// ───────────────────────── Cicilan ─────────────────────────

const missingTable = (m: string) => /relation|table|schema cache|does not exist/i.test(m);
const TABLE_HINT = "Fitur Cicilan butuh pembaruan database (SQL Tahap 3) yang belum dijalankan.";
// Pesan di atas diterjemahkan lewat tr(TABLE_HINT) di tiap pemakaian.

/** Tambah (tanpa id) atau ubah (dengan id) cicilan. */
export async function saveInstallment(_: ActionState, fd: FormData): Promise<ActionState> {
  const tr = await getT();
  const { supabase, user } = await getSession();
  const id = str(fd, "id");
  const fields: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (typeof v === "string") fields[k] = v;
  const parsed = parseInstallment(fields);
  if (!parsed.ok) return fail(tr(parsed.error));

  // Penyedia: bawaan ("b:kunci"), buatan sendiri ("c:id"), atau baru ("new").
  const choice = str(fd, "provider");
  let providerKey: string | null = null;
  let providerId: string | null = null;
  if (choice.startsWith("b:")) {
    providerKey = choice.slice(2);
    if (!PROVIDER_BY_KEY.has(providerKey)) return fail(tr("Penyedia tidak dikenal."));
  } else if (choice.startsWith("c:")) {
    providerId = choice.slice(2);
    if (!isUuid(providerId)) return fail(tr("Penyedia tidak valid."));
  } else if (choice === "new") {
    const name = str(fd, "new_name").slice(0, 40);
    const color = str(fd, "new_color");
    const logo = str(fd, "new_logo");
    if (!name) return fail(tr("Isi nama penyedia."));
    if (!/^#[0-9a-fA-F]{6}$/.test(color)) return fail(tr("Warna penyedia tidak valid."));
    if (logo && !isSafeLogoData(logo)) return fail(tr("Logo tidak valid atau terlalu besar."));
    const { data: prov, error } = await supabase
      .from("installment_providers")
      .upsert({ user_id: user.id, name, color, logo_data: logo || null }, { onConflict: "user_id,name" })
      .select("id")
      .single();
    if (error || !prov) return fail(error && missingTable(error.message) ? tr(TABLE_HINT) : tr("Gagal menyimpan penyedia: {detail}", { detail: error?.message ?? "" }));
    providerId = prov.id;
  } else {
    return fail(tr("Pilih penyedia cicilan."));
  }

  const accountId = str(fd, "account_id");
  const row = {
    ...parsed.value,
    provider_key: providerKey,
    provider_id: providerId,
    account_id: isUuid(accountId) ? accountId : null,
  };
  const { error } = id
    ? await supabase.from("installments").update(row).eq("id", id)
    : await supabase.from("installments").insert({ ...row, user_id: user.id });
  if (error) return fail(missingTable(error.message) ? tr(TABLE_HINT) : tr("Gagal menyimpan cicilan: {detail}", { detail: error.message }));
  refresh();
  return { ok: true, message: id ? tr("Perubahan disimpan.") : tr("Cicilan ditambahkan.") };
}

export async function deleteInstallment(fd: FormData): Promise<void> {
  const { supabase } = await getSession();
  const id = str(fd, "id");
  if (isUuid(id)) await supabase.from("installments").delete().eq("id", id);
  refresh();
  redirect("/cicilan");
}

/** Dapatkan (atau buat) kategori pengeluaran "Cicilan". */
async function cicilanCategoryId(): Promise<string | null> {
  const { supabase, user } = await getSession();
  const find = async () =>
    (await supabase.from("categories").select("id").eq("name", "Cicilan").eq("type", "keluar").maybeSingle()).data?.id ?? null;
  const existing = await find();
  if (existing) return existing;
  await supabase.from("categories").insert({ user_id: user.id, name: "Cicilan", icon: "💳", type: "keluar" });
  return find();
}

/**
 * Catat pembayaran cicilan. Tiga cara: "dana" (buat pengeluaran dari dompet), "tautkan" (pakai transaksi yang sudah ada),
 * atau "catat" (hanya mencatat pembayaran, tanpa transaksi).
 */
export async function payInstallment(_: ActionState, fd: FormData): Promise<ActionState> {
  const tr = await getT();
  const { supabase, user } = await getSession();
  const instId = str(fd, "installment_id");
  const mode = str(fd, "mode");
  const note = str(fd, "note").slice(0, 300) || null;
  if (!isUuid(instId)) return fail(tr("Cicilan tidak valid."));
  if (!["dana", "tautkan", "catat"].includes(mode)) return fail(tr("Pilih cara pembayaran."));

  const { data: inst, error: ie } = await supabase.from("installments").select("*").eq("id", instId).maybeSingle();
  if (ie) return fail(missingTable(ie.message) ? tr(TABLE_HINT) : ie.message);
  if (!inst) return fail(tr("Cicilan tidak ditemukan."));

  let amount = parseRupiah(str(fd, "amount"));
  let paidAt = fromLocalInput(str(fd, "paid_at"));
  let txnId: string | null = null;

  if (mode === "tautkan") {
    const tid = str(fd, "txn_id");
    if (!isUuid(tid)) return fail(tr("Pilih transaksi yang akan ditautkan."));
    const { data: t } = await supabase.from("transactions").select("id,amount,occurred_at,type,status").eq("id", tid).maybeSingle();
    if (!t || t.type !== "keluar" || t.status !== "tercatat") return fail(tr("Transaksi harus berupa pengeluaran yang sudah tercatat."));
    const { count } = await supabase.from("installment_payments").select("id", { count: "exact", head: true }).eq("transaction_id", tid);
    if (count) return fail(tr("Transaksi itu sudah ditautkan ke pembayaran cicilan."));
    amount = Number(t.amount);
    paidAt = t.occurred_at;
    txnId = t.id;
  }

  if (!amount) return fail(tr("Jumlah harus lebih dari 0."));
  if (!paidAt) return fail(tr("Tanggal tidak valid."));

  // Jangan melebihi sisa cicilan.
  const { data: prior } = await supabase.from("installment_payments").select("amount").eq("installment_id", instId);
  const paidSoFar = (prior ?? []).reduce((s, p) => s + Number(p.amount), 0);
  const left = summarize(inst as InstallmentRow, paidSoFar, dayKey(new Date())).remaining;
  if (left <= 0) return fail(tr("Cicilan ini sudah lunas."));
  if (amount > left) return fail(tr("Jumlah melebihi sisa cicilan (Rp {amount}).", { amount: left.toLocaleString("id-ID") }));

  let created = false;
  if (mode === "dana") {
    const accountId = str(fd, "account_id");
    if (!isUuid(accountId)) return fail(tr("Pilih dompet pembayar."));
    const categoryId = await cicilanCategoryId();
    const { data: t, error } = await supabase
      .from("transactions")
      .insert({
        user_id: user.id, account_id: accountId, category_id: categoryId, type: "keluar", amount, occurred_at: paidAt,
        merchant: String(inst.name).slice(0, 120), note: note ?? `Pembayaran cicilan ${inst.name}`.slice(0, 300),
        status: "tercatat", source: "manual",
      })
      .select("id")
      .single();
    if (error || !t) return fail(tr("Gagal mencatat pengeluaran: {detail}", { detail: (error?.message ?? "") }));
    txnId = t.id;
    created = true;
  }

  const { error } = await supabase
    .from("installment_payments")
    .insert({ user_id: user.id, installment_id: instId, amount, paid_at: paidAt, transaction_id: txnId, txn_created: created, note });
  if (error) {
    if (created && txnId) await supabase.from("transactions").delete().eq("id", txnId);
    return fail(tr("Gagal mencatat pembayaran: {detail}", { detail: error.message }));
  }
  refresh();
  return { ok: true, message: tr("Pembayaran dicatat.") };
}

/** Hapus catatan pembayaran. Pengeluaran yang dibuat oleh pembayaran itu ikut dihapus; transaksi yang hanya ditautkan tetap ada. */
export async function deletePayment(fd: FormData): Promise<void> {
  const { supabase } = await getSession();
  const id = str(fd, "id");
  if (!isUuid(id)) return;
  const { data: p } = await supabase.from("installment_payments").select("transaction_id,txn_created").eq("id", id).maybeSingle();
  await supabase.from("installment_payments").delete().eq("id", id);
  if (p?.txn_created && p.transaction_id) await supabase.from("transactions").delete().eq("id", p.transaction_id);
  refresh();
}

/** Simpan dana yang disisihkan per periode, mode pengalihan, dan alokasi tiap cicilan fleksibel. */
export async function saveAllocation(_: ActionState, fd: FormData): Promise<ActionState> {
  const tr = await getT();
  const { supabase, user } = await getSession();
  const period = str(fd, "period");
  const redistribute = str(fd, "redistribute");
  if (!["hari", "minggu", "bulan"].includes(period)) return fail(tr("Pilih periode: hari, minggu, atau bulan."));
  if (!["off", "kecil", "besar"].includes(redistribute)) return fail(tr("Pilihan pengalihan tidak valid."));
  const total = parseRupiah(str(fd, "total"), true);
  if (total === null) return fail(tr("Dana yang disisihkan tidak valid."));

  const allocations: { id: string; amount: number }[] = [];
  for (const [k, v] of fd.entries()) {
    if (!k.startsWith("alloc_") || typeof v !== "string") continue;
    const id = k.slice(6);
    if (!isUuid(id)) continue;
    const amount = v.trim() === "" ? 0 : parseRupiah(v, true);
    if (amount === null) return fail(tr("Alokasi harus berupa angka rupiah."));
    allocations.push({ id, amount });
  }
  const check = checkAllocation(total, allocations.map((a) => a.amount));
  if (!check.ok) return fail(tr(check.error));

  // Dana yang dimiliki dan tanggal mulai: hanya dikirim bila formulirnya menampilkan kolom itu.
  const hasPool = fd.has("pool");
  let pool = 0;
  let poolStart: string | null = null;
  if (hasPool) {
    const p = parseRupiah(str(fd, "pool"), true);
    if (p === null) return fail(tr("Dana yang dimiliki tidak valid."));
    pool = p;
    const st = str(fd, "pool_start");
    if (st && !isIsoDate(st)) return fail(tr("Tanggal mulai tidak valid."));
    poolStart = pool > 0 ? (st || dayKey(new Date())) : (st || null);
  }

  // Tanggal selesai menyisihkan (boleh kosong); tidak boleh sebelum tanggal mulai.
  const hasEnd = fd.has("pool_end");
  const poolEnd = hasEnd ? str(fd, "pool_end") || null : null;
  if (poolEnd) {
    if (!isIsoDate(poolEnd)) return fail(tr("Tanggal selesai tidak valid."));
    const from = hasPool ? poolStart : null;
    if (from && poolEnd < from) return fail(tr("Tanggal selesai tidak boleh sebelum tanggal mulai."));
  }

  const { error } = await supabase
    .from("profiles")
    .update({ alloc_period: period, alloc_total: total, alloc_redistribute: redistribute })
    .eq("id", user.id);
  if (error) return fail(/column|schema cache/i.test(error.message) ? tr("Fitur ini butuh pembaruan database (SQL Tahap 5) yang belum dijalankan.") : error.message);

  if (hasPool) {
    const { error: pe } = await supabase.from("profiles").update({ alloc_pool: pool, alloc_start: poolStart }).eq("id", user.id);
    if (pe) return fail(/column|schema cache/i.test(pe.message) ? tr("Dana yang dimiliki butuh pembaruan database (SQL Dana disisihkan) yang belum dijalankan.") : pe.message);
  }

  if (hasEnd) {
    const { error: ee } = await supabase.from("profiles").update({ alloc_end: poolEnd }).eq("id", user.id);
    if (ee) return fail(/column|schema cache/i.test(ee.message) ? tr("Tanggal selesai butuh pembaruan database (SQL Tanggal selesai) yang belum dijalankan.") : ee.message);
  }

  for (const a of allocations) {
    const { error: e } = await supabase.from("installments").update({ allocation: a.amount }).eq("id", a.id);
    if (e) return fail(tr("Gagal menyimpan alokasi: {detail}", { detail: e.message }));
  }
  refresh();
  return { ok: true, message: tr("Alokasi disimpan.") };
}

/** Kosongkan dana yang dimiliki dan tanggal mulainya (kartu "Dana yang sudah disisihkan"); alokasi per cicilan tetap. */
export async function clearAllocPool(): Promise<void> {
  const { supabase, user } = await getSession();
  await supabase.from("profiles").update({ alloc_pool: 0, alloc_start: null }).eq("id", user.id);
  refresh();
}

// ───────────────────────── Notifikasi push ─────────────────────────

const B64URL = /^[A-Za-z0-9_-]+={0,2}$/;

/** Simpan langganan push perangkat ini untuk pengguna yang sedang login. */
export async function savePushSubscription(input: { endpoint: string; p256dh: string; auth: string }): Promise<ActionState> {
  const tr = await getT();
  const { user } = await getSession();
  const { endpoint, p256dh, auth } = input ?? {};
  if (typeof endpoint !== "string" || typeof p256dh !== "string" || typeof auth !== "string") return fail(tr("Data langganan tidak lengkap."));
  if (endpoint.length > 2048 || !/^https:\/\//.test(endpoint)) return fail(tr("Alamat langganan tidak valid."));
  if (!B64URL.test(p256dh) || p256dh.length > 200 || !B64URL.test(auth) || auth.length > 100) return fail(tr("Kunci langganan tidak valid."));

  // Klien service role: satu endpoint = satu perangkat, jadi bila perangkat berpindah akun, barisnya ikut berpindah.
  const { error } = await createAdminClient().from("push_subscriptions").upsert(
    { user_id: user.id, endpoint, p256dh, auth },
    { onConflict: "endpoint" },
  );
  if (error) return fail(missingTable(error.message) ? tr("Notifikasi butuh pembaruan database (SQL push) yang belum dijalankan.") : tr("Gagal menyimpan: {detail}", { detail: error.message }));
  return { ok: true };
}

/** Berhenti menerima notifikasi di perangkat ini. */
export async function removePushSubscription(endpoint: string): Promise<ActionState> {
  const tr = await getT();
  const { supabase } = await getSession();
  if (typeof endpoint !== "string" || endpoint.length > 2048) return fail(tr("Alamat langganan tidak valid."));
  const { error } = await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
  if (error) return fail(tr("Gagal menghapus: {detail}", { detail: error.message }));
  return { ok: true };
}

/** Kirim notifikasi contoh ke semua perangkat milik pengguna ini. */
export async function sendTestPush(): Promise<ActionState> {
  const tr = await getT();
  const { user } = await getSession();
  if (!pushConfigured()) return fail(tr("Kunci notifikasi (VAPID) belum diisi di server."));
  let r;
  try {
    r = await sendToUser(createAdminClient(), user.id, {
      title: "Kaskuu",
      body: "Notifikasi berhasil. Pengingat cicilan dan anggaran akan dikirim seperti ini.",
      url: "/",
      tag: "kaskuu-tes",
    });
  } catch (e) {
    // Paling sering: format kunci VAPID salah (terpotong, ada tanda kutip/spasi).
    return fail(tr("Server gagal menyiapkan pengiriman: {detail}. Periksa VAPID_PRIVATE_KEY dan NEXT_PUBLIC_VAPID_PUBLIC_KEY di Vercel (tanpa kutip/spasi), lalu Redeploy.", { detail: e instanceof Error ? e.message : tr("kesalahan tak dikenal") }));
  }
  if (r.sent === 0) {
    return fail(
      r.failed > 0
        ? tr("Pengiriman gagal ({detail}). Kode 401/403 biasanya berarti VAPID_PRIVATE_KEY di server tidak cocok dengan kunci publiknya.", { detail: r.lastError ?? tr("tanpa keterangan") })
        : r.removed > 0
          ? tr("Langganan perangkat ini sudah tidak berlaku dan dihapus. Matikan lalu aktifkan notifikasi lagi.")
          : tr("Belum ada perangkat yang berlangganan."),
    );
  }
  return { ok: true, message: tr("Terkirim ke {n} perangkat.", { n: r.sent }) };
}

// ───────────────────────── Profil & keamanan ─────────────────────────

/** Simpan nama tampilan dan nomor HP (opsional). */
export async function saveProfile(_: ActionState, fd: FormData): Promise<ActionState> {
  const tr = await getT();
  const { supabase, user } = await getSession();
  const name = str(fd, "name").replace(/\s+/g, " ");
  const phoneRaw = str(fd, "phone");
  if (name.length < 2) return fail(tr("Nama minimal 2 huruf."));
  if (name.length > 60) return fail(tr("Nama maksimal 60 karakter."));
  let phone: string | null = null;
  if (phoneRaw) {
    const p = parsePhoneNumber(phoneRaw);
    if (!p.ok) return fail(tr(p.error));
    phone = p.digits;
  }
  const { error } = await supabase.from("profiles").update({ full_name: name, phone }).eq("id", user.id);
  if (error) return fail(/column|schema cache|does not exist/i.test(error.message) ? tr("Profil butuh pembaruan database (SQL Profil) yang belum dijalankan.") : tr("Gagal menyimpan: {detail}", { detail: error.message }));
  refresh();
  return { ok: true, message: tr("Profil disimpan.") };
}

/** Ganti PIN (kata sandi). Akun Google yang belum punya PIN memakai ini untuk membuatnya. */
export async function changePin(_: ActionState, fd: FormData): Promise<ActionState> {
  const tr = await getT();
  const { supabase } = await getSession();
  const pin = typeof fd.get("pin") === "string" ? (fd.get("pin") as string) : "";
  const pin2 = typeof fd.get("pin2") === "string" ? (fd.get("pin2") as string) : "";
  if (pin.length < 6) return fail(tr("PIN minimal 6 karakter."));
  if (pin.length > 72) return fail(tr("PIN maksimal 72 karakter."));
  if (pin !== pin2) return fail(tr("PIN baru dan ulangannya tidak sama."));
  const { error } = await supabase.auth.updateUser({ password: pin });
  if (error) {
    const code = (error as { code?: string }).code ?? "";
    const msg = error.message.toLowerCase();
    if (code === "same_password" || msg.includes("different from the old")) return fail(tr("PIN baru harus berbeda dari PIN lama."));
    if (code === "weak_password" || msg.includes("password should")) return fail(tr("PIN terlalu lemah. Pakai minimal 6 karakter yang tidak mudah ditebak."));
    if (code === "reauthentication_needed" || msg.includes("reauthentication")) return fail(tr("Demi keamanan, keluar lalu masuk lagi, kemudian ulangi mengganti PIN."));
    return fail(tr("Gagal mengganti PIN: {detail}", { detail: error.message }));
  }
  return { ok: true, message: tr("PIN berhasil diganti.") };
}


// ───────────────────────── Tabungan ─────────────────────────

const SAVINGS_HINT = "Fitur Tabungan butuh pembaruan database (SQL Tahap 6) yang belum dijalankan.";

/** Tambah (tanpa id) atau ubah (dengan id) target tabungan. */
export async function saveSavingsGoal(_: ActionState, fd: FormData): Promise<ActionState> {
  const tr = await getT();
  const { supabase, user } = await getSession();
  const id = str(fd, "id");
  if (id && !isUuid(id)) return fail(tr("Target tidak valid."));
  // Saat mengubah, tanggal target boleh sudah lewat (mis. target yang sudah tercapai).
  const check = checkGoal(
    { name: str(fd, "name"), target_amount: str(fd, "target_amount"), target_date: str(fd, "target_date"), start_amount: str(fd, "start_amount"), note: str(fd, "note") },
    id ? "0000-00-00" : dayKey(new Date()),
  );
  if (!check.ok) return fail(tr(check.error));
  const { error } = id
    ? await supabase.from("savings_goals").update(check.value).eq("id", id)
    : await supabase.from("savings_goals").insert({ ...check.value, user_id: user.id });
  if (error) return fail(missingTable(error.message) ? tr(SAVINGS_HINT) : tr("Gagal menyimpan target: {detail}", { detail: error.message }));
  refresh();
  return { ok: true, message: id ? tr("Target diperbarui.") : tr("Target “{name}” dibuat.", { name: check.value.name }) };
}

/** Hapus target. Setoran/penarikannya ikut terhapus, jadi saldo dompet kembali seperti sebelum menabung. */
export async function deleteSavingsGoal(fd: FormData): Promise<void> {
  const { supabase } = await getSession();
  const id = str(fd, "id");
  if (isUuid(id)) await supabase.from("savings_goals").delete().eq("id", id);
  refresh();
  redirect("/tabungan");
}

/** Setor ke target (uang keluar dari dompet) atau tarik dari target (uang kembali ke dompet). Bukan pengeluaran/pemasukan. */
export async function saveSavingsMove(_: ActionState, fd: FormData): Promise<ActionState> {
  const tr = await getT();
  const { supabase, user } = await getSession();
  const goalId = str(fd, "goal_id");
  const accountId = str(fd, "account_id");
  const mode = str(fd, "mode") === "tarik" ? "tarik" : "setor";
  if (!isUuid(goalId)) return fail(tr("Target tidak valid."));
  if (!isUuid(accountId)) return fail(tr("Pilih dompet."));
  const amount = parseAmountInput(str(fd, "amount"));
  if (!amount) return fail(tr("Jumlah harus lebih dari 0."));
  const rawWhen = str(fd, "occurred_at");
  const when = rawWhen ? fromLocalInput(rawWhen) : new Date().toISOString();
  if (!when) return fail(tr("Tanggal tidak valid."));

  const [{ data: goal, error: ge }, { data: acc }] = await Promise.all([
    supabase.from("savings_goals").select("id,name").eq("id", goalId).maybeSingle(),
    supabase.from("accounts").select("id,archived").eq("id", accountId).maybeSingle(),
  ]);
  if (ge) return fail(missingTable(ge.message) ? tr(SAVINGS_HINT) : ge.message);
  if (!goal) return fail(tr("Target tidak ditemukan."));
  if (!acc) return fail(tr("Dompet tidak ditemukan."));
  if (acc.archived) return fail(tr("Dompet yang diarsipkan tidak bisa dipakai."));

  if (mode === "tarik") {
    const { data: prev } = await supabase.from("transactions").select("type,amount").eq("kind", "tabungan").eq("savings_goal_id", goalId).eq("status", "tercatat");
    const inWallets = (prev ?? []).reduce((s, m) => s + (m.type === "keluar" ? 1 : -1) * Number(m.amount), 0);
    if (amount > inWallets) return fail(tr("Penarikan melebihi setoran lewat dompet ({amount}).", { amount: inWallets.toLocaleString("id-ID") }));
  }

  const { error } = await supabase.from("transactions").insert({
    user_id: user.id, account_id: accountId, type: mode === "setor" ? "keluar" : "masuk", amount, occurred_at: when,
    note: str(fd, "note").slice(0, 300) || null, status: "tercatat", source: "manual", kind: "tabungan", savings_goal_id: goalId,
    merchant: `Tabungan: ${goal.name}`.slice(0, 120),
  });
  if (error) return fail(missingTable(error.message) ? tr(SAVINGS_HINT) : tr("Gagal menyimpan: {detail}", { detail: error.message }));
  refresh();
  return { ok: true, message: mode === "setor" ? tr("Setoran dicatat.") : tr("Penarikan dicatat.") };
}

/** Hapus satu setoran/penarikan; saldo dompet dihitung ulang. */
export async function deleteSavingsMove(fd: FormData): Promise<void> {
  const { supabase } = await getSession();
  const id = str(fd, "id");
  if (isUuid(id)) await supabase.from("transactions").delete().eq("id", id).eq("kind", "tabungan");
  refresh();
}
