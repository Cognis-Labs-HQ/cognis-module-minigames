# Referensi Paket Permainan

Permainan menemukan paket CTX publik berversi saat membaca katalog. Urutan pemuatan modul bebas.

## Antarmuka

Katalog tersedia di `/games`. Tautan permainan mengikuti `/games/{module}/{game}/{mode}`. API dengan autentikasi mengembalikan metadata tanpa jawaban. Tambahkan `?game=minigames/roman` untuk mengambil satu permainan lengkap.

- `GET /api/v1/modules/minigames/games`
- `minigames:read` → `validate`, `resolve`, `present`
- `minigames:client` → `minigames:load`, `minigames:play`
- `ui:reuse` → `registerSearchIndex`
- `ui:navbarLinks`, `ui:tutorials`
- `POST /api/v1/modules/minigames/rooms` → `minigames:room` (JSON)
- `create` (key, mode, difficulty, style), `join`, `start`, `poll`, `answer` (round, value), `boost` (round), `leave`
- `{"action":"create","key":"minigames/roman","mode":"choice","difficulty":"easy","style":"race"}`
- `POST /api/v1/modules/minigames/participation` → `share:liveGuest`, `share:resolveUserAccess`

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

Untuk misteri khusus, simpan gambar di folder ui modul dan tambahkan adegan ke permainan. Nama sasaran harus sama dengan jawaban. Persegi panjang menyatakan pusat x, pusat y, lebar, dan tinggi dalam persen. Pakai 2–64 sasaran di dalam gambar. URL eksternal tidak diterima.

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
        "image": "art/desk.webp",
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

## Keamanan

Terbitkan hanya materi latihan umum untuk pengguna yang masuk. Tautan permainan dapat mengambil jawaban. Nilai, XP, dan hasil jangka panjang tidak disimpan. ID akun dan jawaban tidak masuk log ruang.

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
