# Referensi Paket Permainan

Permainan menemukan paket CTX publik berversi saat membaca katalog. Urutan pemuatan modul bebas.

## Antarmuka

Katalog tersedia di `/games`. Tautan permainan mengikuti `/games/{module}/{game}/{mode}`. API dengan autentikasi mengembalikan metadata tanpa jawaban.

Jawaban sesi terverifikasi tetap di server. Ruang dan antrean berjalan dalam satu proses. Buku besar menyimpan hadiah dan basis data menyimpan nilai bulanan. Peringkat tersembunyi sampai diaktifkan. Target harian berganti tengah malam UTC dan target mingguan setiap Senin.

Aksi state solo yang terautentikasi membaca sesi saat ini berdasarkan ID tanpa menaikkan revisinya. Setelah respons langkah tidak pasti, klien memeriksa koneksi dan meminta status alih-alih mengulangi langkah. Waktu pemulihan adalah 60 detik.

Permainan peringkat memakai rotasi sembilan dek milik modul yang tidak bergantung bahasa berdasarkan hari UTC, dengan sepuluh ronde pilihan ganda terjadwal dan babak penentu Wilayah jika perlu. Kegagalan membuat ruang memungkinkan konfirmasi terakhir diulang. Setelah respons yang tidak pasti, peramban memeriksa status antrean tanpa mengulang perubahan. Membatalkan pencarian peringkat yang belum selesai membuang hasilnya. Pencarian yang melewati batas bulan UTC harus diulang pada musim baru. Pembaruan antrean mengubah hitung mundur tanpa mengganggu fokus atau tekanan tombol Siap dan Batal. Notifikasi mengumumkan setiap konfirmasi baru.

Pembaruan daftar pemain saja mempertahankan kontrol jawaban aktif pada ronde yang sama. Hasil peringkat menunjukkan hasil pemain saat ini atau timnya. Gangguan server atau koneksi sementara memicu pemeriksaan konektivitas bersama dan pembacaan ulang setiap tiga detik dalam batas waktu kursi; perubahan tidak diulang. Pada host yang kompatibel, tampilan pertandingan langsung ditangguhkan sementara saat terputus tanpa membuka konten permainan offline atau mengulang tindakan.

Akses akun melalui tautan memakai `share:liveAccount` untuk memeriksa akun terverifikasi dan ID Bagikan yang baru diselesaikan jika tidak ada izin pengguna langsung. Kursi yang sudah ada memeriksa autentikasi akun pada setiap tindakan; tautan yang dicabut atau kedaluwarsa tidak menerima kursi baru.

Alur penghapusan akun yang dikonfirmasi host mengeluarkan akun dari ruang aktif, sesi solo, dan antrean peringkat. Pertandingan peringkat yang sedang berlangsung berakhir sebagai kekalahan karena keluar; hasil peserta lain dipertahankan tanpa membuat ulang peringkat akun yang dihapus. Penulisan peringkat atau preferensi yang sudah dimulai ditunggu sebelum catatan dihapus. Rute ruang dan progres yang terautentikasi memeriksa akses kembali setelah membaca badan permintaan terbatas.

Gambar peramban Permainan berada di `ui/assets/` dan disajikan melalui registrasi UI statis modul pada `/static/modules/minigames/assets/`. Navigasi mendaftarkan tautan tetap melalui `ui:navbarLinks`; label dan kategori pencarian memakai bundel XML Permainan dalam bahasa tampilan saat ini. Undangan menggunakan `share:uiGateway.mountTrigger` dan `share:openPopup` dengan kapabilitas partisipasi terbatas. Kode ruang hanya menghubungkan kembali peserta yang memiliki kursi; Permainan tidak membuat token berbagi sendiri.

- `GET /api/v1/modules/minigames/games`
- `minigames:read` → `validate`, `resolve`, `present`
- `minigames:client` → `minigames:load`, `minigames:play`
- `ui:reuse` → `registerSearchIndex`
- `ui:navbarLinks`, `ui:tutorials`
- `share:uiGateway`, `share:openPopup`
- `POST /api/v1/modules/minigames/rooms` → `minigames:room` (JSON)
- `create` (key, mode, difficulty, style), `join`, `start`, `poll`, `answer` (round, value), `boost` (round), `leave`
- `{"action":"create","key":"minigames/roman","mode":"choice","difficulty":"easy","style":"race"}`
- `POST /api/v1/modules/minigames/participation` → `share:liveGuest`, `share:liveAccount`, `share:resolveUserAccess`
- `POST /api/v1/modules/minigames/progression` → `minigames:progression`, `engagement:recordActivity`, `engagement:ledger`, `engagement:achievements`, `engagement:leaderboards`, `db:executor`

