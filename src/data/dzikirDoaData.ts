import type { DzikirDoaItem } from '../types/quran';

export const DZIKIR_DOA_LIST: DzikirDoaItem[] = [
  // 1. DZIKIR SETELAH SHOLAT (SHAHIH)
  {
    id: 'sholat-istighfar',
    category: 'setelah_sholat',
    title: 'Istighfar Setelah Salam',
    repeatCount: 3,
    arabic: 'أَسْتَغْفِرُ اللَّهَ',
    latin: 'Astaghfirullāh (3×)',
    translation: 'Aku memohon ampun kepada Allah.',
    source: 'HR. Muslim no. 591',
    kidNote: 'Dibaca tepat setelah salam sebanyak 3 kali.',
  },
  {
    id: 'sholat-antassalam',
    category: 'setelah_sholat',
    title: 'Doa Keselamatan (Allahumma Antas-Salam)',
    arabic:
      'اللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ، تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ',
    latin:
      'Allāhumma antas-salāmu wa minkas-salām, tabārakta yā dzal-jalāli wal-ikrām.',
    translation:
      'Ya Allah, Engkaulah Yang Maha Damai (pemberi keselamatan) dan dari-Mulah segala keselamatan. Maha Suci Engkau, wahai Tuhan Pemilik keagungan dan kemuliaan.',
    source: 'HR. Muslim no. 591',
  },
  {
    id: 'sholat-tahlil',
    category: 'setelah_sholat',
    title: 'Kalimat Tauhid Setelah Sholat',
    arabic:
      'لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ، اللَّهُمَّ لَا مَانِعَ لِمَا أَعْطَيْتَ وَلَا مُعْطِيَ لِمَا مَنَعْتَ وَلَا يَنْفَعُ ذَا الْجَدِّ مِنْكَ الْجَدُّ',
    latin:
      'Lā ilāha illallāhu wahdahu lā syarīka lah, lahul-mulku wa lahul-hamdu wa huwa ‘alā kulli syai’in qadīr. Allāhumma lā māni‘a limā a‘thaita wa lā mu‘thiya limā mana‘ta wa lā yanfa‘u dzal-jaddi minkal-jadd.',
    translation:
      'Tidak ada sesembahan yang berhak disembah kecuali Allah semata, tiada sekutu bagi-Nya. Milik-Nya segala kerajaan dan pujian, dan Dia Maha Kuasa atas segala sesuatu. Ya Allah, tiada yang dapat menghalangi apa yang Engkau berikan, dan tiada yang dapat memberi apa yang Engkau halangi.',
    source: 'HR. Bukhari no. 844 & Muslim no. 593',
  },
  {
    id: 'sholat-tasbih',
    category: 'setelah_sholat',
    title: 'Tasbih',
    repeatCount: 33,
    arabic: 'سُبْحَانَ اللَّهِ',
    latin: 'Subhānallāh (33×)',
    translation: 'Maha Suci Allah.',
    source: 'HR. Muslim no. 597',
    kidNote: 'Gunakan ruas jari kanan atau ketuk tombol hitung 33 kali.',
  },
  {
    id: 'sholat-tahmid',
    category: 'setelah_sholat',
    title: 'Tahmid',
    repeatCount: 33,
    arabic: 'الْحَمْدُ لِلَّهِ',
    latin: 'Alhamdulillāh (33×)',
    translation: 'Segala puji bagi Allah.',
    source: 'HR. Muslim no. 597',
  },
  {
    id: 'sholat-takbir',
    category: 'setelah_sholat',
    title: 'Takbir',
    repeatCount: 33,
    arabic: 'اللَّهُ أَكْبَرُ',
    latin: 'Allāhu Akbar (33×)',
    translation: 'Allah Maha Besar.',
    source: 'HR. Muslim no. 597',
  },
  {
    id: 'sholat-penggenap-100',
    category: 'setelah_sholat',
    title: 'Penggenap Hitungan ke-100',
    arabic:
      'لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ',
    latin:
      'Lā ilāha illallāhu wahdahu lā syarīka lah, lahul-mulku wa lahul-hamdu wa huwa ‘alā kulli syai’in qadīr.',
    translation:
      'Tidak ada sesembahan yang berhak disembah selain Allah semata, tiada sekutu bagi-Nya. Milik-Nya segala kerajaan dan segala pujian, dan Dia Maha Kuasa atas segala sesuatu.',
    source: 'HR. Muslim no. 597',
  },
  {
    id: 'sholat-muinn',
    category: 'setelah_sholat',
    title: 'Doa Agar Dimudahkan Berdzikir & Bersyukur',
    arabic: 'اللَّهُمَّ أَعِنِّي عَلَىٰ ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ',
    latin: 'Allāhumma a‘innī ‘alā dzikrika wa syukrika wa husni ‘ibādatik.',
    translation:
      'Ya Allah, tolonglah aku agar selalu mengingat-Mu, bersyukur kepada-Mu, dan beribadah kepada-Mu dengan baik.',
    source: 'HR. Abu Dawud no. 1522 & An-Nasa’i (Shahih)',
  },
  {
    id: 'sholat-ilmu-rezeki',
    category: 'setelah_sholat',
    title: 'Doa Ilmu Bermanfaat (Setelah Sholat Subuh)',
    arabic:
      'اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْمًا نَافِعًا، وَرِزْقًا طَيِّبًا، وَعَمَلًا مُتَقَبَّلًا',
    latin:
      'Allāhumma innī as’aluka ‘ilman nāfi‘an, wa rizqan thayyiban, wa ‘amalan mutaqabbalā.',
    translation:
      'Ya Allah, sungguh aku memohon kepada-Mu ilmu yang bermanfaat, rezeki yang baik dan halal, serta amal perbuatan yang diterima.',
    source: 'HR. Ibnu Majah no. 925 (Shahih)',
  },

  // 2. DOA-DOA HARIAN ANAK MUSLIM (SHAHIH)
  {
    id: 'doa-belajar',
    category: 'doa_harian',
    title: 'Doa Sebelum Belajar / Mengaji',
    arabic: 'رَبِّ زِدْنِي عِلْمًا',
    latin: 'Rabbi zidnī ‘ilmā.',
    translation: 'Ya Tuhanku, tambahkanlah ilmu kepadaku.',
    source: 'QS. Taha: 114',
    kidNote: 'Bacalah sebelum mulai belajar di sekolah atau mengaji.',
  },
  {
    id: 'doa-orangtua',
    category: 'doa_harian',
    title: 'Doa Untuk Kedua Orang Tua',
    arabic: 'رَبِّ ارْحَمْهُمَا كَمَا رَبَّيَانِي صَغِيرًا',
    latin: 'Rabbir-hamhumā kamā rabbayānī shaghīrā.',
    translation:
      'Ya Tuhanku, sayangilah kedua orang tuaku sebagaimana mereka berdua telah menyayangi dan mendidikku di waktu kecil.',
    source: 'QS. Al-Isra’: 24',
  },
  {
    id: 'doa-sebelum-makan',
    category: 'doa_harian',
    title: 'Doa Sebelum Makan',
    arabic: 'بِسْمِ اللَّهِ',
    latin: 'Bismillāh.',
    translation: 'Dengan menyebut nama Allah.',
    source: 'HR. Bukhari no. 5376 & Muslim no. 2022',
    kidNote: 'Jika lupa membaca di awal, bacalah: Bismillāhi awwalahu wa ākhirahu.',
  },
  {
    id: 'doa-sesudah-makan',
    category: 'doa_harian',
    title: 'Doa Sesudah Makan',
    arabic:
      'الْحَمْدُ لِلَّهِ الَّذِي أَطْعَمَنِي هَٰذَا وَرَزَقَنِيهِ مِنْ غَيْرِ حَوْلٍ مِنِّي وَلَا قُوَّةٍ',
    latin:
      'Alhamdulillāhil-ladzī ath‘amanī hādzā wa razaqanīhi min ghairi haulin minnī wa lā quwwah.',
    translation:
      'Segala puji bagi Allah yang telah memberiku makanan ini dan merezekikannya kepadaku tanpa daya dan kekuatan dariku.',
    source: 'HR. Tirmidzi no. 3458 & Abu Dawud no. 4023 (Hasan)',
  },
  {
    id: 'doa-sebelum-tidur',
    category: 'doa_harian',
    title: 'Doa Sebelum Tidur',
    arabic: 'بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا',
    latin: 'Bismikallāhumma amūtu wa ahyā.',
    translation: 'Dengan nama-Mu ya Allah aku mati (tidur) dan aku hidup (bangun).',
    source: 'HR. Bukhari no. 6324',
  },
  {
    id: 'doa-bangun-tidur',
    category: 'doa_harian',
    title: 'Doa Bangun Tidur',
    arabic:
      'الْحَمْدُ لِلَّهِ الَّذِي أَحْيَانَا بَعْدَ مَا أَمَاتَنَا وَإِلَيْهِ النُّشُورُ',
    latin:
      'Alhamdulillāhil-ladzī ahyānā ba‘da mā amātanā wa ilaihin-nusyūr.',
    translation:
      'Segala puji bagi Allah yang telah menghidupkan kami kembali setelah mematikan (menidurkan) kami, dan hanya kepada-Nya kami kembali.',
    source: 'HR. Bukhari no. 6312',
  },
  {
    id: 'doa-keluar-rumah',
    category: 'doa_harian',
    title: 'Doa Keluar Rumah (Menuju Sekolah / Masjid)',
    arabic:
      'بِسْمِ اللَّهِ، تَوَكَّلْتُ عَلَى اللَّهِ، لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ',
    latin: 'Bismillāh, tawakkaltu ‘alallāh, lā haula wa lā quwwata illā billāh.',
    translation:
      'Dengan nama Allah, aku bertawakal kepada Allah. Tidak ada daya dan kekuatan kecuali dengan pertolongan Allah.',
    source: 'HR. Abu Dawud no. 5095 & Tirmidzi no. 3426 (Shahih)',
  },
  {
    id: 'doa-masuk-masjid',
    category: 'doa_harian',
    title: 'Doa Masuk Masjid',
    arabic: 'اللَّهُمَّ افْتَحْ لِي أَبْوَابَ رَحْمَتِكَ',
    latin: 'Allāhummaf-tah lī abwāba rahmatik.',
    translation: 'Ya Allah, bukakanlah untukku pintu-pintu rahmat-Mu.',
    source: 'HR. Muslim no. 713',
  },

  // 3. DZIKIR PAGI & PETANG PILIHAN (SHAHIH)
  {
    id: 'pagi-radhitu',
    category: 'dzikir_pagi_petang',
    title: 'Ikrar Keridhaan Pagi & Petang',
    repeatCount: 3,
    arabic:
      'رَضِيتُ بِاللَّهِ رَبًّا، وَبِالْإِسْلَامِ دِينًا، وَبِمُحَمَّدٍ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ نَبِيًّا',
    latin:
      'Radhītu billāhi rabbā, wa bil-islāmi dīnā, wa bi-Muhammadin shallallāhu ‘alaihi wa sallama nabiyyā.',
    translation:
      'Aku ridha Allah sebagai Tuhanku, Islam sebagai agamaku, dan Nabi Muhammad shallallahu ‘alaihi wa sallam sebagai nabiku.',
    source: 'HR. Abu Dawud no. 5072 & Tirmidzi (Hasan Shahih)',
  },
  {
    id: 'pagi-bismillah',
    category: 'dzikir_pagi_petang',
    title: 'Dzikir Perlindungan dari Bahaya',
    repeatCount: 3,
    arabic:
      'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ',
    latin:
      'Bismillāhil-ladzī lā yadhurru ma‘as-mihi syai’un fil-ardhi wa lā fis-samā’i wa huwas-samī‘ul-‘alīm.',
    translation:
      'Dengan nama Allah yang bersama nama-Nya tidak ada sesuatu pun yang dapat membahayakan di bumi maupun di langit, dan Dialah Yang Maha Mendengar lagi Maha Mengetahui.',
    source: 'HR. Abu Dawud no. 5088 & Tirmidzi no. 3388 (Shahih)',
  },
  {
    id: 'pagi-sayyidul-istighfar',
    category: 'dzikir_pagi_petang',
    title: 'Sayyidul Istighfar (Penghulu Istighfar)',
    arabic:
      'اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَٰهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَىٰ عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ',
    latin:
      'Allāhumma anta rabbī lā ilāha illā anta, khalaqtanī wa ana ‘abduka, wa ana ‘alā ‘ahdika wa wa‘dika mastatha‘tu, a‘ūdzu bika min syarri mā shana‘tu, abū’u laka bini‘matika ‘alayya wa abū’u bidzanbī faghfir lī fa innahu lā yaghfirudz-dzunūba illā anta.',
    translation:
      'Ya Allah, Engkaulah Tuhanku, tidak ada sesembahan yang berhak disembah selain Engkau. Engkau telah menciptakanku dan aku adalah hamba-Mu. Aku berusaha menepati janji dan ikrar kepada-Mu semampuku. Aku berlindung kepada-Mu dari keburukan perbuatan yang telah kulakukan. Aku mengakui nikmat-Mu atasku, dan aku mengakui dosaku, maka ampunilah aku, karena sesungguhnya tidak ada yang dapat mengampuni dosa selain Engkau.',
    source: 'HR. Bukhari no. 6306',
  },
];
