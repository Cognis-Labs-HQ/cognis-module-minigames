# Hasil, tantangan dan penghargaan

**Cabang fitur** `games-ranked-progression`

## Selesaikan permainan untuk mendapatkan XP

Periksa hasil terbaru, target harian dan mingguan, lencana serta peringkat bulanan. Kamu bisa menyembunyikan peringkat di sini. Pilih pengganda sebelum bermain solo. Pengganda hanya menambah XP untuk permainan itu.

## Duel peringkat / Wilayah peringkat

Pilih Duel 1 lawan 1 atau Wilayah 4 lawan 4. Konfirmasi dalam 30 detik. Kamu bisa memilih untuk menampilkan peringkat bulanan. Keluar dari pertandingan mengurangi nilai.

## Pertandingan peringkat yang bervariasi dan dapat dipulihkan

Kedua format memakai rotasi harian lima kelompok soal angka. Jika pembuatan ruang gagal, konfirmasi terakhir tetap bisa diulang. Jika respons hilang, status diperiksa tanpa mengulang perubahan.

## Pertahankan jawaban dan perjelas hasil

Penyambungan ulang pemain memperbarui daftar tanpa menghapus draf jawaban. Pertandingan peringkat menampilkan hasil pemain atau timnya. Gangguan koneksi sementara memicu pemeriksaan konektivitas dan pembacaan status kursi tanpa mengulang perubahan.

## Pertahankan akun peserta yang masuk

Pemilik akun tetap menggunakan akunnya saat bergabung lewat tautan langsung dan dapat memperoleh XP santai; tamu tidak menerima hadiah akun.

## Pertahankan jawaban saat memilih strategi

Respons strategi hanya memperbarui kontrol strategi dan daftar pemain. Jawaban cepat menunggu konfirmasi dan tidak terkirim ke ronde berikutnya.

## Penghapusan akun saat permainan aktif

Penghapusan akun membersihkan status permainan aktif dan mencegah penyelesaian pertandingan membuat ulang peringkat yang telah dihapus.

## Variasi peringkat dan pembatalan yang andal

Kedua format peringkat memakai sembilan dek yang tidak bergantung bahasa. Pembatalan saat pencarian peringkat berlangsung mencegah masuk antrean terlambat.

## Pertahankan imbalan dan hasil pengunduran diri yang adil

Keluar dari ruang yang sudah selesai tidak menghapus imbalan yang diperoleh, meskipun perhitungan masih berlangsung. Dalam Territory berperingkat, jika kedua tim mengundurkan diri bersamaan, pemain yang tersisa mendapat hasil seri, sedangkan setiap pemain yang mengundurkan diri kehilangan rating. Jika waktu pertandingan habis tanpa pemenang peta, hasilnya seri. Pemain yang mengundurkan diri melihat hasil pengunduran dirinya.

## Pulihkan permainan solo yang terputus

Respons ronde yang hilang tidak lagi membuat penghitung waktu atau umpan balik macet. Sesi terverifikasi yang sama dipulihkan tanpa mengulangi langkah.

## Kontrol peringkat tetap responsif

Pembaruan antrean mengubah hitung mundur tanpa mengganggu fokus atau tekanan tombol Siap dan Batal. Notifikasi mengumumkan setiap konfirmasi baru.

## Latihan Pustaka langsung dan susunan kalimat

Modul bahasa dapat menerbitkan `<moduleId>:gameSource` versi 1 berupa objek dengan fungsi `read(actor)` yang mengembalikan `{ games }`. Gunakan ID akun dan peran terverifikasi hanya melalui kontrak otorisasi Pustaka host. ID permainan diawali `library-`; daftar kosong diperbolehkan jika tidak ada konten yang cocok. Dek yang valid tidak terpengaruh dek yang tidak valid, dan katalog tidak memuat jawaban. Berbeda dengan gamePack publik, sumber ini dibaca ulang per akun dan tidak digunakan untuk ruang, peringkat, atau XP. Mulai dan mulai ulang mengambil dek baru; ronde yang sudah dimuat tetap di peramban dan tidak disimpan. Bengkel Kalimat (`sequence`) menyusun kalimat tepat dari 2–24 segmen kata Unicode dengan spasi dan tanda baca, sendiri tanpa batas waktu. Latihan Pustaka menunggu pilihan Berikutnya setelah umpan balik. Pengulangan membaca ulang dek yang diizinkan, memilih hanya pasangan salah yang tidak berubah dan masih terlihat, serta menyimpan skor baru dan daftar kesalahan hanya di peramban.

## Latihan Perpustakaan lengkap yang diizinkan

Dek sumber permainan langsung mempertahankan semua pasangan tervalidasi melebihi 1.000. Rute detail terautentikasi mengembalikan dek lengkap untuk latihan solo; katalog tanpa jawaban dan konten privat tidak masuk ruang atau progres.

## Komit

- [a48f094](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/a48f094f1b6c8dbe78a55a7104637d5298d58e57)
- [6a9dcbf](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/6a9dcbf5de77a35d9befe737de42b2d93cfb51aa)
- [91fd144](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/91fd144eaf9087f9f894df9e93de8390b5bffeb8)
- [9a71486](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/9a714860243edfe5a28161c63d3a3f4702b74d91)
- [1988f04](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/1988f042a58ddd37804f3c043864e346108b2d3d)
- [25a8b18](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/25a8b1807a1c67693ec7f6a2c0c528ce91fd3ebc)
- [18de4e0](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/18de4e083474c7566b30f45e033ae5baa82a0429)
- [b98e17b](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/b98e17b4746a138b509f23b8ba6eedc7f409b2a6)
- [d629e05](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/d629e05a38dfdcdbac243ce7551bd29c8e6cc866)
- [257d80d](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/257d80da9e3a83d6b46f6ace16b21f8fdbc660b3)
- [af23f56](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/af23f5610015ddeabdb2451b382ed8c70e481930)
- [0e3e7cf](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/0e3e7cf4bb3cfae85d62ba390863e8c051902370)
- [2a9472e](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/2a9472eefebd074ca7fb4262954ecc878ebb63db)
- [41049ae](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/41049ae59a0d929286ef6a4f4f49f1386f79c1b3)
- [e441b4c](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/e441b4c5c129f9df8b478aad65d7fa237f421534)
- [4b3b6c3](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/4b3b6c3b6d122145c0c4c8f40396eec22564144b)
- [dfe21dc](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/dfe21dc8190cfc42c2a6b1c88122bedd0651473b)
- [b3f2ea8](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/b3f2ea8c25329169947e51aa950bcb37b38de704)
- [da1dce4](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/da1dce402c74f2e0910aaf304b61b7b5ca4d1a8f)
- [7b71339](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/7b71339186d21ba7c655a345fe2d3e51bc9fe9f0)
