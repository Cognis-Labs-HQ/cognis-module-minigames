# Referensi Teknis

Module Template mengimplementasikan daftar per akun dengan halaman Composer, API terautentikasi, perintah terpasang, dan alur penyimpanan bertahap. Kodenya menjadi titik awal yang dapat dijalankan untuk modul eksternal baru.

## Antarmuka

`/showcase` memasang formulir dan daftar terlokalisasi untuk pengguna masuk. `GET /api/v1/modules/module-template/items` mengembalikan `{data: [{id, title, createdAt}]}` milik akun terautentikasi, terbaru dahulu. `POST` ke rute yang sama menerima `{title}` dan menghasilkan `201` dengan `{data: {id, title, ownerId}}`.

Kemampuan ctx `module-template:listItems(ownerId)` memakai layanan yang sama; pemanggil memberikan identitas akun terverifikasi. `module-template:listItems` dan `module-template:createItems` menjalankan tahap `validate`, `execute`, dan `present`. Judul dipangkas dan harus sepanjang 1–120 karakter. JSON, bentuk badan, ukuran, atau judul tidak valid menghasilkan `400`; identitas hilang `403`; kegagalan tak terduga `500` yang aman. JSON dibatasi 16 KiB.

### Sintaks perintah terpasang

```text
cognisctl modules:module-template:list
cognisctl modules:module-template:create <title>
```

## Konfigurasi

Contoh ini tidak memiliki formulir preferensi administrator. `auth:requireAuth` dan `db:executor` wajib; manifes juga menyatakan kemampuan peramban untuk Composer, navigasi, log, dan toast. `module_template_items` menyimpan `id`, `title`, `owner_id`, dan `created_at` melalui executor basis data host. UUID dibuat secara kriptografis.

## Perilaku

`bootstrap.js` mendaftarkan UI, API, dan kemampuan daftar dalam cakupan modul. Skema diinisialisasi sebelum setiap aksi penyimpanan. Kartu Composer tunggal memakai `max: "full"`; penumpukan responsif, ukuran teks, dan tema dikelola Composer. Setiap pemasangan membatalkan yang sebelumnya, meneruskan sinyal halaman host, dan menghentikan permintaan/listener saat keluar. Pembuatan berhasil memuat ulang daftar dan menampilkan toast terlokalisasi.

Menonaktifkan melepas registrasi tetapi mempertahankan item. `uninstallModule(ctx, {deleteContent})` menghapus item modul hanya bila diminta. Produk turunan harus mengganti UUID templat sekali serta memperbarui ID, namespace, gambar, dan metadata; UUID produk dipertahankan saat pembaruan. Repositori templat tidak membuat changelog; produk turunan memakai satu set cabang terlokalisasi.

## Keamanan

Rute HTTP memperoleh `ownerId` dari klaim terverifikasi, bukan data permintaan, dan daftar selalu difilter menurut pemilik. Pemanggil kemampuan adalah integrasi server tepercaya yang harus memberikan pemilik terverifikasi. Kueri memakai executor tersuntik dan tabel modul tanpa mengimpor driver konkret. Judul yang ditampilkan di-escape. Log dan galat pengguna memakai kemampuan host.

## Referensi

- [manifest.json](https://github.com/Cognis-Labs-HQ/cognis-module-template/blob/HEAD/manifest.json)
- [bootstrap.js](https://github.com/Cognis-Labs-HQ/cognis-module-template/blob/HEAD/bootstrap.js)
- [Cognis](https://github.com/Cognis-Labs-HQ/Cognis/blob/HEAD/src/docs/modules/external/TECHNICAL.en.md)

- [api/index.js](https://github.com/Cognis-Labs-HQ/cognis-module-template/blob/HEAD/api/index.js)
- [api/routes/items/index.js](https://github.com/Cognis-Labs-HQ/cognis-module-template/blob/HEAD/api/routes/items/index.js)
- [api/store.js](https://github.com/Cognis-Labs-HQ/cognis-module-template/blob/HEAD/api/store.js)
- [ui/app.js](https://github.com/Cognis-Labs-HQ/cognis-module-template/blob/HEAD/ui/app.js)
- [cli/index.js](https://github.com/Cognis-Labs-HQ/cognis-module-template/blob/HEAD/cli/index.js)

- [Standar modul dan dokumentasi host](https://github.com/Cognis-Labs-HQ/Cognis/blob/HEAD/src/docs/standard/TECHNICAL.id.md)
