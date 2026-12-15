/** Tujuan setelah masuk: hanya jalur internal ("/..." bukan "//..." dan bukan "/\..."). */
export function safeNext(next: string | null | undefined): string {
  return next && /^\/(?![/\\])/.test(next) ? next : "/";
}
