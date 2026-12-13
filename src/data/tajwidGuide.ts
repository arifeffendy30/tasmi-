export interface TajwidRule {
  id: string;
  title: string;
  arabicExample: string;
  readAs: string;
  summary: string;
  commonMistake: string;
}

export const TAJWID_RULES: TajwidRule[] = [
  {
    id: 'mad-thabii',
    title: "Mad Thabi'i (Panjang 2 Harakat)",
    arabicExample: 'قَالَ · يَقُولُ · قِيلَ',
    readAs: 'Dipanjangkan tepat 2 ketukan / 2 harakat',
    summary:
      'Terjadi ketika huruf berharakat fathah bertemu alif, dhammah bertemu wawu sukun, atau kasrah bertemu ya sukun.',
    commonMistake:
      'Sering dibaca terlalu pendek seperti 1 harakat atau terlalu panjang lebih dari 2 harakat.',
  },
  {
    id: 'ghunnah',
    title: 'Ghunnah Musyaddadah (Dengung)',
    arabicExample: 'إِنَّ · ثُمَّ · النَّاسِ',
    readAs: 'Dengung jelas ke rongga hidung selama 2–3 harakat',
    summary:
      'Setiap huruf Nun bertasydid (نّ) atau Mim bertasydid (مّ) wajib ditahan dengan suara dengung yang mantap.',
    commonMistake:
      'Langsung melewati tasydid tanpa menahan dengung sehingga bacaan terdengar terburu-buru.',
  },
  {
    id: 'qalqalah',
    title: 'Qalqalah (Pantulan Huruf)',
    arabicExample: 'قُلْ هُوَ اللَّهُ أَحَدٌ · لَمْ يَلِدْ',
    readAs: 'Memantul ringan (Sughra) atau mantap di akhir ayat (Kubra)',
    summary:
      'Berlaku pada lima huruf: ق ط ب ج د ketika berharakat sukun asli maupun sukun karena waqaf.',
    commonMistake:
      'Pantulan berubah menjadi huruf vokal tambahan (seperti "ahada") atau malah hilang sama sekali.',
  },
  {
    id: 'ikhfa',
    title: 'Ikhfa Haqiqi (Samar & Dengung)',
    arabicExample: 'مِن شَرِّ · أَنزَلْنَاهُ · مَن تَزَكَّىٰ',
    readAs: 'Disamarkan ke makhraj huruf berikutnya disertai dengung',
    summary:
      'Terjadi apabila Nun sukun atau tanwin bertemu salah satu dari 15 huruf ikhfa.',
    commonMistake:
      'Nun sukun dibaca terlalu jelas (izhar) atau posisi lidah langsung menempel rapat.',
  },
  {
    id: 'mad-wajib',
    title: 'Mad Wajib Muttashil (4–5 Harakat)',
    arabicExample: 'إِذَا جَاءَ · السَّمَاءِ · أُولَٰئِكَ',
    readAs: 'Dipanjangkan 4 hingga 5 harakat secara konsisten',
    summary:
      'Mad thabi’i yang bertemu huruf hamzah dalam satu kata yang sama.',
    commonMistake:
      'Dibaca hanya 2 harakat sehingga mengurangi hak panjang bacaan tartil.',
  },
  {
    id: 'idgham-bighunnah',
    title: 'Idgham Bighunnah (Melebur & Dengung)',
    arabicExample: 'مَن يَخْشَىٰ · خَيْرًا يَرَهُ',
    readAs: 'Dilebur ke huruf ي ن م و dengan dengung 2 harakat',
    summary:
      'Nun sukun atau tanwin bertemu huruf ي, ن, م, atau و dalam dua kata terpisah.',
    commonMistake:
      'Suara dengung hilang sehingga terdengar seperti idgham bilaghunnah.',
  },
  {
    id: 'wafa-hijaz',
    title: 'Irama Hijaz Metode Wafa (Datar · Naik · Turun)',
    arabicExample: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
    readAs: 'Alunan nada Hijaz berpola Datar – Naik – Turun secara ritmis',
    summary:
      'Ciri khas Metode Wafa (pendekatan otak kanan): menyelaraskan ketukan bacaan dengan nada Hijaz yang syahdu tanpa mengorbankan makhraj dan panjang-pendek.',
    commonMistake:
      'Mengejar nada terlalu tinggi hingga harakat atau mad menjadi berubah panjangnya.',
  },
  {
    id: 'wafa-ghorib',
    title: 'Kaidah Ghorib (Bacaan Khusus Al-Qur\'an)',
    arabicExample: 'مَجْرَاهَا · لَا تَأْمَنَّا · عِوَجًا ۜ قَيِّمًا',
    readAs: 'Imalah, Isymam, Saktah, Naql, dan Tashil sesuai riwayat Hafsh',
    summary:
      'Materi khusus dalam buku Wafa Ghorib & Tajwid untuk ayat-ayat yang memiliki cara baca khusus di luar kaidah umum.',
    commonMistake:
      'Membaca lafal ghorib seperti tulisan biasa tanpa berhenti sejenak (Saktah) atau tanpa memiringkan vokal (Imalah).',
  },
];
