# Deploy Monster Stunt Arena di Dokploy

Gunakan satu Application dari repositori [arifsetwn/trukmonster](https://github.com/arifsetwn/trukmonster). Layar game dan HP memakai domain serta server Socket.IO yang sama. Database dan volume persisten tidak diperlukan.

| Pengaturan | Nilai |
| --- | --- |
| Sumber | GitHub, branch `main` |
| Direktori build | Root repositori |
| Build Type | Dockerfile |
| Dockerfile Path | `Dockerfile` |
| Docker Context Path | `.` |
| Command | Biarkan kosong agar menjalankan CMD bawaan |
| Replicas | `1` |
| Container Port pada Domains | `3000` |
| Path | `/` |
| HTTPS | Aktif, sertifikat tepercaya seperti Let's Encrypt |
| Health check | `GET /health` harus mengembalikan HTTP 200 dengan isi `ok` |

1. Arahkan DNS subdomain game ke server Dokploy. Beri integrasi GitHub Dokploy akses baca ke repositori jika diperlukan.
2. Buat Application, pilih sumber dan pengaturan build di atas. Image sudah menetapkan `NODE_ENV=production` dan `PORT=3000`. Jika mengubah PORT, samakan Container Port di Domains.
3. Tambahkan domain di root dan aktifkan HTTPS. Teruskan semua rute, termasuk WebSocket dan HTTP polling untuk `/socket.io/`. Tidak perlu membuka port 3000 ke internet. Lihat [panduan domain Dokploy](https://docs.dokploy.com/docs/core/domains/others).
4. Jalankan Deploy. Tunggu status sehat dan sertifikat aktif. Verifikasi `/health`, `/`, `/game`, `/controller` dan `/benchmark` melalui domain tersebut.
5. Buka game dari alamat HTTPS final. Pindai QR dari HP dan cek bahwa domain sama. Uji izin sensor, kemudi, Aum, jeda, sambung ulang dan main ulang. QR dibuat dari alamat yang dibuka di layar game.

Ruang dan skor sesi hanya ada di memori. Beberapa replika dapat membuat HP terhubung ke proses berbeda dari layar game. Deploy ulang atau restart memutus sesi. Muat ulang layar game lalu pindai QR baru. Jika menggunakan auto-deploy dari main, jadwalkan push di luar sesi bermain.

## Uji image secara lokal

```sh
docker build -t trukmonster:dokploy .
docker run -d --rm --name trukmonster-qa -p 127.0.0.1:18473:3000 trukmonster:dokploy
curl -fsS http://127.0.0.1:18473/health
# Dengan Google Chrome dan dependensi pengembangan dari npm ci
GAME_URL=http://127.0.0.1:18473 node tests/browser.mjs
docker stop trukmonster-qa
```

Tes browser mensimulasikan HP lewat URL lokal. Verifikasi QR fisik dan sensor dilakukan melalui domain HTTPS final.
