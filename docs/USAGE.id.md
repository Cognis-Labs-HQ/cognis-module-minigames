# Penggunaan

Contoh yang dapat dipasang untuk membuat ekstensi Cognis dengan data dan antarmuka sendiri.

## Prasyarat

Administrator harus memasang dan mengaktifkan modul. Masuk sebelum membuka halaman contoh.

## Contoh

1. Aktifkan Module Template dan masuk dengan akun biasa.
2. Buka `/showcase`, masukkan `Latihan membaca` sebagai judul lalu kirim. Panjang judul setelah spasi tepi dihapus harus 1–120 karakter.
3. Segarkan daftar atau buka kembali halaman. Item tersimpan muncul untuk akun yang sama, terbaru lebih dahulu. Akun lain melihat itemnya sendiri.

CLI memakai API dengan cakupan akun yang sama:

```sh
cognisctl modules:module-template:create Latihan membaca
cognisctl modules:module-template:list
```

Pembuatan mengembalikan ID baru dan judul. Perintah daftar hanya membaca item tersimpan, bukan memasukkan data contoh.

Untuk membuat produk baru, buat repositori dari templat GitHub ini. Tetapkan UUID produk baru, ganti ID modul, terjemahan, metadata, dan gambar, serta pertahankan kontrak host yang didokumentasikan. Jalankan `npm install`, `npm test`, `npm run lint`, dan `npm run check:docs` di checkout tersebut. Setelah perubahan paket terakhir, jalankan `npm run manifest:hashes` dan `npm run check:manifest`. Jangan mengubah UUID produk yang sudah ada saat memperbarui.

## Hasil yang Diharapkan

Item tampil dalam daftar modul; perintah terautentikasi dan tampilan peramban membaca item tersimpan yang sama.

## Pemecahan Masalah

Jika halaman contoh tidak tersedia, minta administrator memeriksa aktivasi modul serta layanan basis data dan autentikasi yang dibutuhkan.
