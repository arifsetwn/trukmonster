# Monster Stunt Arena — Rencana pengembangan

Acuan PRD Monster Stunt Arena v0.1, terutama bagian 10–14. Urutan telah disesuaikan dengan arahan terbaru. Game dikerjakan dahulu. Benchmark dan kompatibilitas TV menjadi tahap terakhir. Checklist berikut adalah kriteria penerimaan PRD. Bukti implementasi dan batas pengujian tersedia di README.md.

Target MVP ialah satu pemain dapat memindai QR, menyetir dengan HP, melakukan atraksi selama 120 detik, melihat skor, lalu bermain lagi di browser Samsung DU7000. Nama, parameter permainan dan pilihan mesin fisika masih mengikuti usulan PRD. Estimasi 4–5 minggu untuk satu pengembang berpengalaman, bergantung pada akses TV, HTTPS dan hasil uji.

## Fase 1 — Mengemudi dengan HP
**S1 · 1 minggu · FR02, FR03, FR04 awal, FR11**

- [ ] Hubungkan /game dan /controller melalui QR HTTPS, kode enam digit dan Socket.IO. Batasi satu HP per ruang. Validasi peran, token, urutan pesan, roundId, rentang input dan laju kirim. Bersihkan ruang saat host keluar.
- [ ] Implementasikan izin sensor, kalibrasi netral, kemudi miring, recenter setelah rotasi, tombol multitouch dan kemudi sentuh jika izin ditolak. Sediakan keyboard sebagai sumber alternatif. Aktifkan hanya satu sumber sekaligus.
- [ ] Uji cannon-es RaycastVehicle di bidang datar dengan empat roda, suspensi, gas, rem, mundur dan kamera dasar. Gunakan langkah fisika 1/60 detik, maksimal empat sublangkah per frame. Rem mengalahkan gas.
- [ ] Kirim keadaan terbaru 20 Hz. Uji pelepasan tombol, layar kehilangan fokus dan putus koneksi. Netralkan input dalam 250 ms, jeda otomatis paling lambat 1,5 detik, beri waktu sambung ulang 15 detik. Lanjutkan setelah HP siap, kalibrasi ulang dan konfirmasi host.

**Syarat lanjut** — Pemain bisa menyetir di TV dari HP tanpa gas terkunci atau aksi lama terulang. Kode salah dan HP kedua ditolak. Pengukuran B2 dan B4 dijadwalkan di fase akhir.

## Fase 2 — Arena dan kendaraan yang bisa dimainkan
**S2 · 1 minggu · FR04 final, FR05, FR07, bagian reset FR10**

- [ ] Buat Thunder Ox dan stadion Thunder Yard orisinal sekitar 70 × 60 m. Sediakan area start, tiga bentuk ramp, area pendaratan, Drift Bowl, Crush Yard dan pagar. Catat sumber aset.
- [ ] Sesuaikan suspensi, grip, collider dan kamera pengikut. Uji lompatan dari ketiga ramp, sudut dekat pagar dan pendaratan. Pastikan kendaraan tidak menembus permukaan.
- [ ] Ubah mesh dan collider tiap objek unik sekali per ronde saat benturan memenuhi ambang 4 m/s. Batasi fragmen visual. Uji reset manual dan otomatis saat terbalik, macet atau keluar arena ke titik aman tanpa momentum tersisa.
- [ ] Pada fase akhir, jalankan B2 lengkap selama 60 detik per profil dengan tiga ramp dan beban 10/20 benda dinamis. Verifikasi G0 dengan aset aktual dan pairing aman di TV.

**Syarat lanjut** — Ketiga ramp bisa dilalui, pendaratan terlihat jelas, objek yang rusak tidak aktif kembali dan reset tidak membuat truk tersangkut. Jika fisika gagal, perbaiki sebelum menyetel aturan skor.

## Fase 3 — Ronde lengkap dan skor
**S3 · 1 minggu · FR06, FR08, FR09, FR10 final, FR12**

- [ ] Hubungkan lobi, pairing, kalibrasi, tutorial tanpa waktu/skor yang bisa dilewati, hitung mundur 3 detik, permainan 120 detik aktif, jeda, hasil dan main lagi. Sediakan navigasi remote dan tombol layar.
- [ ] Hitung Destruction, Big Air, Perfect Landing, Drift dan Donut dari keadaan fisika di host. Uji ID per kejadian dan ronde, pendaratan sah, pembatalan saat reset serta larangan skor ganda Drift dan Donut dalam satu episode.
- [ ] Uji combo tepat 4 detik dan lewat 4 detik, batas ×5, jeda manual dan putus koneksi. Verifikasi contoh PRD menghasilkan 1.400 poin saat berantai dan 600 poin saat terpisah.
- [ ] Uji nitro awal 50, tambahan 10 per atraksi sah, maksimum 100 dan konsumsi 25/detik saat gas aktif dan roda menapak. Hentikan saat mengerem, terbang atau jeda.
- [ ] Tampilkan HUD dan hasil termasuk rincian atraksi, combo terbaik, jumlah objek hancur, kecepatan puncak dan rekor sesi. Uji batas waktu, reset tanpa menghentikan timer, hasil final sekali dan retry yang membersihkan keadaan ronde sambil mempertahankan rekor sesi.

