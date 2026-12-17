/**
 * Bank soal & daftar instrumen asesmen — disalin APA ADANYA dari Asesmen.gs
 * versi Apps Script (agar hasil lama dan baru dihitung dengan cara yang sama).
 * Konten instrumen A-01 dan A-06 masih isian awal; A-02 s.d. A-05 sudah final.
 */
const DAFTAR_INSTRUMEN = [
  { kode: 'A-01', nama: 'Asesmen Kebutuhan', tipe: 'checklist', arah: 'masalah', desc: 'DCM -- dasar auto-generate program BK' },
  { kode: 'A-02', nama: 'Gaya Belajar', tipe: 'pilihan_ganda', arah: 'kekuatan', desc: 'VAK -- 30 soal pilihan ganda (Visual/Auditori/Kinestetik)' },
  { kode: 'A-03', nama: 'Kepribadian', tipe: 'dikotomi', desc: 'MBTI -- 70 soal pilihan ganda, 4 pasang kutub (E/I, S/N, T/F, J/P)' },
  { kode: 'A-04', nama: 'Bakat', tipe: 'checklist', arah: 'kekuatan', desc: 'Multiple Intelligence -- 80 item, 8 kecerdasan' },
  { kode: 'A-05', nama: 'Minat', tipe: 'checklist', arah: 'kekuatan', desc: 'RIASEC -- 42 item, 6 tipe karier' },
  { kode: 'A-06', nama: 'Relasi/Preferensi Belajar', tipe: 'likert', desc: 'Pola & suasana belajar' },
  { kode: 'A-07', nama: 'Sosiometri', tipe: 'matriks', desc: 'Sosiogram relasi kelas' },
  { kode: 'A-08', nama: 'Sosiometri Bullying', tipe: 'matriks', desc: 'Deteksi pelaku-korban' }
];

/** Skala jawaban dipakai bank soal likert; DCM (A-01) pakai boolean (ya/tidak) sendiri, lihat BANK_SOAL['A-01']. */
const SKALA_LIKERT = [
  { nilai: 1, label: 'Tidak Sesuai' },
  { nilai: 2, label: 'Kurang Sesuai' },
  { nilai: 3, label: 'Sesuai' },
  { nilai: 4, label: 'Sangat Sesuai' }
];

/**
 * Bank soal per instrumen: { dimensi: [ {id, teks}, ... ] }.
 * A-01 (DCM) dikelompokkan per BIDANG_LAYANAN yang SAMA dipakai modul
 * Layanan/Kasus (Pribadi/Sosial/Belajar/Karier) -- supaya hasil DCM bisa
 * langsung dipetakan ke bidang layanan saat auto-generate program BK
 * (Fase 6) tanpa perlu tabel pemetaan tambahan.
 */
