import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { extractEmail, GMAIL_FORWARD_CONFIRM_SENDER, SENDER_WHITELIST } from "./banks";
import { encryptText } from "./crypto";
import {
  authHeaderOk, decideStatus, dedupKey, DEDUP_WINDOW_MS, isDuplicate, matchCategory, resolveAccount,
  type DupCandidate,
} from "./matching";
import { bodyText, parseMessage, type ParsedTxn } from "./parser";
import { sanitizeForStorage } from "./sanitize";
import type { Account, Category, Rule } from "./types";

export interface IngestInput {
  channel: "forward" | "share" | "webhook";
  from?: string | null;
  subject?: string | null;
  text?: string | null;
  html?: string | null;
  receivedAt?: string | null;
  /** Header Authentication-Results dari email asli, bila penerus mengirimkannya. */
  authResults?: string | null;
}

export type IngestStatus = "tercatat" | "perlu_ditinjau" | "duplikat" | "tidak_terbaca" | "diabaikan";

export interface IngestOutcome {
  status: IngestStatus;
  message: string;
  transactionId?: string;
}

const MAX_BODY = 40_000;
const SOURCE_BY_CHANNEL = { forward: "email", share: "teks", webhook: "webhook" } as const;

/**
 * Satu pintu untuk semua jalur masuk (forward, bagikan teks, webhook):
 * saring pengirim → parse → cocokkan akun & kategori → deduplikasi → catat atau antre untuk ditinjau.
 * `db` harus klien service role (jalur forward/webhook tidak punya sesi login).
 */
export async function ingestMessage(db: SupabaseClient, userId: string, input: IngestInput): Promise<IngestOutcome> {
  const sender = extractEmail(input.from);
  const body = bodyText(input).slice(0, MAX_BODY);
  const receivedAt = parseDate(input.receivedAt) ?? new Date();

  if (input.channel === "forward") {
    // Email konfirmasi Gmail berisi kode yang perlu dibaca pengguna; simpan apa adanya.
    if (sender === GMAIL_FORWARD_CONFIRM_SENDER) {
      await saveRaw(db, userId, { input, sender, body, receivedAt, status: "unread", reason: "Email konfirmasi penerusan Gmail", plain: true });
      return { status: "tidak_terbaca", message: 'Email konfirmasi Gmail tersimpan. Buka tab "Tidak terbaca" untuk melihat kodenya.' };
    }
    // Email dari pengirim lain tidak dibaca dan tidak disimpan (PRD bagian 7).
    if (!sender || !SENDER_WHITELIST.includes(sender)) {
      return { status: "diabaikan", message: "Pengirim tidak ada di daftar putih; email tidak dibaca atau disimpan." };
    }
    if (!authHeaderOk(input.authResults)) {
      return { status: "diabaikan", message: "Pemeriksaan DKIM/DMARC email gagal; email ditolak." };
    }
  }

  const parsed = parseMessage({
    from: input.from, subject: input.subject, text: input.text, html: input.html,
    channel: input.channel, receivedAt,
  });

  if (parsed.kind === "ignored") {
    await saveRaw(db, userId, { input, sender, body, receivedAt, status: "ignored", reason: parsed.reason });
    return { status: "diabaikan", message: parsed.reason };
  }
  if (parsed.kind === "unread" || parsed.txn.amount > 1e12) {
    const reason = parsed.kind === "unread" ? parsed.reason : "Jumlah tidak masuk akal";
    await saveRaw(db, userId, { input, sender, body, receivedAt, status: "unread", reason });
    return { status: "tidak_terbaca", message: `${reason}. Tersimpan di tab "Tidak terbaca".` };
  }

  const p = parsed.txn;

  // Deduplikasi (A3)
  if (await findDuplicate(db, userId, p)) {
    await saveRaw(db, userId, { input, sender, body, receivedAt, status: "duplicate", reason: "Transaksi sama sudah tercatat", txn: p });
    return { status: "duplikat", message: "Transaksi ini sudah tercatat sebelumnya; tidak dicatat dua kali." };
  }

  // Akun (A5) dan kategori (A4)
  const [{ data: accounts }, { data: categories }, { data: rules }] = await Promise.all([
    db.from("accounts").select("id,kind,bank_key,last4,archived").eq("user_id", userId),
    db.from("categories").select("id,type").eq("user_id", userId),
    db.from("rules").select("pattern,category_id").eq("user_id", userId),
  ]);
  const accountId = resolveAccount((accounts ?? []) as Account[], p.bank, p.last4);
  const categoryId = matchCategory((rules ?? []) as Rule[], (categories ?? []) as Category[], p.merchant, p.type);

  // Uang masuk selalu ditinjau; keyakinan rendah juga (A2)
  const status = decideStatus({ confidence: p.confidence, type: p.type, accountId, template: p.template });

  const rawId = await saveRaw(db, userId, {
    input, sender, body, receivedAt, status: status === "tercatat" ? "parsed" : "review", txn: p,
  });

  const { data: row, error } = await db
    .from("transactions")
    .insert({
      user_id: userId,
      account_id: accountId,
      category_id: categoryId,
      type: p.type,
      amount: p.amount,
      occurred_at: p.occurredAt.toISOString(),
      merchant: p.merchant,
      note: p.note,
      status,
      source: SOURCE_BY_CHANNEL[input.channel],
      bank_key: p.bank,
      source_last4: p.last4,
      ref_bank: p.ref,
      dedup_key: dedupKey(p),
      confidence: p.confidence,
      raw_message_id: rawId,
    })
    .select("id")
    .single();

  if (error) {
    if (error.code === "23505") {
      // Kunci dedup bentrok: pengiriman ganda yang datang bersamaan.
      if (rawId) await db.from("raw_messages").update({ parse_status: "duplicate" }).eq("id", rawId);
      return { status: "duplikat", message: "Transaksi ini sudah tercatat sebelumnya; tidak dicatat dua kali." };
    }
    throw new Error(`Gagal menyimpan transaksi: ${error.message}`);
  }

  return status === "tercatat"
    ? { status, transactionId: row.id, message: "Transaksi tercatat otomatis." }
    : { status, transactionId: row.id, message: "Transaksi masuk antrean “Perlu ditinjau”." };
}