**Syarat lanjut** — Satu ronde penuh hingga main lagi berhasil dengan HP dan remote. Tes unit, integrasi dan alur otomatis desktop lulus. Jadwalkan pengujian TV asli di fase terakhir.

## Fase 4 — Pengayaan opsional setelah MVP
**P1 · di luar estimasi MVP · FR14–FR15**

- [ ] Tambahkan wheelie, frontflip, backflip dan double backflip. Uji validasi per episode dan pendaratan untuk flip. Berikan hanya tingkat flip tertinggi.
- [ ] Tambahkan audio mesin, benturan, sorak, efek atraksi, kontrol volume, mute dan getaran jika tersedia. Mulai audio setelah interaksi pengguna.
- [ ] Ulangi tes skor, performa, latensi dan stabilitas sebelum mengaktifkan fitur tambahan.

Multiplayer simultan, leaderboard daring, dunia terbuka dan rendering native 4K tetap di luar cakupan.
## Fase 5 — Uji kelayakan browser TV
**S0 · 2–3 hari · FR01**

- [ ] Siapkan TypeScript, Vite dengan target Chrome 108, Three.js, Node/Express, lockfile dan HTTPS tepercaya. Buat halaman /benchmark yang bisa dibuka tanpa HP.
- [ ] Jalankan B0 di TV asli sebelum memuat game. Periksa TLS, WebGL 2, kompilasi shader dan geometri sederhana. Catat model, firmware, user agent, viewport, buffer aktual dan ritme requestAnimationFrame.
- [ ] Jalankan B1 pada 540p dan 720p dengan variasi 10/25/50 ribu segitiga dan 40/60 draw call. Ukur setiap kombinasi selama 30 detik setelah pemanasan 5 detik. Ekspor JSON lokal berisi FPS per jendela, interval frame p95/p99 dan beban render aktual.

**Evaluasi perangkat** — Ada bukti B0–B1 dan pilihan profil sementara. Bila WebGL 2 atau shader gagal, hentikan jalur browser TV dan tampilkan panduan laptop/mini PC lewat HDMI. Jika TLS gagal, perbaiki sertifikat dan uji ulang. Uji G0 dengan pairing dan pemuatan aset game.

## Fase 6 — Optimasi, validasi dan rilis MVP
**S4 · 1 minggu · FR13 dan regresi FR01–FR13**

- [ ] Terapkan profil Standard 720p dan Lite 540p. Batasi masing-masing pada 50/25 ribu segitiga, 60/40 draw call, 20/10 benda dinamis dan 50/20 partikel. Turunkan kualitas visual berdasarkan jendela 5 detik tanpa mengubah fisika, waktu atau skor. Tampilkan metrik diagnostik.
- [ ] Ukur muatan awal terkompresi dengan target ≤5 MB. Gunakan ulang aset dan konteks WebGL saat retry. Uji jeda, pembersihan input dan pemulihan saat konteks hilang.
- [ ] Jalankan B3–B5 dan uji pengguna di perangkat asli sesuai tabel. Catat firmware, profil, jaringan, hasil aktual, kendala dan pengujian ulang. Pisahkan hasil simulasi dari hasil perangkat fisik.
- [ ] Siapkan ZIP sumber, lockfile, build produksi, manifest aset, hasil tes, ekspor benchmark, checklist TV/HP dan README untuk HTTPS, menjalankan game serta alternatif HDMI. Keluarkan kunci privat dari paket.

| Uji akhir | Kriteria lulus menurut PRD | Hasil aktual |
|---|---|---|
| G0 | WebGL 2, shader, aset dan pairing HTTPS berhasil di browser TV | Belum diuji |
| G1 Standard · B3 | 3 ronde × 120 detik berisi drift, lompat, mendarat dan menghancurkan objek. Median FPS per jendela ≥28 di 720p, interval frame p95 ≤50 ms, tanpa macet berulang >250 ms | Belum diuji |
| G1 Lite · B3 jika Standard gagal | Ulangi pada 540p. Median FPS ≥24, interval frame p95 ≤60 ms dan gerak dinilai nyaman | Belum diuji |
| G2 · B4 | 3 ronde. Latensi p95 dari input sampai tampilan ≤150 ms untuk prototipe, target LAN ≤100 ms. Ukur dengan video kecepatan tinggi atau jam tersinkron tervalidasi. Uji arah, pelepasan dan sambung ulang | Belum diuji |
| G3 · B5 | Minimal 10 ronde dan 30 menit tanpa crash, kehilangan konteks atau sisa status/skor. Penurunan FPS berkelanjutan ≤15% pada adegan setara | Belum diuji |
| G4 | 5 pemain masing-masing berhasil pairing, kalibrasi, menyetir dan melakukan satu atraksi dalam maksimal 2 percobaan. Fokus remote dan keterbacaan dari 2–3 m lulus | Belum diuji |

**Keputusan rilis** — Jalur browser TV disetujui jika FR01–FR13, G0, G1 Standard dan G2–G4 lulus. Jika hanya Lite yang memenuhi G1, perlu persetujuan kualitas visual dan status dukungan terbatas. Jika G0 tetap gagal atau Lite tidak layak, gunakan host HDMI dan nyatakan perubahan target. Jika G2–G4 gagal, perbaiki lalu uji ulang.
