(() => {
  'use strict';
  const button = document.getElementById('deleteAllRawData');
  const status = document.getElementById('rawDeleteStatus');
  const dateButton = document.getElementById('deleteByDateButton');
  const dateStatus = document.getElementById('dateDeleteStatus');

  if (button && status) {
    button.addEventListener('click', async () => {
      const first = window.confirm('PERINGATAN: Seluruh RAW DATA Wilayah dan SGW di Supabase akan dihapus permanen. Struktur tabel dan akun tetap ada. Lanjutkan?');
      if (!first) return;
      const phrase = window.prompt('Ketik HAPUS RAW DATA untuk mengonfirmasi penghapusan seluruh data:');
      if (phrase !== 'HAPUS RAW DATA') {
        status.textContent = 'Penghapusan dibatalkan. Tidak ada data yang diubah.';
        return;
      }
      button.disabled = true;
      button.textContent = 'MENGHAPUS DATA...';
      status.textContent = 'Menghapus RAW DATA Wilayah dan SGW dari Supabase...';
      try {
        const client = window.socSupabase;
        if (!client) throw new Error('Koneksi Supabase tidak tersedia. Silakan login ulang.');
        const wilayah = await client.from('raw_data_wilayah').delete().not('id', 'is', null);
        if (wilayah.error) throw new Error('Gagal menghapus RAW DATA Wilayah: ' + wilayah.error.message);
        const sgw = await client.from('raw_data_sgw').delete().not('id', 'is', null);
        if (sgw.error) throw new Error('Gagal menghapus RAW DATA SGW: ' + sgw.error.message);
        status.textContent = 'Berhasil: seluruh RAW DATA Wilayah dan SGW telah dikosongkan. Struktur tabel dan akun tetap aman. Dashboard akan dimuat ulang.';
        button.textContent = 'DATA BERHASIL DIHAPUS';
        window.setTimeout(() => window.location.reload(), 1400);
      } catch (error) {
        console.error('Raw data deletion error:', error);
        status.textContent = error.message + ' Periksa Supabase RLS: user yang login harus memiliki izin DELETE pada kedua tabel.';
        button.disabled = false;
        button.textContent = '🗑 DELETE ALL RAW DATA';
      }
    });
  }

  if (dateButton && dateStatus) {
    dateButton.addEventListener('click', async () => {
      const source = document.getElementById('dateDeleteSource')?.value;
      const from = document.getElementById('dateDeleteFrom')?.value;
      const to = document.getElementById('dateDeleteTo')?.value;
      if (!from || !to) {
        dateStatus.textContent = 'Pilih tanggal mulai dan tanggal akhir terlebih dahulu.';
        return;
      }
      if (from > to) {
        dateStatus.textContent = 'Tanggal mulai tidak boleh melewati tanggal akhir.';
        return;
      }
      const labels = { wilayah: 'RAW DATA WILAYAH', sgw: 'RAW DATA SGW', both: 'RAW DATA WILAYAH dan SGW' };
      const description = labels[source] || 'RAW DATA';
      const confirmed = window.confirm(
        'KONFIRMASI PENGHAPUSAN\n\nSumber: ' + description +
        '\nTanggal: ' + from + ' sampai ' + to +
        '\n\nHanya record pada rentang tanggal tersebut yang akan dihapus. Data tanggal lain tidak disentuh. Lanjutkan?'
      );
      if (!confirmed) {
        dateStatus.textContent = 'Penghapusan dibatalkan. Tidak ada data yang diubah.';
        return;
      }

      dateButton.disabled = true;
      dateButton.textContent = 'MENGHAPUS...';
      dateStatus.textContent = 'Memproses penghapusan berdasarkan tanggal...';
      try {
        const client = window.socSupabase;
        if (!client) throw new Error('Koneksi Supabase tidak tersedia. Silakan login ulang.');
        const start = new Date(from + 'T00:00:00');
        const end = new Date(to + 'T00:00:00');
        end.setDate(end.getDate() + 1);
        if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime())) {
          throw new Error('Format tanggal tidak valid.');
        }
        const startISO = start.toISOString();
        const endISO = end.toISOString();
        const tables = source === 'both'
          ? ['raw_data_wilayah', 'raw_data_sgw']
          : [source === 'sgw' ? 'raw_data_sgw' : 'raw_data_wilayah'];
        const completed = [];
        for (const table of tables) {
          const { error } = await client.from(table)
            .delete()
            .gte('fifteen_minutes', startISO)
            .lt('fifteen_minutes', endISO);
          if (error) throw new Error('Gagal menghapus ' + table + ': ' + error.message +
            (completed.length ? '. Sumber yang sudah diproses: ' + completed.join(', ') : ''));
          completed.push(table);
        }
        dateStatus.textContent = 'Selesai. Data tanggal ' + from + ' sampai ' + to +
          ' pada ' + description + ' telah diproses. Memuat ulang dashboard...';
        dateButton.textContent = 'BERHASIL DIPROSES';
        window.setTimeout(() => window.location.reload(), 1200);
      } catch (error) {
        console.error('Delete by date error:', error);
        dateStatus.textContent = error.message +
          ' Jika muncul permission denied, periksa hak DELETE dan kebijakan RLS Supabase untuk akun yang login.';
        dateButton.disabled = false;
        dateButton.textContent = '🗑 HAPUS DATA TANGGAL';
      }
    });
  }
})();