# Monster Stunt Arena

[Petunjuk deploy ke Dokploy](DOKPLOY.md)

Game 3D satu pemain dengan arena Thunder Yard berukuran 110 × 96 meter, truk Raptor Volt dan ronde freestyle 120 detik. Buka layar utama di laptop atau browser berkemampuan WebGL 2. Host menjalankan fisika dan skor. HP mengirim kontrol melalui Socket.IO.

## Menjalankan

Gunakan Node.js 22.23 atau versi 22 yang kompatibel. Jalankan dari folder proyek.

```sh
npm ci
npm run dev
```

Buka http://localhost:5173/ atau alamat LAN yang dicetak terminal. Gunakan Wi-Fi privat yang sama untuk HP. Izinkan port TCP 5173 pada jaringan privat bila diperlukan. Jika QR memilih alamat antarmuka yang keliru, buka layar utama lewat alamat LAN yang benar lalu pindai kembali. Hentikan server dengan Ctrl+C.

Untuk produksi jalankan `npm run build` lalu `npm start`. Gunakan variabel PORT bila ingin mengganti port. Jalankan satu proses server karena ruang tersimpan di memori. Pasang reverse proxy HTTPS dengan sertifikat tepercaya dan dukungan WebSocket untuk seluruh rute termasuk /socket.io/. Buka alamat HTTPS dari kedua perangkat. Hindari memublikasikan server pengembangan. Endpoint pemeriksaan server ada di /health.

## Bermain

- Enam ramp selebar 12–14 meter tersebar di arena. Empat menghadap ke arah awal kendaraan dan dua menghadap kembali ke sisi start. Lingkaran biru di kanan menandai tempat latihan Donut.
- Dari lobi pilih **Latihan** untuk mencoba kendaraan atau **Mulai Main** untuk ronde dengan skor. Tahan W atau panah atas lurus menuju ramp pertama. Tunggu sampai roda stabil untuk bonus pendaratan.
- Belok dengan A/D atau panah kiri/kanan. Rem dengan S atau panah bawah. Terus tahan setelah berhenti untuk mundur. Tahan Shift bersama gas untuk nitro. Tekan R untuk reset dan Esc untuk menjeda.
- Untuk Drift, tambah kecepatan lalu belok penuh lebih dari satu detik dan luruskan kembali. Untuk Donut, masuk ke area lingkaran biru di kanan, kurangi kecepatan hingga di bawah 28 km/jam, tahan gas dan belok penuh. Hantam mobil dan peti untuk tambahan skor.
- Rangkaian atraksi dalam empat detik meningkatkan pengali hingga ×5. Hasil menyimpan rekor sesi sampai halaman dimuat ulang.
- Pindai QR di HP. Joystick otomatis terhubung tanpa sensor atau kalibrasi. Geser tuas ke atas untuk maju, serong untuk berbelok sambil melaju, dan ke bawah untuk mengerem lalu mundur. Lepas tuas untuk kembali netral. Tombol Gas, Rem, Nitro dan Aum juga tersedia untuk bermain dengan dua tangan.
- Jika koneksi terputus, sambungkan kembali dalam 15 detik dan konfirmasi di layar utama. Keyboard dapat dipilih saat jeda.
- Musik dan efek aktif secara default. Jika browser layar utama membatasi autoplay, tekan Mulai di HP untuk memutar audio di HP. Berinteraksi dengan layar utama akan memindahkan suara ke sana jika browser mengizinkan. Tombol suara di remote mengatur musik dan efek bersama.

![Joystick HP dalam mode lanskap](preview/controller-landscape.jpg)

## Pemeriksaan dan batas versi ini

`npm test` menguji aturan skor dan simulasi kendaraan. Saat server pengembangan berjalan, `node tests/browser.mjs` memakai Google Chrome lokal untuk simulasi layar utama dan HP. Pengujian desktop tidak membuktikan performa TV, kenyamanan joystick fisik, keterbacaan dari sofa, atau latensi jaringan nyata.

### Profil TV RAM 2 GB

Profil bawaan **Auto** dimulai pada 540p. Game mengukur interval gambar selama bermain dan latihan setiap lima detik. Buffer internal dibatasi hingga 768 × 432, 960 × 540 atau 1280 × 720. HUD mengikuti ukuran layar. Target tampilan 25 FPS di layar 50 Hz dan 30 FPS di 60 Hz. Fisika tetap berjalan dengan langkah 1/60 detik.

