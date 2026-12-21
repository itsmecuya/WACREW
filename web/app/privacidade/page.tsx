import type { Metadata } from "next";

export const metadata: Metadata = { title: "Kebijakan Privasi" };

export default function PrivacidadePage() {
  return (
    <main className="mx-auto max-w-2xl space-y-4 px-6 py-12 text-sm leading-relaxed text-fg-dim">
      <h1 className="text-xl font-medium text-fg">Kebijakan Privasi</h1>
      <p>
        Panel ini adalah alat internal. Integrasi Google Calendar digunakan agar pemilik akun
        dapat melihat dan mengelola jadwal langsung dari dalam aplikasi.
      </p>
      <h2 className="pt-2 font-medium text-fg">Data yang diakses</h2>
      <p>
        Daftar kalender dan acara Anda, termasuk judul, waktu, lokasi, deskripsi, tamu, dan tautan
        rapat. Alamat email akun juga dibaca untuk menampilkan akun yang sedang terhubung.
      </p>
      <h2 className="pt-2 font-medium text-fg">Cara penggunaan</h2>
      <p>
        Untuk menampilkan jadwal di panel serta membuat, mengubah, atau menghapus acara sesuai
        permintaan pemilik akun. Tidak ada acara yang disalin ke database eksternal: setiap bacaan
        diambil langsung dari Google. Server hanya menyimpan izin akses di file lokal terproteksi.
      </p>
      <h2 className="pt-2 font-medium text-fg">Berbagi data</h2>
      <p>
        Data tidak dijual, dibagikan ke pihak ketiga, atau digunakan untuk iklan. Penggunaan data
        dari API Google mematuhi Kebijakan Data Pengguna Layanan API Google, termasuk ketentuan
        penggunaan terbatas.
      </p>
      <h2 className="pt-2 font-medium text-fg">Cara mencabut akses</h2>
      <p>
        Kapan saja melalui tombol “Putuskan Google” di halaman Jadwal (yang langsung menghapus izin
        tersimpan), atau melalui myaccount.google.com/permissions.
      </p>
    </main>
  );
}