const BANK_SOAL = {
  'A-01': {
    'Pribadi': [
      { id: 'p1', teks: 'Saya sering merasa cemas atau khawatir tanpa sebab yang jelas' },
      { id: 'p2', teks: 'Saya sulit mengendalikan emosi saat marah atau kecewa' },
      { id: 'p3', teks: 'Saya sering merasa rendah diri atau tidak percaya diri' },
      { id: 'p4', teks: 'Saya kesulitan tidur atau sering merasa lelah' },
      { id: 'p5', teks: 'Saya belum mengenal kelebihan dan kekurangan diri sendiri' }
    ],
    'Sosial': [
      { id: 's1', teks: 'Saya sulit bergaul atau berteman dengan teman baru' },
      { id: 's2', teks: 'Saya sering terlibat konflik dengan teman sekelas' },
      { id: 's3', teks: 'Saya merasa tidak diterima oleh kelompok pertemanan' },
      { id: 's4', teks: 'Saya kesulitan berkomunikasi di depan orang banyak' },
      { id: 's5', teks: 'Saya sering merasa canggung dalam situasi sosial' }
    ],
    'Belajar': [
      { id: 'b1', teks: 'Saya kesulitan memahami pelajaran tertentu' },
      { id: 'b2', teks: 'Saya sulit mengatur waktu belajar di rumah' },
      { id: 'b3', teks: 'Saya sering menunda-nunda mengerjakan tugas' },
      { id: 'b4', teks: 'Saya mudah kehilangan konsentrasi saat belajar' },
      { id: 'b5', teks: 'Nilai saya menurun dibanding semester sebelumnya' }
    ],
    'Karier': [
      { id: 'k1', teks: 'Saya belum tahu akan melanjutkan ke jenjang/jurusan apa' },
      { id: 'k2', teks: 'Saya belum mengenal bakat dan minat karier saya sendiri' },
      { id: 'k3', teks: 'Saya bingung memilih kegiatan ekstrakurikuler yang sesuai' },
      { id: 'k4', teks: 'Saya merasa keluarga memaksakan pilihan karier tertentu' },
      { id: 'k5', teks: 'Saya belum tahu informasi sekolah lanjutan yang tersedia' }
    ]
  },
  'A-02': {
    pertanyaan: [
      { id: 'gb1', teks: 'Ketika saya mengoperasikan peralatan baru, saya umumnya:', opsi: [
        { huruf: 'A', teks: 'Membaca petunjuknya terlebih dahulu.', dim: 'Visual' },
        { huruf: 'B', teks: 'Mendengarkan penjelasan dari seseorang yang sudah menggunakannya', dim: 'Auditori' },
        { huruf: 'C', teks: 'Menggunakannya langsung, saya bisa belajar ketika menggunakannya', dim: 'Kinestetik' }
      ] },
      { id: 'gb2', teks: 'Ketika saya perlu petunjuk untuk bepergian, saya biasanya :', opsi: [
        { huruf: 'A', teks: 'Melihat map atau peta.', dim: 'Visual' },
        { huruf: 'B', teks: 'Bertanya denah atau arah ke orang lain.', dim: 'Auditori' },
        { huruf: 'C', teks: 'Menggunakan kompas dan mengikutinya.', dim: 'Kinestetik' }
      ] },
      { id: 'gb3', teks: 'Ketika saya baru memasak, saya biasanya melakukan :', opsi: [
        { huruf: 'A', teks: 'Mengikuti petunjuk resep tertulis.', dim: 'Visual' },
        { huruf: 'B', teks: 'Meminta penjelasan kepada seorang teman.', dim: 'Auditori' },
        { huruf: 'C', teks: 'Mengikuti naluri, mencicipi selagi memasaknya.', dim: 'Kinestetik' }
      ] },
      { id: 'gb4', teks: 'Jika saya mengajar seseorang sesuatu yang baru, saya akan:', opsi: [
        { huruf: 'A', teks: 'Menulis instruksi untuk mereka.', dim: 'Visual' },
        { huruf: 'B', teks: 'Memberikan penjelasan secara lisan.', dim: 'Auditori' },
        { huruf: 'C', teks: 'Memperagakan terlebih dahulu, kemudian meminta mereka untuk mempraktekkannya.', dim: 'Kinestetik' }
      ] },
      { id: 'gb5', teks: 'Saya cenderung mengatakan:', opsi: [
        { huruf: 'A', teks: 'Lihat bagaimana saya melakukannya.', dim: 'Visual' },
        { huruf: 'B', teks: 'Dengarkan penjelasan saya.', dim: 'Auditori' },
        { huruf: 'C', teks: 'Silakan dikerjakan.', dim: 'Kinestetik' }
      ] },
      { id: 'gb6', teks: 'Selama waktu luang, saya paling menikmati saat :', opsi: [
        { huruf: 'A', teks: 'Pergi ke museum atau perpustakaan.', dim: 'Visual' },
        { huruf: 'B', teks: 'Mendengarkan musik dan berbincang dengan teman saya.', dim: 'Auditori' },
        { huruf: 'C', teks: 'Berolahraga atau mengerjakan apa saja.', dim: 'Kinestetik' }
      ] },
      { id: 'gb7', teks: 'Ketika saya pergi berbelanja pakaian, saya cenderung untuk :', opsi: [
        { huruf: 'A', teks: 'Membayangkan apakah pakaian tersebut cocok untuk saya.', dim: 'Visual' },
        { huruf: 'B', teks: 'Meminta rekomendasi dengan karyawan toko.', dim: 'Auditori' },
        { huruf: 'C', teks: 'Mencoba pakaian dan melihat kecocokannya.', dim: 'Kinestetik' }
      ] },
      { id: 'gb8', teks: 'Saat merencanakan liburan, saya biasanya :', opsi: [
        { huruf: 'A', teks: 'Membaca banyak informasi tempat berlibur di internet atau brosur.', dim: 'Visual' },
        { huruf: 'B', teks: 'Meminta rekomendasi dari teman-teman.', dim: 'Auditori' },
        { huruf: 'C', teks: 'Membayangkan akan seperti apa disana.', dim: 'Kinestetik' }
      ] },
      { id: 'gb9', teks: 'Jika saya ingin membeli motor baru, saya akan :', opsi: [
        { huruf: 'A', teks: 'Membaca ulasan di internet, koran, dan majalah.', dim: 'Visual' },
        { huruf: 'B', teks: 'Membicarakan apa yang saya butuhkan dengan teman saya.', dim: 'Auditori' },
        { huruf: 'C', teks: 'Mencoba banyak jenis motor yang berbeda.', dim: 'Kinestetik' }
      ] },
      { id: 'gb10', teks: 'Ketika mempelajari ketrampilan baru, saya paling senang:', opsi: [
        { huruf: 'A', teks: 'Melihat apa yang pengajar lakukan.', dim: 'Visual' },
        { huruf: 'B', teks: 'Menanyakan ke pengajar tentang apa yang seharusnya saya lakukan.', dim: 'Auditori' },
        { huruf: 'C', teks: 'Mencoba dan mempraktekkannya secara langsung.', dim: 'Kinestetik' }
      ] },
      { id: 'gb11', teks: 'Jika saya memilih makanan pada daftar menu, saya cenderung untuk :', opsi: [
        { huruf: 'A', teks: 'Membayangkan makanannya akan seperti apa.', dim: 'Visual' },
        { huruf: 'B', teks: 'Menanyakan rekomendasi menu.', dim: 'Auditori' },
        { huruf: 'C', teks: 'Membayangkan seperti apa rasa makanan itu', dim: 'Kinestetik' }
      ] },
      { id: 'gb12', teks: 'Ketika saya mendengarkan pertunjukan sebuah band, saya cenderung untuk :', opsi: [
        { huruf: 'A', teks: 'Melihat anggota band dan orang lain di antara para penonton.', dim: 'Visual' },
        { huruf: 'B', teks: 'Mendengarkan lirik dan nada.', dim: 'Auditori' },
        { huruf: 'C', teks: 'Terbawa dalam suasana dan musik.', dim: 'Kinestetik' }
      ] },
      { id: 'gb13', teks: 'Ketika saya berkonsentrasi, saya paling sering :', opsi: [
        { huruf: 'A', teks: 'Fokus pada kata-kata atau gambar-gambar di depan saya.', dim: 'Visual' },
        { huruf: 'B', teks: 'Membahas masalah dan memikirkan solusi yang dapat dilakukan.', dim: 'Auditori' },
        { huruf: 'C', teks: 'Banyak bergerak, bermain dengan pensil, atau menyentuh sesuatu.', dim: 'Kinestetik' }
      ] },
      { id: 'gb14', teks: 'Saya memilih peralatan rumah tangga, berdasarkan :', opsi: [
        { huruf: 'A', teks: 'Warnanya dan bagaimana penampilannya.', dim: 'Visual' },
        { huruf: 'B', teks: 'Penjelasan dari salesnya.', dim: 'Auditori' },
        { huruf: 'C', teks: 'Teksturnya dan bagaimana rasanya ketika menyentuhnya.', dim: 'Kinestetik' }
      ] },
      { id: 'gb15', teks: 'Saya mudah mengingat dan memahami sesuatu, dengan cara :', opsi: [
        { huruf: 'A', teks: 'Melihat sesuatu.', dim: 'Visual' },
        { huruf: 'B', teks: 'Mendengarkan sesuatu.', dim: 'Auditori' },
        { huruf: 'C', teks: 'Melakukan sesuatu.', dim: 'Kinestetik' }
      ] },
      { id: 'gb16', teks: 'Ketika saya cemas, saya akan:', opsi: [
        { huruf: 'A', teks: 'Membayangkan kemungkinan terburuk.', dim: 'Visual' },
        { huruf: 'B', teks: 'Memikirkan hal yang paling mengkhawatirkan', dim: 'Auditori' },
        { huruf: 'C', teks: 'Tidak bisa duduk tenang, biasanya berkeliling dan memegang sesuatu.', dim: 'Kinestetik' }
      ] },
      { id: 'gb17', teks: 'Saya dapat mengingat orang lain, karena :', opsi: [
        { huruf: 'A', teks: 'Penampilan mereka.', dim: 'Visual' },
        { huruf: 'B', teks: 'Apa yang mereka katakan kepada saya.', dim: 'Auditori' },
        { huruf: 'C', teks: 'Bagaimana cara mereka memperlakukan saya.', dim: 'Kinestetik' }
      ] },
      { id: 'gb18', teks: 'Saat gagal ujian, saya biasanya :', opsi: [
        { huruf: 'A', teks: 'Menulis banyak catatan perbaikan.', dim: 'Visual' },
        { huruf: 'B', teks: 'Membahas catatan saya sendiri atau dengan orang lain.', dim: 'Auditori' },
        { huruf: 'C', teks: 'Membuat kemajuan belajar dengan memperbaiki jawaban', dim: 'Kinestetik' }
      ] },
      { id: 'gb19', teks: 'Ketika menjelaskan sesuatu, saya cenderung :', opsi: [
        { huruf: 'A', teks: 'Menunjukkan kepada mereka apa yang saya maksud.', dim: 'Visual' },
        { huruf: 'B', teks: 'Menjelaskan dengan berbagai cara sampai mereka mengerti.', dim: 'Auditori' },
        { huruf: 'C', teks: 'Memotivasi mereka untuk mencoba dan menyampaikan ide saya ketika mereka mengerjakan.', dim: 'Kinestetik' }
      ] },
      { id: 'gb20', teks: 'Saya sangat suka :', opsi: [
        { huruf: 'A', teks: 'Menonton film, fotografi, melihat seni atau mengamati orang sekitar.', dim: 'Visual' },
        { huruf: 'B', teks: 'Mendengarkan musik, radio atau berbincang dengan teman.', dim: 'Auditori' },
        { huruf: 'C', teks: 'Berolahraga, makan makanan yang enak atau menari.', dim: 'Kinestetik' }
      ] },
      { id: 'gb21', teks: 'Sebagian besar waktu luang, saya habiskan :', opsi: [
        { huruf: 'A', teks: 'Menonton televisi atau menonton film.', dim: 'Visual' },
        { huruf: 'B', teks: 'Mengobrol dengan teman-teman.', dim: 'Auditori' },
        { huruf: 'C', teks: 'Melakukan aktivitas fisik, atau membuat sesuatu.', dim: 'Kinestetik' }
      ] },
      { id: 'gb22', teks: 'Ketika pertama kali bertemu orang baru, saya biasanya :', opsi: [
        { huruf: 'A', teks: 'Membayangkan kegiatan yang akan dilakukan', dim: 'Visual' },
        { huruf: 'B', teks: 'Berbicara dengan mereka melalui telepon', dim: 'Auditori' },
        { huruf: 'C', teks: 'Mencoba melakukan sesuatu bersama-sama', dim: 'Kinestetik' }
      ] },
      { id: 'gb23', teks: 'Saya memperhatikan seseorang, melalui :', opsi: [
        { huruf: 'A', teks: 'Tampilannya dan pakaiannya.', dim: 'Visual' },
        { huruf: 'B', teks: 'Suara dan cara berbicaranya.', dim: 'Auditori' },
        { huruf: 'C', teks: 'Tingkah lakunya.', dim: 'Kinestetik' }
      ] },
      { id: 'gb24', teks: 'Jika saya marah, saya cenderung untuk :', opsi: [
        { huruf: 'A', teks: 'Terus mengingat hal yang membuat saya marah.', dim: 'Visual' },
        { huruf: 'B', teks: 'Menyampaikan ke orang-orang sekitar tentang perasaan saya.', dim: 'Auditori' },
        { huruf: 'C', teks: 'Menunjukkan kemarahan saya, misalnya : menghentakkan kaki, membanting pintu, dan lainnya.', dim: 'Kinestetik' }
      ] },
      { id: 'gb25', teks: 'Saya merasa lebih mudah untuk mengingat :', opsi: [
        { huruf: 'A', teks: 'Wajah.', dim: 'Visual' },
        { huruf: 'B', teks: 'Nama.', dim: 'Auditori' },
        { huruf: 'C', teks: 'Hal-hal yang telah saya lakukan', dim: 'Kinestetik' }
      ] },
      { id: 'gb26', teks: 'Saya dapat mengetahui seseorang melakukan kebohongan, jika :', opsi: [
        { huruf: 'A', teks: 'Mereka menghindari kontak mata.', dim: 'Visual' },
        { huruf: 'B', teks: 'Perubahan suara mereka.', dim: 'Auditori' },
        { huruf: 'C', teks: 'Mereka menunjukkan perilaku yang aneh.', dim: 'Kinestetik' }
      ] },
      { id: 'gb27', teks: 'Ketika saya bertemu dengan teman lama :', opsi: [
        { huruf: 'A', teks: 'Saya berkata: senang bertemu denganmu!.', dim: 'Visual' },
        { huruf: 'B', teks: 'Saya berkata: senang mendengar kabar tentangmu!', dim: 'Auditori' },
        { huruf: 'C', teks: 'Saya memberi mereka pelukan atau jabat tangan.', dim: 'Kinestetik' }
      ] },
      { id: 'gb28', teks: 'Saya mudah mengingat sesuatu, dengan cara :', opsi: [
        { huruf: 'A', teks: 'Menulis catatan atau menyimpan materi.', dim: 'Visual' },
        { huruf: 'B', teks: 'Mengucapkan dan mengulang poin penting di pikiran saya.', dim: 'Auditori' },
        { huruf: 'C', teks: 'Melakukan dan mempraktikkan secara langsung', dim: 'Kinestetik' }
      ] },
      { id: 'gb29', teks: 'Jika saya mengeluh tentang barang rusak, saya memilih untuk:', opsi: [
        { huruf: 'A', teks: 'Menulis surat pengaduan.', dim: 'Visual' },
        { huruf: 'B', teks: 'Menyampaikan keluhan melalui telepon.', dim: 'Auditori' },
        { huruf: 'C', teks: 'Mengembalikannya ke toko atau mengirimkannya ke kantor pusat.', dim: 'Kinestetik' }
      ] },
      { id: 'gb30', teks: 'Saya cenderung mengatakan:', opsi: [
        { huruf: 'A', teks: 'Saya paham apa yang anda maksud', dim: 'Visual' },
        { huruf: 'B', teks: 'Saya mendengar apa yang anda katakan', dim: 'Auditori' },
        { huruf: 'C', teks: 'Saya tahu bagaimana yang Anda rasakan', dim: 'Kinestetik' }
      ] }
    ]
  },
  'A-03': {
    pasangan: [
      { kode: 'EI', label: 'Extraversion (E) vs Introversion (I)' },
      { kode: 'SN', label: 'Sensing (S) vs Intuition (N)' },
      { kode: 'TF', label: 'Thinking (T) vs Feeling (F)' },
      { kode: 'JP', label: 'Judging (J) vs Perceiving (P)' }
    ],
    pertanyaan: [
      { id: 'k1', teks: 'Di pesta atau acara sekolah, kamu biasanya:', pasangan: 'EI', opsi: [
        { huruf: 'A', teks: 'Bergaul dengan banyak orang, termasuk yang belum dikenal', kutub: 'E' },
        { huruf: 'B', teks: 'Menghabiskan waktu dengan teman dekat saja', kutub: 'I' }
      ] },
      { id: 'k2', teks: 'Kamu cenderung menyukai hal yang:', pasangan: 'SN', opsi: [
        { huruf: 'A', teks: 'Realistis daripada imajinatif', kutub: 'S' },
        { huruf: 'B', teks: 'Imajinatif daripada realistis', kutub: 'N' }
      ] },
      { id: 'k3', teks: 'Kamu cenderung merasa kurang nyaman atau bosan jika dalam stituasi:', pasangan: 'SN', opsi: [
        { huruf: 'A', teks: 'Menuntutmu memikirkan hal-hal yang tidak ada contoh nyatanya', kutub: 'N' },
        { huruf: 'B', teks: 'Hanya membahas aturan teknis dan rutinitas harian yang itu-itu saja', kutub: 'S' }
      ] },
      { id: 'k4', teks: 'Kamu adalah orang yang:', pasangan: 'TF', opsi: [
        { huruf: 'A', teks: 'Tegas dan disiplin', kutub: 'T' },
        { huruf: 'B', teks: 'Pemaaf dan toleran', kutub: 'F' }
      ] },
      { id: 'k5', teks: 'Kamu lebih tertarik pada:', pasangan: 'TF', opsi: [
        { huruf: 'A', teks: 'Hal-hal yang masuk akal dan bisa diyakinkan', kutub: 'T' },
        { huruf: 'B', teks: 'Hal-hal yang menyentuh hati', kutub: 'F' }
      ] },
      { id: 'k6', teks: 'Dalam mengerjakan tugas, kamu lebih suka jika:', pasangan: 'JP', opsi: [
        { huruf: 'A', teks: 'Ada batas waktu yang jelas', kutub: 'J' },
        { huruf: 'B', teks: 'Bebas mengerjakan kapan saja', kutub: 'P' }
      ] },
      { id: 'k7', teks: 'Saat selesai mengerjakan tugas, Anda akan:', pasangan: 'JP', opsi: [
        { huruf: 'A', teks: 'Mengeceknya kembali, mencari kesalahan dan memperbaikinya', kutub: 'J' },
        { huruf: 'B', teks: 'Langsung berpindah ke tugas berikutnya', kutub: 'P' }
      ] },
      { id: 'k8', teks: 'Saat berpapasan dengan teman sekolah di tempat umum, kamu cenderung:', pasangan: 'EI', opsi: [
        { huruf: 'A', teks: 'Langsung menyapa dan menghampiri mereka lebih dahulu', kutub: 'E' },
        { huruf: 'B', teks: 'Menunggu mereka menyapa duluan atau berharap mereka tidak melihatmu', kutub: 'I' }
      ] },
      { id: 'k9', teks: 'Ketika kerja kelompok, kamu lebih tertarik pada teman yang:', pasangan: 'SN', opsi: [
        { huruf: 'A', teks: 'Fokus pada hal yang bisa dikerjakan sekarang', kutub: 'S' },
        { huruf: 'B', teks: 'Banyak ide dan masukan pandangan baru', kutub: 'N' }
      ] },
      { id: 'k10', teks: 'Kamu lebih tertarik membahas:', pasangan: 'SN', opsi: [
        { huruf: 'A', teks: 'Hal-hal yang nyata atau yang sudah terjadi', kutub: 'S' },
        { huruf: 'B', teks: 'Hal-hal yang mungkin bisa terjadi di masa depan', kutub: 'N' }
      ] },
      { id: 'k11', teks: 'Dalam menilai teman atau orang lain, kamu lebih dipengaruhi oleh:', pasangan: 'TF', opsi: [
        { huruf: 'A', teks: 'Aturan dan ketentuan yang berlaku', kutub: 'T' },
        { huruf: 'B', teks: 'Situasi dan keadaan yang mereka hadapi', kutub: 'F' }
      ] },
      { id: 'k12', teks: 'Dalam bergaul dengan orang lain, kamu cenderung bersikap:', pasangan: 'TF', opsi: [
        { huruf: 'A', teks: 'Jujur dan adil', kutub: 'T' },
        { huruf: 'B', teks: 'Ramah dan bersahabat', kutub: 'F' }
      ] },
      { id: 'k13', teks: 'Kamu lebih cenderung:', pasangan: 'JP', opsi: [
        { huruf: 'A', teks: 'Tepat waktu', kutub: 'J' },
        { huruf: 'B', teks: 'Santai soal waktu', kutub: 'P' }
      ] },
      { id: 'k14', teks: 'Kamu akan merasa terganggu jika:', pasangan: 'JP', opsi: [
        { huruf: 'A', teks: 'Tugasmu belum selesai', kutub: 'J' },
        { huruf: 'B', teks: 'Dipaksa mengerjakan tugas buru-buru', kutub: 'P' }
      ] },
      { id: 'k15', teks: 'Dalam kelompok pertemananmu, kamu biasanya:', pasangan: 'EI', opsi: [
        { huruf: 'A', teks: 'Selalu tahu kabar terbaru tentang teman-temanmu', kutub: 'E' },
        { huruf: 'B', teks: 'Sering ketinggalan berita tentang teman-temanmu', kutub: 'I' }
      ] },
      { id: 'k16', teks: 'Ketika mengerjakan tugas sekolah, kamu lebih sering...', pasangan: 'SN', opsi: [
        { huruf: 'A', teks: 'Langsung mencari cara yang sudah terbukti berhasil dan mengikutinya', kutub: 'S' },
        { huruf: 'B', teks: 'Memikirkan cara baru yang berbeda, meski belum pernah dicoba', kutub: 'N' }
      ] },
      { id: 'k17', teks: 'Saat memilih buku bacaan, kamu lebih menyukai:', pasangan: 'SN', opsi: [
        { huruf: 'A', teks: 'Buku sains atau nonfiksi yang menyajikan fakta ilmiah secara jelas dan nyata', kutub: 'S' },
        { huruf: 'B', teks: 'Novel fiksi yang penuh dengan kiasan, perumpamaan, dan makna tersirat', kutub: 'N' }
      ] },
      { id: 'k18', teks: 'Mana yang lebih penting bagimu:', pasangan: 'TF', opsi: [
        { huruf: 'A', teks: 'Memiliki pemikiran yang logis dan konsisten', kutub: 'T' },
        { huruf: 'B', teks: 'Memiliki hubungan pertemanan yang harmonis', kutub: 'F' }
      ] },
      { id: 'k19', teks: 'Kamu merasa lebih nyaman membuat:', pasangan: 'TF', opsi: [
        { huruf: 'A', teks: 'Keputusan berdasarkan logika dan aturan', kutub: 'T' },
        { huruf: 'B', teks: 'Keputusan berdasarkan nilai dan perasaan', kutub: 'F' }
      ] },
      { id: 'k20', teks: 'Kamu lebih suka jika sesuatu:', pasangan: 'JP', opsi: [
        { huruf: 'A', teks: 'Sudah jelas dan pasti', kutub: 'J' },
        { huruf: 'B', teks: 'Masih terbuka dan belum pasti', kutub: 'P' }
      ] },
      { id: 'k21', teks: 'Kamu lebih menggambarkan dirimu sebagai orang yang:', pasangan: 'JP', opsi: [
        { huruf: 'A', teks: 'Serius dan bertekad', kutub: 'J' },
        { huruf: 'B', teks: 'Santai dan fleksibel', kutub: 'P' }
      ] },
      { id: 'k22', teks: 'Saat mengirim chat ke teman atau grup kelas, kamu biasanya:', pasangan: 'EI', opsi: [
        { huruf: 'A', teks: 'Langsung ketik dan kirim apa yang ada di pikiranmu saat itu juga', kutub: 'E' },
        { huruf: 'B', teks: 'Mengetik pelan, baca ulang, atau mengeditnya kembali sebelum dikirim', kutub: 'I' }
      ] },
      { id: 'k23', teks: 'Fakta itu:', pasangan: 'SN', opsi: [
        { huruf: 'A', teks: 'Penting, karena dapat mengungkap kebenaran', kutub: 'S' },
        { huruf: 'B', teks: 'Menarik, karena dapat mengungkap makna tersirat yang lebih dalam', kutub: 'N' }
      ] },
      { id: 'k24', teks: 'Ketika seseorang membicarakan ide atau teori, kamu:', pasangan: 'SN', opsi: [
        { huruf: 'A', teks: 'Kurang tertarik dan lebih memilih mengalihkan topik aktual', kutub: 'S' },
        { huruf: 'B', teks: 'Merasa antusias dan menikmati jalannya diskusi tersebut.', kutub: 'N' }
      ] },
      { id: 'k25', teks: 'Ketika terjadi perdebatan, kamu akan:', pasangan: 'TF', opsi: [
        { huruf: 'A', teks: 'Mempertahankan pendapatmu', kutub: 'T' },
        { huruf: 'B', teks: 'Mengalah atau mencari jalan tengah', kutub: 'F' }
      ] },
      { id: 'k26', teks: 'Kamu tipe orang yang sulit bergaul dengan orang yang:', pasangan: 'TF', opsi: [
        { huruf: 'A', teks: 'Baperan dan mudah tersinggung', kutub: 'T' },
        { huruf: 'B', teks: 'Terus terang dan blak-blakan', kutub: 'F' }
      ] },
      { id: 'k27', teks: 'Saat ada kegiatan atau acara, kamu biasanya:', pasangan: 'JP', opsi: [
        { huruf: 'A', teks: 'Datang sesuai jadwal, bahkan lebih awal', kutub: 'J' },
        { huruf: 'B', teks: 'Datang tanpa tergesa-gesa, bahkan mungkin terlambat', kutub: 'P' }
      ] },
      { id: 'k28', teks: 'Saat diberikan tugas oleh guru, kamu akan:', pasangan: 'JP', opsi: [
        { huruf: 'A', teks: 'Segera mengerjakannya', kutub: 'J' },
        { huruf: 'B', teks: 'Nanti saja atau dikerjakan mendekati batas akhir waktu', kutub: 'P' }
      ] },
      { id: 'k29', teks: 'Saat pertama kali berada dalam suasana baru, kamu biasanya:', pasangan: 'EI', opsi: [
        { huruf: 'A', teks: 'Langsung menyapa teman sebelah biar tidak canggung', kutub: 'E' },
        { huruf: 'B', teks: 'Duduk tenang, menunggu orang lain yang menyapa', kutub: 'I' }
      ] },
      { id: 'k30', teks: 'Saat orang tua memberi saran berdasarkan pengalamannya, kamu:', pasangan: 'SN', opsi: [
        { huruf: 'A', teks: 'Mengikutinya dengan penuh keyakinan', kutub: 'S' },
        { huruf: 'B', teks: 'Mempertimbangkan apakah saran itu cocok untuk situasimu sekarang', kutub: 'N' }
      ] },
      { id: 'k31', teks: 'Saat belajar atau mengerjakan sesuatu, kamu lebih cenderung...', pasangan: 'SN', opsi: [
        { huruf: 'A', teks: 'Fokus pada langkah-langkah yang jelas dan bisa langsung dilakukan', kutub: 'S' },
        { huruf: 'B', teks: 'Membayangkan berbagai kemungkinan sebelum mulai mengerjakan', kutub: 'N' }
      ] },
      { id: 'k32', teks: 'Dalam membuat keputusan, kamu lebih berdasar pada:', pasangan: 'TF', opsi: [
        { huruf: 'A', teks: 'Data, informasi atau aturan yang ada', kutub: 'T' },
        { huruf: 'B', teks: 'Perasaan atau mood saat itu', kutub: 'F' }
      ] },
      { id: 'k33', teks: 'Hal yang paling kamu hindari adalah:', pasangan: 'TF', opsi: [
        { huruf: 'A', teks: 'Memberikan penilaian yang tidak adil atau tidak sesuai ketentuan', kutub: 'T' },
        { huruf: 'B', teks: 'Menyampaikan kritik terlalu jujur hingga menyinggung perasaan teman', kutub: 'F' }
      ] },
      { id: 'k34', teks: 'Mana yang lebih menjadi kelebihan anda:', pasangan: 'JP', opsi: [
        { huruf: 'A', teks: 'Kemampuan mengorganisasi dan membuat rencana yang terstruktur', kutub: 'J' },
        { huruf: 'B', teks: 'Kemampuan beradaptasi dan menemukan solusi di saat-saat sulit', kutub: 'P' }
      ] },
      { id: 'k35', teks: 'Ketika galeri gadget mulai penuh dan tidak teratur, kamu cenderung:', pasangan: 'JP', opsi: [
        { huruf: 'A', teks: 'Mengelompokkannya ke dalam folder-folder yang rapi', kutub: 'J' },
        { huruf: 'B', teks: 'Membiarkannya dan mengandalkan fitur pencarian saat membutuhkannya', kutub: 'P' }
      ] },
      { id: 'k36', teks: 'Berinteraksi dengan orang-orang baru dan situasi yang tidak biasa:', pasangan: 'EI', opsi: [
        { huruf: 'A', teks: 'Membuatmu merasa tertantang, penuh semangat dan antusias', kutub: 'E' },
        { huruf: 'B', teks: 'Membuatmu merasa lelah dan ingin segera pulang istirahat', kutub: 'I' }
      ] },
      { id: 'k37', teks: 'Kamu adalah orang yang dapat:', pasangan: 'SN', opsi: [
        { huruf: 'A', teks: 'Melakukan praktik secara langsung', kutub: 'S' },
        { huruf: 'B', teks: 'Memikirkan cara menyelesaikannya', kutub: 'N' }
      ] },
      { id: 'k38', teks: 'Ketika temanmu sedang menghadapi masalah di sekolah, kamu biasanya:', pasangan: 'SN', opsi: [
        { huruf: 'A', teks: 'Memberikan solusi/bantuan nyata yang bisa langsung ia lakukan', kutub: 'S' },
        { huruf: 'B', teks: 'Mencoba mendengarkan dan memahami apa yang sedang ia rasakan', kutub: 'N' }
      ] },
      { id: 'k39', teks: 'Mana yang lebih memuaskan bagimu:', pasangan: 'TF', opsi: [
        { huruf: 'A', teks: 'Berdebat panjang lebar tentang suatu masalah', kutub: 'T' },
        { huruf: 'B', teks: 'Mencapai kesepakatan bersama-sama', kutub: 'F' }
      ] },
      { id: 'k40', teks: 'Kamu lebih dikendalikan oleh:', pasangan: 'TF', opsi: [
        { huruf: 'A', teks: 'Pikiranmu', kutub: 'T' },
        { huruf: 'B', teks: 'Perasaanmu', kutub: 'F' }
      ] },
      { id: 'k41', teks: 'Kamu lebih nyaman dengan pekerjaan yang:', pasangan: 'JP', opsi: [
        { huruf: 'A', teks: 'Sudah jelas aturan dan tahapannya', kutub: 'J' },
        { huruf: 'B', teks: 'Dikerjakan secara santai tanpa banyak aturan', kutub: 'P' }
      ] },
      { id: 'k42', teks: 'Saat akan memilih sesuatu, kamu biasanya akan:', pasangan: 'JP', opsi: [
        { huruf: 'A', teks: 'Segera berpikir untuk memilih dengan cepat', kutub: 'J' },
        { huruf: 'B', teks: 'Butuh waktu lama untuk menentukan pilihan', kutub: 'P' }
      ] },
      { id: 'k43', teks: 'Dalam pertemanan, kamu lebih memilih:', pasangan: 'EI', opsi: [
        { huruf: 'A', teks: 'Banyak teman dengan hubungan yang biasa saja', kutub: 'E' },
        { huruf: 'B', teks: 'Sedikit teman tetapi hubungannya sangat dekat', kutub: 'I' }
      ] },
      { id: 'k44', teks: 'Kamu lebih berpegang pada:', pasangan: 'SN', opsi: [
        { huruf: 'A', teks: 'Fakta-fakta yang nyata', kutub: 'S' },
        { huruf: 'B', teks: 'Prinsip-prinsip yang kamu yakini', kutub: 'N' }
      ] },
      { id: 'k45', teks: 'Ketika mendengarkan orang lain berbicara, Anda akan fokus pada:', pasangan: 'SN', opsi: [
        { huruf: 'A', teks: 'Pengalaman nyata yang mereka ceritakan dan detail kejadian', kutub: 'S' },
        { huruf: 'B', teks: 'Makna tersirat, atau gagasan baru yang muncul', kutub: 'N' }
      ] },
      { id: 'k46', teks: 'Kamu merasa lebih bangga jika teman memujimu sebagai orang yang:', pasangan: 'TF', opsi: [
        { huruf: 'A', teks: 'Cerdas, kritis, dan hasil kerjanya selalu masuk akal', kutub: 'T' },
        { huruf: 'B', teks: 'Pengertian, peduli, dan selalu menjaga kekompakan teman', kutub: 'F' }
      ] },
      { id: 'k47', teks: 'Dalam hubungan pertemanan, kamu termasuk orang yang:', pasangan: 'TF', opsi: [
        { huruf: 'A', teks: 'Lebih tegas daripada lembut', kutub: 'T' },
        { huruf: 'B', teks: 'Lebih lembut daripada tegas', kutub: 'F' }
      ] },
      { id: 'k48', teks: 'Kamu lebih berprinsip:', pasangan: 'JP', opsi: [
        { huruf: 'A', teks: 'Selesaikan dulu, baru santai', kutub: 'J' },
        { huruf: 'B', teks: 'Santai dulu, pasti selesai', kutub: 'P' }
      ] },
      { id: 'k49', teks: 'Saat rencana yang telah disepakati tiba-tiba batal, kamu cenderung merasa:', pasangan: 'JP', opsi: [
        { huruf: 'A', teks: 'Kecewa karena segala sesuatunya telah disiapkan dengan baik', kutub: 'J' },
        { huruf: 'B', teks: 'Biasa saja, dan langsung mencari agenda seru lainnya', kutub: 'P' }
      ] },
      { id: 'k50', teks: 'Ketika berinteraksi dengan orang lain, kamu:', pasangan: 'EI', opsi: [
        { huruf: 'A', teks: 'Mudah berbicara panjang lebar dengan orang yang baru dikenal', kutub: 'E' },
        { huruf: 'B', teks: 'Merasa tidak banyak yang bisa dibicarakan dengan orang baru', kutub: 'I' }
      ] },
      { id: 'k51', teks: 'Kamu lebih percaya pada:', pasangan: 'SN', opsi: [
        { huruf: 'A', teks: 'Pengalaman sendiri', kutub: 'S' },
        { huruf: 'B', teks: 'Firasat atau gagasan sendiri', kutub: 'N' }
      ] },
      { id: 'k52', teks: 'Ketika menceritakan sebuah peristiwa kepada teman, anda cenderung...', pasangan: 'SN', opsi: [
        { huruf: 'A', teks: 'Berbagi cerita berdasarkan urutan detail kejadian', kutub: 'S' },
        { huruf: 'B', teks: 'Menyoroti makna di balik kejadian tersebut atau hal yang mungkin terjadi', kutub: 'N' }
      ] },
      { id: 'k53', teks: 'Ketika diminta menengahi dua temanmu yang bertengkar, kamu cenderung:', pasangan: 'TF', opsi: [
        { huruf: 'A', teks: 'Mencari tahu siapa yang salah berdasarkan bukti dan akal sehat', kutub: 'T' },
        { huruf: 'B', teks: 'Menjaga perasaan keduanya agar pertemanan kembali harmonis', kutub: 'F' }
      ] },
      { id: 'k54', teks: 'Kamu lebih cenderung mengutamakan:', pasangan: 'TF', opsi: [
        { huruf: 'A', teks: 'Bersikap adil dan tidak memihak', kutub: 'T' },
        { huruf: 'B', teks: 'Bersikap simpatik dan pengertian', kutub: 'F' }
      ] },
      { id: 'k55', teks: 'Lebih baik jika:', pasangan: 'JP', opsi: [
        { huruf: 'A', teks: 'Segala sesuatunya sudah direncanakan dan diatur', kutub: 'J' },
        { huruf: 'B', teks: 'Membiarkan sesuatu berjalan apa adanya', kutub: 'P' }
      ] },
      { id: 'k56', teks: 'Saat membuat janji, kamu akan:', pasangan: 'JP', opsi: [
        { huruf: 'A', teks: 'Menepatinya sesuai kesepakatan', kutub: 'J' },
        { huruf: 'B', teks: 'Mengubahnya sesuai situasi yang terjadi', kutub: 'P' }
      ] },
      { id: 'k57', teks: 'Saat menerima panggilan telepon, kamu cenderung:', pasangan: 'EI', opsi: [
        { huruf: 'A', teks: 'Segera mengangkatnya untuk berbicara langsung', kutub: 'E' },
        { huruf: 'B', teks: 'Membiarkannya berdering dan berharap mereka beralih mengirim pesan', kutub: 'I' }
      ] },
      { id: 'k58', teks: 'Saat sedang bingung mencari rute jalan, kamu lebih suka:', pasangan: 'SN', opsi: [
        { huruf: 'A', teks: 'Mengikuti panduan Maps, langkah demi langkah sesuai rute jalan yang pasti', kutub: 'S' },
        { huruf: 'B', teks: 'Melihat gambaran besar arahnya, lalu mencoba jalan pintas yang mungkin lebih cepat', kutub: 'N' }
      ] },
      { id: 'k59', teks: 'Kamu lebih tertarik untuk mencoba:', pasangan: 'SN', opsi: [
        { huruf: 'A', teks: 'Menjalani kehidupan secara rutin dan teratur', kutub: 'S' },
        { huruf: 'B', teks: 'Mengembangkan ide atau melakukan hal baru', kutub: 'N' }
      ] },
      { id: 'k60', teks: 'Kamu cenderung tidak nyaman jika dalam pertemanan ada situasi yang:', pasangan: 'TF', opsi: [
        { huruf: 'A', teks: 'Terlalu drama dan mengabaikan aturan atau hal yang tidak masuk akal', kutub: 'T' },
        { huruf: 'B', teks: 'Blak-blakan, dan tidak memikirkan perasaan orang lain saat berbicara', kutub: 'F' }
      ] },
      { id: 'k61', teks: 'Kamu melihat dirimu lebih mampu dalam:', pasangan: 'TF', opsi: [
        { huruf: 'A', teks: 'Menganalisis dan berpikir logis', kutub: 'T' },
        { huruf: 'B', teks: 'Menunjukkan empati dan perasaan', kutub: 'F' }
      ] },
      { id: 'k62', teks: 'Dalam melakukan sesuatu, kamu biasanya lebih:', pasangan: 'JP', opsi: [
        { huruf: 'A', teks: 'Berhati-hati', kutub: 'J' },
        { huruf: 'B', teks: 'Cenderung sesuka hati', kutub: 'P' }
      ] },
      { id: 'k63', teks: 'Kamu lebih:', pasangan: 'JP', opsi: [
        { huruf: 'A', teks: 'Teratur dan rutin daripada spontan', kutub: 'J' },
        { huruf: 'B', teks: 'Spontan dan fleksibel daripada teratur', kutub: 'P' }
      ] },
      { id: 'k64', teks: 'Ketika menghadiri acara, orang lain melihatmu sebagai pribadi yang:', pasangan: 'EI', opsi: [
        { huruf: 'A', teks: 'Ramah, terbuka, dan mudah diajak berbicara', kutub: 'E' },
        { huruf: 'B', teks: 'Pendiam, jaga jarak, dan butuh waktu untuk bisa merasa nyaman', kutub: 'I' }
      ] },
      { id: 'k65', teks: 'Saat menjelaskan materi atau ide ke teman kelas, Anda cenderung...', pasangan: 'SN', opsi: [
        { huruf: 'A', teks: 'Menyampaikannya secara praktis dan langsung pada intinya agar mudah dipahami', kutub: 'S' },
        { huruf: 'B', teks: 'Menjelaskannya secara menyeluruh dari berbagai sudut pandang', kutub: 'N' }
      ] },
      { id: 'k66', teks: 'Mana yang lebih mudah bagimu:', pasangan: 'SN', opsi: [
        { huruf: 'A', teks: 'Langsung bekerja melakukan sesuatu', kutub: 'S' },
        { huruf: 'B', teks: 'Merencanakan atau mendiskusikannya lebih dulu', kutub: 'N' }
      ] },
      { id: 'k67', teks: 'Biasanya, kamu menyukai tipe guru yang mengajar dengan:', pasangan: 'TF', opsi: [
        { huruf: 'A', teks: 'Bukti yang menyakinkan', kutub: 'T' },
        { huruf: 'B', teks: 'Penjelasan yang memikat menyentuh hati', kutub: 'F' }
      ] },
      { id: 'k68', teks: 'Mana yang kamu anggap sebagai kesalahan:', pasangan: 'TF', opsi: [
        { huruf: 'A', teks: 'Tidak bisa membeda-bedakan dan terlalu toleran', kutub: 'T' },
        { huruf: 'B', teks: 'Terlalu kritis dan tidak berperasaan', kutub: 'F' }
      ] },
      { id: 'k69', teks: 'Kamu lebih suka acara yang:', pasangan: 'JP', opsi: [
        { huruf: 'A', teks: 'Sudah direncanakan sebelumnya', kutub: 'J' },
        { huruf: 'B', teks: 'Tiba-tiba dan tidak terduga', kutub: 'P' }
      ] },
      { id: 'k70', teks: 'Jika kamarmu berantakan, kamu akan:', pasangan: 'JP', opsi: [
        { huruf: 'A', teks: 'Menyempatkan waktu untuk merapikannya', kutub: 'J' },
        { huruf: 'B', teks: 'Membiarkannya selama masih bisa beraktivitas', kutub: 'P' }
      ] }
    ]
  },
  'A-04': {
    'Linguistik': [
      { id: 'b1', teks: 'Anda suka bermain dengan kata, pelesetan kata-kata.' },
      { id: 'b2', teks: 'Anda suka membuat tulisan-tulisan, cerita dan tidak kesulitan mengerjakan tugas laporan.' },
      { id: 'b3', teks: 'Berbagai tulisan suka anda baca; koran, majalah, merk mobil, stiker di angkutan kota, bahkan label produk' },
      { id: 'b4', teks: 'Anda cukup percaya diri dan meyakinkan pada saat berdebat dengan orang lain.' },
      { id: 'b5', teks: 'Perumpamaan, kutipan atau pepatah seringkali anda tambahkan dalam percakapanmu.' },
      { id: 'b6', teks: 'Salah satu permainan yang anda sukai adalah scrabble dan Teka Teki Silang.' },
      { id: 'b7', teks: 'Pelajaran bahasa dan sastra merupakan pelajaran yang anda sukai dan kuasai dengan baik' },
      { id: 'b8', teks: 'Anda dapat memberikan pengarahan atau penjelasan yang jelas dan lugas.' },
      { id: 'b9', teks: 'Mudah bagi anda untuk menangkap informasi yang disampaikan melalui radio atau penjelasan guru di kelas' },
      { id: 'b10', teks: 'Perbendaharaan kata anda cukup banyak, bahkan temanmu kadang tidak mengerti.' }
    ],
    'Logis-Matematis': [
      { id: 'b11', teks: 'Menghitung cepat diluar kepala adalah hal mudah untuk anda.' },
      { id: 'b12', teks: 'Anda menyukai kegiatan-kegiatan percobaan di laboratorium untuk melihat reaksi apa yang terjadi.' },
      { id: 'b13', teks: 'Kegiatan anda sehari-hari tersusun dengan rapi dan teratur' },
      { id: 'b14', teks: 'Pelajaran matematika,statistik, atau fisika mudah anda pahami.' },
      { id: 'b15', teks: 'Permainan logika seperti catur, permainan komputer yang memerlukan strategi anda sukai.' },
      { id: 'b16', teks: 'Kalau menghadapi suatu masalah, anda biasanya menyusun langkah-langkah yang akan anda ambil.' },
      { id: 'b17', teks: 'Mudah bagimu untuk melihat kesalahan logika berpikir yang dilakukan orang lain.' },
      { id: 'b18', teks: 'Anda senang menganalisis suatu situasi atau pendapat orang lain.' },
      { id: 'b19', teks: 'Anda senang melihat atau mencari pola hubungan antar objek atau antar bilangan.' },
      { id: 'b20', teks: 'Banyak pertanyaan-pertanyaan "mengapa" yang terlintas saat melihat sesuatu.' }
    ],
    'Visual-Spasial': [
      { id: 'b21', teks: 'Anda menyukai lukisan dan ukiran atau patung.' },
      { id: 'b22', teks: 'Untuk memudahkan anda mengingat, anda suka membuat diagram-diagram atau menggambari catatan p23e.la Ajanradna. dapat menggambarkan dengan jelas bagaimana sesuatu terlihat dari berbagai sisi.' },
      { id: 'b23', teks: 'Anda dapat menggambarkan dengan jelas bagaimana sesuatu terlihat dari berbagai sisi.' },
      { id: 'b24', teks: 'Puzzle adalah mainan yang anda sukai dan mudah diselesaikannya.' },
      { id: 'b25', teks: 'Pelajaran seni, terutama seni rupa adalah pelajaran yang paling anda tunggu-tunggu.' },
      { id: 'b26', teks: 'Buat anda lebih menyenangkan untuk dapat membaca suatu tulisan yang banyak ilustrasinya.' },
      { id: 'b27', teks: 'Menggunakan handycam atau memotret untuk merekam suatu peristiwa.' },
      { id: 'b28', teks: 'Anda pandai membaca peta (peta jalan menuju suatu lokasi) dan peka terhadap arah atau kedudukan anda di suatu t2e9m. pPaetla. jaran Geometri masih anda sukai daripada pelajaran Aljabar.' },
      { id: 'b29', teks: 'Pelajaran Geometri masih anda sukai daripada pelajaran Aljabar.' },
      { id: 'b30', teks: 'Anda tidak menemukan kesulitan yang berarti dalam merakit sesuatu' }
    ],
    'Kinestetik': [
      { id: 'b31', teks: 'Tidak cukup hanya melihat saja untuk mempelajari hal baru, anda lebih suka kalau bisa mengerjakannya langsung s3e2n. d Airni.d a menyukai petualangan yang sangat berkesan untukmu, yang spektakuler, yang membebani fisik.' },
      { id: 'b32', teks: 'Anda menyukai petualangan yang sangat berkesan untukmu, yang spektakuler, yang membebani fisik.' },
      { id: 'b33', teks: 'Kegiatan membuat model 3 dimensi menyenangkan untuk anda.' },
      { id: 'b34', teks: 'Saat berolah raga adalah kegiatan yang ditunggu-tunggu olehmu di sekolah.' },
      { id: 'b35', teks: 'Anda cukup terampil untuk mengerjakan berbagai keterampilan atau kerajinan tangan.' },
      { id: 'b36', teks: 'Buat anda, memecahkan suatu masalah sambil bergerak: berjalan, berlari atau berolah raga merupakan cara yang tepat d37an. Amnedma bmuearta asnad nay laembiahn n jiykaam tuanb.u h anda aktif bergerak,' },
      { id: 'b37', teks: 'Anda merasa lebih nyaman jika tubuh anda aktif bergerak.' },
      { id: 'b38', teks: 'Untuk mendukung ekspresi pikiran anda, seringkali gerakan tubuh anda juga ikut berbicara.' },
      { id: 'b39', teks: 'Berpakaian harus terasa nyaman di badan, tidak harus terlihat necis, nyaman, itu yang penting untukmu.' },
      { id: 'b40', teks: 'Anda pandai meniru gerakan, perilaku dan kebiasaan orang lain.' }
    ],
    'Musikal': [
      { id: 'b41', teks: 'Sambil mengerjakan sesuatu, anda suka bersenandung atau bersiul.' },
      { id: 'b42', teks: 'Anda menikmati lagu sambil mengetuk-ngetukkan jari, menggerakkan kaki atau badan sesuai irama.' },
      { id: 'b43', teks: 'Rasanya hampir dimana-mana musik menyertai anda.' },
      { id: 'b44', teks: 'Menghafalkan lagu, terutama nadanya sangat mudah buat anda.' },
      { id: 'b45', teks: 'Bunyi berbagai jenis alat musik dapat anda bedakan dengan baik.' },
      { id: 'b46', teks: 'Ada satu atau beberapa alat musik yang dapat anda mainkan.' },
      { id: 'b47', teks: 'Seringkali tiba-tiba anda \'mendengar\' jinggle iklan di pikiranmu.' },
      { id: 'b48', teks: 'Tak terbayangkan jika harus hidup tanpa musik. Musik adalah segalanya.' },
      { id: 'b49', teks: 'Jika musik dimainkan, anda dapat menyanyi dengan nada yang tepat.' },
      { id: 'b50', teks: 'Musik buat anda mudah membangkitkan emosi atau kenangan-kenangan tertentu dalam pikiranmu.' }
    ],
    'Interpersonal': [
      { id: 'b51', teks: 'Jika ada masalah, anda lebih suka mendiskusikannya dengan orang lain daripada dipikirkan sendiri.' },
      { id: 'b52', teks: 'Anda senang \'ngumpul-ngumpul\' dengan teman kalau ada waktu luang.' },
      { id: 'b53', teks: 'Permainan-permainan yang bisa melibatkan cukup banyak orang seperti main kartu atau monopoli menyenangkan buat anda.' },
      { id: 'b54', teks: 'Seringkali teman-teman anda menjadikan anda sebagai tempat curhat.' },
      { id: 'b55', teks: 'Anda senang mengarahkan orang lain mengerjakan sesuatu, anda senang menjadi pemimpin.' },
      { id: 'b56', teks: 'Anda senang bekerja dalam kelompok atau menjadi panitia dalam kegiatan-kegiatan sekolah.' },
      { id: 'b57', teks: 'Ada beberapa sahabat dekat yang sangat anda percayai.' },
      { id: 'b58', teks: 'Anda cukup sering membantu teman menyelesaikan permasalahannya.' },
      { id: 'b59', teks: 'Dalam berolah raga, anda menyukai olahraga tim seperti basket, soft ball atau sepak bola, daripada olahraga individual seperti renang atau catur.' },
      { id: 'b60', teks: 'Anda tahu banyak informasi tentang lingkungan sekitar anda; siapa yang baru jadian, yang sedang sakit, marahan dan lain-lain.' }
    ],
    'Intrapersonal': [
      { id: 'b61', teks: 'Mengikuti seminar-seminar pengembangan diri sangat menarik minat anda.' },
      { id: 'b62', teks: 'Anda cukup realistis mengenai kelebihan dan kekurangan diri anda dan menerima apa adanya.' },
      { id: 'b63', teks: 'Jika waktu libur tiba, yang terbayang adalah tempat- tempat yang nyaman untuk menyendiri, merenung, tidak t6e4r.l a Alun draam seair idnagn m beunkyainsi hmkearnu wpaakkatnu puunstuatk kdoatpaa. t memikirkan tentang diri anda.' },
      { id: 'b64', teks: 'Anda sering menyisihkan waktu untuk dapat memikirkan tentang diri anda.' },
      { id: 'b65', teks: 'Anda menetapkan tujuan hidup anda, dan punya gambaran kemana anda akan melangkah.' },
      { id: 'b66', teks: 'Kegiatan-kegiatan yang dapat dilakukan sendiri lebih anda pilih daripada yang melibatkan banyak orang.' },
      { id: 'b67', teks: 'Diari atau buku harian adalah penampung semua pikiran dan renungan anda, juga kejadian-kejadian lain yang penting d68al.a mAn hdiad umpemnuge. rjakan tugas untuk diri anda sendiri.' },
      { id: 'b68', teks: 'Anda lebih suka mengerjakan tugas untuk diri anda sendiri.' },
      { id: 'b69', teks: 'Anda punya prinsip yang anda kembangkan sendiri, tak tergantung pada orang lain.' },
      { id: 'b70', teks: 'Anda tidak tergantung pada orang lain dan memiliki kemauan yang kuat.' }
    ],
    'Naturalis': [
      { id: 'b71', teks: 'Anda menyenangi binatang atau memiliki binatang peliharaan di rumah.' },
      { id: 'b72', teks: 'Anda punya minat terhadap bagaimana tubuh bekerja dan menyukai berita-berita baru di bidang kesehatan.' },
      { id: 'b73', teks: 'Anda hafal cukup banyak nama-nama beserta bentuk berbagai jenis tumbuhan, bunga atau pepohonan.' },
      { id: 'b74', teks: 'Anda bertangan dingin\' dalam menanam dan merawat tumbuhan.' },
      { id: 'b75', teks: 'Topik-topik mengenai pelestarian alam, konservasi alam sangat menarik minat anda.' },
      { id: 'b76', teks: 'Anda terlibat dalam kegiatan pelestarian alam dan lingkungan.' },
      { id: 'b77', teks: 'Anda paham tentang teori-teori asal mula terbentuknya jagat raya, perkembangan teori evolusi dan lain-lain.' },
      { id: 'b78', teks: 'Kehidupan binatang liar, jejak dan sarangnya menarik minat anda.' },
      { id: 'b79', teks: 'Anda berminat pada masalah sosial dan lingkungan.' },
      { id: 'b80', teks: 'Seringkali anda dapat membayangkan diri anda bekerja dikelilingi pepohonan, di hutan, atau anda suka memancing.' }
    ]
  },
  'A-05': {
    'Realistis': [
      { id: 'm1', teks: 'Aku suka mengulik peralatan' },
      { id: 'm7', teks: 'Aku suka menyusun balok/ LEGO' },
      { id: 'm14', teks: 'Aku suka memelihara binatang' },
      { id: 'm22', teks: 'Aku suka merangkaikan atau merakit benda' },
      { id: 'm30', teks: 'Aku suka memasak' },
      { id: 'm32', teks: 'Aku suka mempraktikkan hal-hal yang aku pelajari' },
      { id: 'm37', teks: 'Aku suka berkegiatan di luar ruangan' }
    ],
    'Investigatif': [
      { id: 'm2', teks: 'Aku suka mengerjakan puzzle' },
      { id: 'm11', teks: 'Aku suka melakukan percobaan/eksperimen' },
      { id: 'm18', teks: 'Aku suka sains' },
      { id: 'm21', teks: 'Aku suka mencari tahu cara kerja sebuah alat' },
      { id: 'm26', teks: 'Aku suka mencari tahu penyebab suatu kejadian' },
      { id: 'm33', teks: 'Aku suka mengerjakan soal matematika atau grafik' },
      { id: 'm39', teks: 'Aku suka menghitung' }
    ],
    'Artistik': [
      { id: 'm3', teks: 'Aku suka bekerja mandiri' },
      { id: 'm8', teks: 'Aku suka membaca buku tentang seni dan musik' },
      { id: 'm17', teks: 'Aku suka membuat karya berbentuk tulisan' },
      { id: 'm23', teks: 'Aku adalah orang yang kreatif' },
      { id: 'm27', teks: 'Aku suka memainkan alat musik atau bernyanyi' },
      { id: 'm31', teks: 'Aku suka bermain peran/drama' },
      { id: 'm41', teks: 'Aku suka menggambar' }
    ],
    'Sosial': [
      { id: 'm4', teks: 'Aku suka bekerja dalam kelompok' },
      { id: 'm12', teks: 'Aku suka menjelaskan sesuatu kepada teman' },
      { id: 'm13', teks: 'Aku suka membantu orang lain memecahkan persoalan' },
      { id: 'm20', teks: 'Aku suka menghibur teman' },
      { id: 'm28', teks: 'Aku suka mempelajari budaya berbagai daerah' },
      { id: 'm34', teks: 'Aku suka mendiskusikan hal-hal yang terjadi di sekitarku' },
      { id: 'm40', teks: 'Aku suka menolong orang' }
    ],
    'Kewirausahaan': [
      { id: 'm5', teks: 'Aku suka membuat target untuk diriku sendiri' },
      { id: 'm10', teks: 'Aku suka meyakinkan teman untuk mengikuti caraku' },
      { id: 'm16', teks: 'Aku suka menjual sesuatu' },
      { id: 'm19', teks: 'Aku suka mendapatkan tantangan baru' },
      { id: 'm29', teks: 'Aku ingin membuka usaha sendiri suatu saat nanti' },
      { id: 'm36', teks: 'Aku suka memimpin kelompok atau kelas' },
      { id: 'm42', teks: 'Aku suka berbicara di depan umum' }
    ],
    'Konvensional': [
      { id: 'm6', teks: 'Aku suka merapikan barang-barang (buku, alat tulis, kamar)' },
      { id: 'm9', teks: 'Aku suka mengerjakan hal-hal dengan instruksi yang jelas' },
      { id: 'm15', teks: 'Aku tidak berkeberatan bekerja melebihi waktu yang ditentukan' },
      { id: 'm24', teks: 'Aku suka memperhatikan detail' },
      { id: 'm25', teks: 'Aku suka merapikan catatan atau LKS' },
      { id: 'm35', teks: 'Aku suka merapikan kamarku' },
      { id: 'm38', teks: 'Aku suka berkegiatan di dalam ruangan dengan meja-kursi' }
    ]
  },
  'A-06': {
    'Mandiri': [
      { id: 'md1', teks: 'Saya lebih fokus belajar sendirian daripada berkelompok' },
      { id: 'md2', teks: 'Saya suka mengatur jadwal belajar sendiri tanpa diarahkan' },
      { id: 'md3', teks: 'Saya lebih cepat selesai kalau mengerjakan tugas sendiri' }
    ],
    'Berkelompok': [
      { id: 'kp1', teks: 'Saya lebih semangat belajar bersama teman-teman' },
      { id: 'kp2', teks: 'Saya lebih paham materi setelah berdiskusi kelompok' },
      { id: 'kp3', teks: 'Saya suka bertukar catatan dan saling menjelaskan dengan teman' }
    ],
    'Terstruktur': [
      { id: 'ts1', teks: 'Saya butuh jadwal dan instruksi yang jelas untuk belajar' },
      { id: 'ts2', teks: 'Saya nyaman dengan urutan materi yang sudah ditentukan' },
      { id: 'ts3', teks: 'Saya suka target dan tenggat waktu yang pasti' }
    ],
    'Fleksibel': [
      { id: 'fl1', teks: 'Saya suka belajar sesuai suasana hati, tidak terjadwal ketat' },
      { id: 'fl2', teks: 'Saya suka mengeksplorasi topik di luar urutan buku' },
      { id: 'fl3', teks: 'Saya lebih kreatif kalau tidak dibatasi aturan ketat' }
    ]
  }
};

/**
 * Pita interpretasi generik dipakai SEMUA instrumen likert (A-02 s.d.
 * A-06): dimensi dengan skor rata-rata TERTINGGI dianggap dimensi
 * dominan siswa tsb. Ambang di bawah cuma dipakai untuk narasi per
 * dimensi (rendah/sedang/tinggi), bukan penentu dominan.
 */
function _pitaInterpretasi_(rataRata) {
  if (rataRata >= 3.25) return 'Tinggi';
  if (rataRata >= 2.25) return 'Sedang';
  return 'Rendah';
}


export { DAFTAR_INSTRUMEN, SKALA_LIKERT, BANK_SOAL, _pitaInterpretasi_ };
