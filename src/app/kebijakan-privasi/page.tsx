/**
 * Modul: Halaman publik: /kebijakan-privasi
 * Tanggung jawab: Kebijakan privasi Kinara yang bisa dibuka tanpa login, untuk layar
 *   persetujuan Google OAuth dan Chrome Web Store. Isinya harus mengikuti perilaku kode login
 *   Google, unggah Google Drive, dan ekstensi KIPAPP; ubah halaman ini bila scope, izin
 *   ekstensi, atau penyimpanan token berubah.
 */

import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Kebijakan Privasi — Kinara',
  description: 'Data apa yang diproses Kinara, termasuk login Google dan penyimpanan bukti dukung di Google Drive.',
};

function Bagian({ judul, children }: { judul: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-semibold text-content-primary">{judul}</h2>
      <div className="space-y-2 text-sm leading-relaxed text-content-secondary">{children}</div>
    </section>
  );
}

export default function KebijakanPrivasiPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-8 px-6 py-12">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight text-content-primary">Kebijakan Privasi Kinara</h1>
        <p className="text-sm text-content-secondary">
          Berlaku sejak 4 Januari 2027. Kinara adalah aplikasi pengelolaan kinerja pegawai yang dikelola oleh BPS
          Provinsi Kalimantan Utara.
        </p>
      </header>

      <Bagian judul="Data yang diproses Kinara">
        <ul className="list-disc space-y-1 pl-5">
          <li>Data akun dan kepegawaian: nama, email, nomor HP, NIP, golongan, jabatan, unit kerja, dan peran di Kinara.</li>
          <li>Data kerja: rencana kinerja, tim, proyek, aktivitas, dan bukti dukung yang Anda unggah atau tautkan.</li>
          <li>Catatan teknis yang dibutuhkan agar layanan berjalan dan aman, seperti sesi login.</li>
        </ul>
      </Bagian>

      <Bagian judul="Masuk dengan Google">
        <p>
          Bila fitur ini diaktifkan, Anda bisa masuk dengan akun Google. Kinara hanya meminta nama, alamat email, dan
          foto profil Google Anda (izin <code>openid</code>, <code>email</code>, <code>profile</code>) untuk mencocokkan
          Anda dengan akun pegawai yang sudah terdaftar dan aktif.
        </p>
        <p>
          Kinara tidak membuat akun baru dari login Google dan tidak mengubah peran Anda. Kinara menyimpan tautan antara
          akun Google dan akun Kinara Anda, tetapi tidak menyimpan token akses Google dari login ini.
        </p>
      </Bagian>

      <Bagian judul="Google Drive untuk bukti dukung">
        <p>
          Google Drive perlu dihubungkan untuk mengunggah berkas bukti dukung; menempel tautan tidak memerlukannya. Untuk Drive, Kinara hanya meminta izin <code>drive.file</code>. Dengan izin ini Kinara
          hanya dapat melihat dan mengelola berkas yang dibuat Kinara di Drive Anda, bukan berkas Drive Anda yang lain.
          Kinara juga meminta izin <code>openid</code> dan <code>email</code>, lalu menyimpan ID dan alamat email akun
          Google itu untuk menampilkan akun yang terhubung dan memastikan satu akun hanya dipakai satu pegawai.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Bukti dukung yang Anda pilih disimpan di folder <strong>Kinara - Bukti Dukung</strong> di Drive Anda sendiri,
            dikelompokkan per tahun, bulan, proyek, dan kegiatan. Nama berkas memuat bulan, nama aktivitas, dan judul bukti. Berkas tetap milik Anda.
          </li>
          <li>
            Setiap berkas dibagikan sebagai <strong>lihat saja</strong> kepada siapa pun yang memegang tautannya, agar
            ketua tim dan peninjau KIPAPP dapat membukanya. Berkas tidak muncul di pencarian Drive orang lain. Jangan
            unggah data pribadi responden atau pegawai lain.
          </li>
          <li>Tautan berkas disimpan di Kinara sebagai bukti dukung aktivitas Anda.</li>
          <li>
            Bila bukti dukung dihapus di Kinara, berkasnya dihapus permanen dari Drive Anda. Bukti yang ditolak juga bisa
            dihapus anggota lain pada rencana kinerja yang sama. Kinara tetap menyimpan catatan penghapusannya.
          </li>
          <li>
            Kinara menyimpan token pembaruan (refresh token) Google dalam bentuk terenkripsi untuk mengunggah atas nama
            Anda. Token akses jangka pendek hanya disimpan di memori server.
          </li>
        </ul>
      </Bagian>

      <Bagian judul="Memutus atau mencabut akses Google">
        <p>
          Anda bisa menekan <strong>Putuskan</strong> pada bagian Google Drive di drawer bukti dukung. Kinara lalu mencabut
          izinnya di Google dan menghapus token yang tersimpan. Anda juga bisa mencabut akses Kinara kapan saja dari
          halaman <strong>Keamanan</strong> akun Google Anda. Bila akun Kinara Anda dinonaktifkan, Kinara memutus koneksi ini
          secara otomatis.
        </p>
        <p>
          Memutus koneksi tidak menghapus berkas yang sudah ada di Drive Anda, dan tautan bukti dukung yang sudah tersimpan
          tetap bisa dibuka sampai Anda menghapus atau berhenti membagikan berkasnya.
        </p>
      </Bagian>

      <Bagian judul="Ekstensi Kinara KIPAPP Bridge">
        <p>
          Ekstensi peramban ini punya satu tujuan: memindahkan data kinerja antara KIPAPP dan Kinara saat Anda memintanya,
          yaitu mengimpor data dari KIPAPP dan menyimpan pekerjaan Anda sendiri ke KIPAPP. Ekstensi hanya bekerja di
          situs KIPAPP (<code>kipapp.bps.go.id</code>) dan hanya menerima perintah dari situs Kinara. Ekstensi tidak
          membaca situs lain atau riwayat penelusuran Anda.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>Sesi KIPAPP.</strong> Ekstensi membaca token login dari permintaan halaman KIPAPP yang Anda buka.
            Token disimpan sementara di memori peramban, hilang saat peramban ditutup, hanya dipakai untuk membaca
            dan menyimpan data di KIPAPP, dan tidak pernah dikirim ke Kinara. Ekstensi tidak membaca kata sandi Anda.
          </li>
          <li>
            <strong>Identitas.</strong> NIP pada sesi KIPAPP dikirim ke halaman Kinara untuk memastikan akun KIPAPP dan
            akun Kinara milik orang yang sama.
          </li>
          <li>
            <strong>Data kinerja.</strong> Saat Anda menekan tombol impor, data tim, proyek, dan rencana kinerja yang
            boleh dilihat akun KIPAPP Anda dikirim ke Kinara dan disimpan di sana. Data itu memuat nama, NIP, dan jabatan
            anggotanya.
          </li>
          <li>
            <strong>Sinkron SKP.</strong> Saat Anda menekannya, hanya SKP triwulan, RK, dan IKI milik Anda sendiri yang
            dikirim ke Kinara dan disimpan, beserta status SKP, jumlah capaian dan bukti dukung, serta tanda Pelaksanaan yang
            sudah dikirim untuk dinilai. Di Kinara, SKP itu bisa dilihat oleh Anda, Kepala, Bagian Umum, dan Super Admin.
          </li>
          <li>
            <strong>Kirim.</strong> Saat Anda menekannya, ekstensi membaca daftar Pelaksanaan di SKP Anda untuk mencegah
            kiriman ganda. Daftar itu hanya dipakai di halaman yang sedang terbuka dan tidak disimpan di server Kinara.
            Aktivitas yang Anda pilih (judul, tanggal, capaian, progres, dan tautan bukti dukung) lalu disimpan ke SKP Anda
            di KIPAPP, dan Kinara mencatat resinya. RK Tambahan, IKI, dan penghapusan juga hanya dijalankan di KIPAPP saat
            Anda menekan tombolnya. Kinara tidak pernah mengirim SKP Anda untuk dinilai.
          </li>
        </ul>
        <p>
          Data dari ekstensi tidak dijual, tidak dipakai untuk iklan, dan tidak diberikan kepada pihak lain. Penggunaannya
          mengikuti <em>Chrome Web Store User Data Policy</em>, termasuk persyaratan Penggunaan Terbatas (
          <em>Limited Use</em>). Anda bisa menghentikannya kapan saja dengan menghapus ekstensi dari peramban.
        </p>
      </Bagian>

      <Bagian judul="Penggunaan dan pembagian data">
        <p>
          Data dipakai hanya untuk menjalankan fungsi Kinara: pengelolaan kinerja, verifikasi bukti dukung, dan pengiriman
          pelaksanaan ke KIPAPP. Data Google tidak dijual, tidak dipakai untuk iklan, dan tidak dibagikan ke pihak lain di
          luar keperluan itu. Penggunaan data dari Google API mengikuti Kebijakan Data Pengguna Layanan API Google,
          termasuk persyaratan Penggunaan Terbatas.
        </p>
        <p>
          Kinara menyimpan data selama aplikasi ini dipakai dan tidak menghapusnya secara otomatis, termasuk saat pegawai
          pindah atau pensiun. Data yang Anda hapus di Kinara tidak tampil lagi, tetapi catatannya masih bisa tersimpan.
          Permintaan penghapusan data diajukan lewat email di bagian Kontak.
        </p>
      </Bagian>

      <Bagian judul="Kontak">
        <p>
          Pertanyaan tentang privasi atau permintaan terkait data Anda dapat dikirim ke{' '}
          <a href="mailto:bps6500@bps.go.id" className="text-content-accent hover:underline">
            bps6500@bps.go.id
          </a>
          .
        </p>
      </Bagian>

      <footer className="border-t border-border pt-6 text-sm">
        <Link href="/login" className="text-content-accent hover:underline">
          Kembali ke halaman masuk
        </Link>
      </footer>
    </main>
  );
}