## Konfigurasi

Tambahkan kapabilitas dengan ID modul sebenarnya ke daftar `capabilities` di manifes penyedia. Terbitkan berkas JSON saat modul dimulai. Modul tidak perlu bergantung pada UUID Permainan.

```json
{
    "games": [
        {
            "id": "kana",
            "title": "Hiragana",
            "pairs": [
                ["あ", "a"],
                ["い", "i"],
                ["う", "u"]
            ]
        }
    ]
}
```

```js
import pack from "./games.json" with { type: "json" };

export function bootstrapModule(ctx) {
    const id = ctx.moduleId + ":gamePack";
    ctx.getCapability("system:contracts").define(id, {
        version: 1,
        kind: "object",
        members: { games: "object" },
        description: "Hiragana practice",
    });
    ctx.contributePublicCapability(id, pack);
}
```

Gunakan huruf kecil, angka, dan tanda hubung untuk ID tetap. Paket berisi 1–100 permainan dengan ID unik dan masing-masing 2–1000 pasangan pertanyaan dan jawaban unik. Judul dapat berupa teks atau peta bahasa dengan bahasa Inggris. Tag membantu pencarian. Pilih dua ronde hingga sebanyak jumlah pasangan. Nilai bawaan adalah sepuluh atau semua pasangan jika lebih sedikit.

`"modes": ["choice", "recall", "match"], "rounds": 3, "tags": ["日本語"]`

## Perilaku

Modul menormalkan layanan terjemahan host pada batas modul dan menggunakan translate untuk katalog, lobi, halaman peserta bersama, dan panduan. Kedua kontrak host mempertahankan bahasa pilihan dan galat kunci yang hilang.

Mengeluarkan peserta lain saat ronde masih dapat dijawab memperbarui kontrol strategi dan peringkat tanpa mengganti papan jawaban atau pewaktu. Pergantian ronde atau pengiriman jawaban tetap mengganti papan lama.

Panduan Benteng menyorot tombol peran di lobi dan tombol tindakan sebelum menjawab gelombang, pada halaman biasa maupun bersama. Perannya tetap, sedangkan tindakan dipilih kembali sebelum mengirim jawaban. Panduan tidak menjeda pertandingan.

Panduan Wilayah menyorot petak yang dapat dipilih pada halaman ruangan biasa dan bersama. Pencabutan undangan mencegah penerimaan baru, tetapi peserta terautentikasi dengan kursi yang masih disimpan dapat kembali dalam masa tenggang tanpa izin Bagikan baru. Kursi yang dihapus atau kedaluwarsa tetap tidak tersedia.

Tampilan peserta bersama memasang panduan melalui ui:tutorials dengan allowGuest dan awal otomatis dinonaktifkan. Langkah dibatasi pada kontrol peserta yang terlihat dan mengizinkan interaksi bebas. Host menyimpan penyelesaian hanya untuk akun terautentikasi. Perubahan strategi pada ronde yang sama mengganti kontrol strategi dan peringkat tanpa mengganti papan jawaban. Kegagalan pemeriksaan sementara dicatat tanpa pemberitahuan; kegagalan terminal dilaporkan.

Panduan menunggu tampilan awal permainan, umpan balik, ronde, dan hasil. Setiap penantian terikat pada langkah aktif. Melewati tindakan setelah umpan balik juga melewati panduan ronde yang tersisa.

Terbitkan larik permainan yang tetap. Validasi dilakukan untuk seluruh paket. Gunakan beberapa mode pada pasangan yang sama. Orbit menerima jawaban hingga 16 unit UTF-16 dan tiles menerima 2–32. Kepingan tidak memisahkan grafem Unicode. Misteri bawaan memakai sasaran pelabuhan dalam daftar mode.

Tuan rumah mengundang pengguna atau tamu lewat Bagikan dan memulai setelah pemain cukup. Gunakan kode ruang untuk kembali ke kursi yang sudah ditempati dalam 60 detik. Ruang ditutup jika tuan rumah tidak kembali dalam 60 detik. (2–8 / 4–24 / 2–24)

Untuk misteri khusus, simpan gambar di direktori UI modul terdaftar di bawah `assets/` dan tambahkan adegan ke permainan. Nama sasaran harus sama dengan jawaban. Persegi panjang menyatakan pusat x, pusat y, lebar, dan tinggi dalam persen. Pakai 2–64 sasaran di dalam gambar. URL eksternal tidak diterima.

```json
{
    "id": "desk",
    "title": "Desk",
    "modes": ["mystery"],
    "pairs": [
        ["Read", "book"],
        ["Write", "pen"]
    ],
    "scene": {
        "image": "assets/desk.webp",
        "targets": { "book": [50, 50, 20, 10], "pen": [20, 10, 10, 10] }
    }
}
```