async function findDuplicate(db: SupabaseClient, userId: string, p: ParsedTxn): Promise<boolean> {
  const from = new Date(p.occurredAt.getTime() - DEDUP_WINDOW_MS).toISOString();
  const to = new Date(p.occurredAt.getTime() + DEDUP_WINDOW_MS).toISOString();
  const window = `and(occurred_at.gte.${from},occurred_at.lte.${to})`;

  const { data } = await db
    .from("transactions")
    .select("amount,type,occurred_at,ref_bank,bank_key")
    .eq("user_id", userId)
    .eq("amount", p.amount)
    .eq("type", p.type)
    .neq("status", "diabaikan")
    .or(p.ref ? `ref_bank.eq.${p.ref},${window}` : window)
    .limit(20);

  return ((data ?? []) as DupCandidate[]).some((c) =>
    isDuplicate(c, { amount: p.amount, type: p.type, occurredAt: p.occurredAt, ref: p.ref, bank: p.bank }),
  );
}

async function saveRaw(
  db: SupabaseClient,
  userId: string,
  o: {
    input: IngestInput; sender: string | null; body: string; receivedAt: Date;
    status: "parsed" | "review" | "unread" | "duplicate" | "ignored";
    reason?: string; txn?: ParsedTxn; plain?: boolean;
  },
): Promise<string | null> {
  const { data, error } = await db
    .from("raw_messages")
    .insert({
      user_id: userId,
      channel: o.input.channel,
      sender: o.sender,
      subject: o.input.subject ? sanitizeForStorage(o.input.subject).slice(0, 200) : null,
      received_at: o.receivedAt.toISOString(),
      body_enc: o.body ? encryptText(o.plain ? o.body : sanitizeForStorage(o.body)) : null,
      parse_status: o.status,
      parse_result: o.txn
        ? { template: o.txn.template, amount: o.txn.amount, type: o.txn.type, merchant: o.txn.merchant, ref: o.txn.ref, reason: o.reason }
        : { reason: o.reason },
      confidence: o.txn?.confidence ?? null,
    })
    .select("id")
    .single();
  if (error) throw new Error(`Gagal menyimpan pesan mentah: ${error.message}`);
  return data.id;
}

function parseDate(s: string | null | undefined): Date | null {
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}
