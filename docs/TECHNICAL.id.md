# Referensi Paket Permainan

Permainan menemukan paket CTX publik berversi saat membaca katalog. Urutan pemuatan modul bebas.

## Antarmuka

Katalog tersedia di `/games`. Tautan permainan mengikuti `/games/{module}/{game}/{mode}`. API dengan autentikasi mengembalikan metadata tanpa jawaban. Tambahkan `?game=minigames/roman` untuk mengambil satu permainan lengkap.

- `GET /api/v1/modules/minigames/games`
- `minigames:read` → `validate`, `resolve`, `present`
- `minigames:client` → `minigames:load`, `minigames:play`
- `ui:reuse` → `registerSearchIndex`, `ui:navbarLinks`, `ui:tutorials`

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

Mode bawaan membuat pilihan dari jawaban lain. Mode ketik membandingkan teks NFC secara persis setelah membuang spasi luar. Mode pasangan menampilkan hingga empat pasangan. Tiap mode memiliki kartu yang dapat dicari. Cognis menghapus pendaftaran saat modul dinonaktifkan. Ronde berjalan memakai salinannya sendiri.

Gunakan pasangan untuk kosakata, cara baca, atau konversi. Untuk pengurutan atau latihan menyimak, tambahkan strategi, kontrol, skema, panduan terjemahan, dan pengujian bersama. Data yang tidak kompatibel memerlukan versi kontrak baru.

## Keamanan

Terbitkan hanya materi yang boleh dilihat semua pengguna yang masuk. Jawaban dikirim ke peramban dan skor tetap lokal. API memeriksa autentikasi, mengisolasi paket bermasalah, dan antarmuka menampilkan markah sebagai teks.

## Referensi

- [manifest.json](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/manifest.json)
- [bootstrap.js](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/bootstrap.js)
- [api/catalog/validate.js](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/api/catalog/validate.js)
- [ui/games/engine.js](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/ui/games/engine.js)
- [ui/navbar.js](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/ui/navbar.js)
- [data/games/schema.json](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/data/games/schema.json)
- [data/games/english.json](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/data/games/english.json)
- [data/games/japanese.json](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/data/games/japanese.json)