Gunakan pasangan untuk kosakata, cara baca, atau konversi. Untuk pengurutan atau latihan menyimak, tambahkan strategi, kontrol, skema, panduan terjemahan, dan pengujian bersama. Data yang tidak kompatibel memerlukan versi kontrak baru.

### Enam permainan bawaan

Permainan memuat enam dek ini secara otomatis dari [workshop.json](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/data/games/workshop.json)

- **Patroli Kana** (`orbit`, `memory`, `choice`) Hafalkan bentuk huruf lalu tembak hiragana yang sesuai. Tingkat Mahir menambah pengecoh dan mempersingkat waktu terbang.
- **Laboratorium Unsur** (`verdict`, `recall`, `orbit`) Periksa kecocokan lambang dan nama unsur, lalu ketik dengan kapitalisasi yang tepat. Tambahkan waktu untuk rekan saat menemukan lambang asing.
- **Gerbang Keberangkatan** (`tiles`, `recall`, `match`) Susun kode bandara tiga huruf. Mulailah dengan mencocokkan tujuan sebelum berlomba mengeja.
- **Kapsul Waktu** (`choice`, `verdict`, `recall`) Periksa tahun peristiwa dengan pilihan tahun lain dari paket. Lanjutkan dengan mengetik tahun tanpa pilihan.
- **Tim Kompas** (`match`, `choice`, `orbit`) Cocokkan sudut dengan arah mata angin lalu bernavigasi bersama dalam ronde cepat. Sudut yang berdekatan menjadi pengecoh.
- **Jaga Malam Bahasa Jepang** (`mystery`) Ikuti petunjuk bahasa Jepang di gambar pelabuhan. Tingkat Mudah menandai sasaran. Pemain yang selesai lebih awal dapat menambah waktu pencarian tim.

### Latihan Pustaka langsung dan susunan kalimat

Modul bahasa dapat menerbitkan `<moduleId>:gameSource` versi 1 berupa objek dengan fungsi `read(actor)` yang mengembalikan `{ games }`. Gunakan ID akun dan peran terverifikasi hanya melalui kontrak otorisasi Pustaka host. ID permainan diawali `library-`; daftar kosong diperbolehkan jika tidak ada konten yang cocok. Dek yang valid tidak terpengaruh dek yang tidak valid, dan katalog tidak memuat jawaban. Dek Perpustakaan langsung mempertahankan semua pasangan yang tervalidasi dan diizinkan, termasuk dek dengan lebih dari 1.000 pasangan. Setiap latihan mengambil sampel dari seluruh dek. Batas eksplisit gamePack publik statis tetap berlaku. Berbeda dengan gamePack publik, sumber ini dibaca ulang per akun dan tidak digunakan untuk ruang, peringkat, atau XP. Mulai dan mulai ulang mengambil dek baru; ronde yang sudah dimuat tetap di peramban dan tidak disimpan. Bengkel Kalimat (`sequence`) menyusun kalimat tepat dari 2–24 segmen kata Unicode dengan spasi dan tanda baca, sendiri tanpa batas waktu. Latihan Pustaka menunggu pilihan Berikutnya setelah umpan balik. Pengulangan membaca ulang dek yang diizinkan, memilih hanya pasangan salah yang tidak berubah dan masih terlihat, serta menyimpan skor baru dan daftar kesalahan hanya di peramban.

## Keamanan

Selesaikan permainan untuk mendapatkan XP. Setiap level membutuhkan 100 XP lebih banyak. Pilih pengganda sebelum bermain solo. Pengganda hanya menambah XP untuk permainan itu.

Pemilik berbagi dapat mencabut undangan permainan bahkan jika ruang penuh atau ditutup. Pencabutan menolak peserta baru tanpa menghapus kursi dengan kredensial yang sah.

## Referensi

- [ui/reuse/rounds.js](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/ui/reuse/rounds.js)
- [ui/games/modes.js](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/ui/games/modes.js)
- [api/rooms/index.js](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/api/rooms/index.js)
- [ui/reuse/room.js](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/ui/reuse/room.js)
- [manifest.json](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/manifest.json)
- [bootstrap.js](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/bootstrap.js)
- [api/catalog/validate.js](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/api/catalog/validate.js)
- [ui/games/engine.js](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/ui/games/engine.js)
- [ui/navbar.js](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/ui/navbar.js)
- [data/games/schema.json](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/data/games/schema.json)
- [data/games/english.json](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/data/games/english.json)
- [data/games/japanese.json](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/data/games/japanese.json)
