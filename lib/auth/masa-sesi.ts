/**
 * Masa berlaku sesi login, menurut kotak "Ingat saya".
 *
 *   dicentang   → cookie bertahan 30 hari, tetap masuk walau peramban ditutup
 *   tidak       → cookie sesi peramban (hilang saat peramban ditutup), token 12 jam
 *
 * Sesi guru & karyawan memeriksa ulang akunnya ke database tiap permintaan,
 * jadi akun yang dinonaktifkan tetap langsung kehilangan akses walau sesinya panjang.
 */
export const HARI_INGAT = 30

export function masaSesi(ingat: boolean): { kedaluwarsa: string; maxAge: number | undefined } {
  return ingat
    ? { kedaluwarsa: `${HARI_INGAT}d`, maxAge: 60 * 60 * 24 * HARI_INGAT }
    : { kedaluwarsa: '12h', maxAge: undefined }
}
