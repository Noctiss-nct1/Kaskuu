import { akun } from "./akun";
import { aksi } from "./aksi";
import { cicilan } from "./cicilan";
import { menu } from "./menu";
import { tabungan } from "./tabungan";
import { transaksi } from "./transaksi";

/** Kamus Indonesia → Inggris, digabung dari berkas per area. */
export const EN: Record<string, string> = { ...menu, ...transaksi, ...cicilan, ...aksi, ...akun, ...tabungan };