- Naik satu tingkat setelah enam sampel stabil berurutan (minimal 24,5 FPS, p95 ≤43 ms tanpa jeda >250 ms). Setelah turun, perlu 12 sampel stabil untuk mencoba naik lagi.
- Turun satu tingkat jika dua sampel berurutan di bawah 23 FPS atau p95 >58 ms. Jika di bawah 18 FPS atau ada minimal dua jeda >250 ms dalam satu sampel, langsung turun satu tingkat. Debu nonaktif pada 432p.
- Tombol kualitas di lobi beralih dari Auto ke 720p, 540p, 432p, lalu kembali ke Auto. Pilihan manual mengunci resolusi sampai diganti atau halaman dimuat ulang.

F2 menampilkan statistik per lima detik. Jumlah geometri dan tekstur menunjukkan sumber daya yang diunggah, bukan ukuran memori. Jalankan `node tests/tv.mjs` saat server pengembangan aktif untuk menguji tiga pengulangan lintasan awal di Chrome dengan SwiftShader dan viewport 3840 × 2160. Uji ini mengambil sampel setiap 30 langkah fisika selama empat detik simulasi per lintasan. Hasil pengamatan awal sebelum dan sesudah optimasi adalah 56 menjadi 37 panggilan render maksimum pada sampel, 52 menjadi 34 geometri di akhir lintasan, dan 800 poin per lintasan. Uji tersebut tidak membatasi RAM browser ke 2 GB dan tidak mengukur FPS TV.

 /benchmark menyediakan uji arena manual dan ekspor JSON lokal. Pengukuran otomatis seluruh variasi B0–B5, uji ketahanan, pilot pengguna dan sertifikasi G0–G4 masih tertunda. Jika WebGL 2 tidak tersedia, gunakan laptop dengan HDMI. Efek audio masih sederhana, flip dan wheelie bersifat eksperimental, getaran belum tersedia.

## Aset

Truk, ban, stadion, penonton, rintangan, tekstur dan marka dibuat prosedural di src/art.ts dan src/view.ts. Efek suara memakai Web Audio. Musik orisinal Raptor Rally diputar berulang dari public/raptor-rally.mp3. Jalankan `node tools/music.mjs` dengan FFmpeg untuk membuat ulang lagu. Ikon dibuat di public/icon.svg. Font Orbitron dan Space Mono dibundel dari Fontsource, lisensi OFL ada pada masing-masing paket.

### Raptor Volt dan sedan Crush Yard

Bodi dinosaurus Raptor Volt dibuat secara prosedural dari dua referensi visual pengguna. Tiga sedan di kiri jalur start menggunakan [Boxy Sedan 70s dari Polyfork](https://polyfork.dev/asset/boxy-sedan-70s-7d55f7) berdasarkan [lisensi Polyfork](https://polyfork.dev/licensing). Model telah diperkecil, diputar, dikurangi segmen rodanya, digabung menjadi satu geometri berindeks per sedan dan diwarnai ulang. Data lokal di src/assets/yard-car.json merupakan bagian dari game. Jangan menjual atau mendistribusikannya sebagai aset tersendiri.

Arahkan truk ke deretan mobil 10 meter di kiri garis tengah. Lintasi dengan kecepatan minimal 4 m/s (14,4 km/jam). Saat as pertama melewati sedan, atap dan kaca melipat dan pemain mendapat 50 poin dasar sekali. As kedua meratakan bodi dan menekuk kap. Saat mundur urutan as bisa terbalik. Kerusakan bertahan sampai ronde berikutnya. Sistem menggunakan posisi roda dan area kontak sederhana, tanpa simulasi pecahan logam. Gunakan `node tests/crush.mjs` dengan server lokal untuk menghasilkan preview/lindasan.png.

## Permainan anak

- **Aum** di HP atau **Spasi** di keyboard menghancurkan peti dalam radius 15 m. Jeda enam detik.
- Tabrak salah satu dari delapan kotak ungu bertanda tanya. Selama tujuh detik aktif satu kekuatan acak. Tunggu efek selesai sebelum mengambil kotak lain. Dino Raksasa dan Dino Mini mengubah ukuran visual dan jangkauan interaksi, sementara ukuran sasis fisika tetap agar suspensi stabil. Gravitasi Bulan memperpanjang lompatan, Nitro Bebas aktif otomatis bersama gas, Magnet Bintang mengumpulkan bintang dalam radius 16 m, dan Ban Mantul membuat truk memantul.
- Bintang bernilai 25 poin dasar. Sepuluh pin di kanan start bernilai 30 poin dasar per pin. Hantam pin depan saat semua masih berdiri dengan kecepatan minimal 8 m/s (sekitar 29 km/jam) untuk Strike dan bonus 250 poin dasar. Pin berjatuhan dengan animasi tanpa tambahan benda fisika.
- Gelar di akhir ronde mengikuti aktivitas selama bermain. Semua pin, bintang, kotak dan kekuatan kembali ke kondisi awal saat main ulang.
