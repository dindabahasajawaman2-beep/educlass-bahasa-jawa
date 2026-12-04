export interface AksaraChar {
  char: string;
  label: string;
  hint?: string;
}

export const AKSARA_CARAKAN: AksaraChar[] = [
  { char: 'ꦲ', label: 'ha/a' },
  { char: 'ꦤ', label: 'na' },
  { char: 'ꦕ', label: 'ca' },
  { char: 'ꦫ', label: 'ra' },
  { char: 'ꦏ', label: 'ka' },
  { char: 'ꦢ', label: 'da' },
  { char: 'ꦠ', label: 'ta' },
  { char: 'ꦱ', label: 'sa' },
  { char: 'ꦮ', label: 'wa' },
  { char: 'ꦭ', label: 'la' },
  { char: 'ꦥ', label: 'pa' },
  { char: 'ꦣ', label: 'dha' },
  { char: 'ꦗ', label: 'ja' },
  { char: 'ꦪ', label: 'ya' },
  { char: 'ꦚ', label: 'nya' },
  { char: 'ꦩ', label: 'ma' },
  { char: 'ꦒ', label: 'ga' },
  { char: 'ꦧ', label: 'ba' },
  { char: 'ꦛ', label: 'tha' },
  { char: 'ꦔ', label: 'nga' },
];

export const AKSARA_SANDHANGAN: AksaraChar[] = [
  { char: 'ꦶ', label: 'wulu (i)' },
  { char: 'ꦸ', label: 'suku (u)' },
  { char: 'ꦺ', label: 'taling (é)' },
  { char: 'ꦺꦴ', label: 'taling tarung (o)' },
  { char: 'ꦼ', label: 'pepet (ê)' },
  { char: 'ꦂ', label: 'layar (-r)' },
  { char: 'ꦁ', label: 'cecak (-ng)' },
  { char: 'ꦃ', label: 'wignyan (-h)' },
  { char: '꧀', label: 'pangkon' },
  { char: 'ꦿ', label: 'cakra (-ra)' },
  { char: 'ꦽ', label: 'keret (-rê)' },
  { char: 'ꦾ', label: 'pengkal (-ya)' },
];

export const AKSARA_MURDA_SWARA_REKAN: AksaraChar[] = [
  { char: 'ꦟ', label: 'Na Murda' },
  { char: 'ꦑ', label: 'Ka Murda' },
  { char: 'ꦡ', label: 'Ta Murda' },
  { char: 'ꦯ', label: 'Sa Murda' },
  { char: 'ꦦ', label: 'Pa Murda' },
  { char: 'ꦘ', label: 'Nya Murda' },
  { char: 'ꦓ', label: 'Ga Murda' },
  { char: 'ꦨ', label: 'Ba Murda' },
  { char: 'ꦄ', label: 'A Swara' },
  { char: 'ꦆ', label: 'I Swara' },
  { char: 'ꦈ', label: 'U Swara' },
  { char: 'ꦌ', label: 'E Swara' },
  { char: 'ꦎ', label: 'O Swara' },
  { char: 'ꦏ꦳', label: 'kha (Rekan)' },
  { char: 'ꦢ꦳', label: 'dza (Rekan)' },
  { char: 'ꦥ꦳', label: 'fa/va (Rekan)' },
  { char: 'ꦗ꦳', label: 'za (Rekan)' },
  { char: 'ꦒ꦳', label: 'gha (Rekan)' },
];

export const ANGKA_JAWA: AksaraChar[] = [
  { char: '꧐', label: '0' },
  { char: '꧑', label: '1' },
  { char: '꧒', label: '2' },
  { char: '꧓', label: '3' },
  { char: '꧔', label: '4' },
  { char: '꧕', label: '5' },
  { char: '꧖', label: '6' },
  { char: '꧗', label: '7' },
  { char: '꧘', label: '8' },
  { char: '꧙', label: '9' },
  { char: '꧋', label: 'adeg-adeg' },
  { char: '꧈', label: 'pada lingsa' },
  { char: '꧉', label: 'pada lungsi' },
];

export interface FlashcardData {
  id: string;
  ngoko: string;
  madya: string;
  kramaInggil: string;
  arti: string;
  contoh: string;
  level: 'Mudah' | 'Sedang' | 'Sulit';
}

export const BUILTIN_FLASHCARDS: FlashcardData[] = [
  { id: 'f1', ngoko: 'Mangan', madya: 'Nedha', kramaInggil: 'Dhahar', arti: 'Makan', contoh: 'Simbah sampun dhahar sekul pecel.', level: 'Mudah' },
  { id: 'f2', ngoko: 'Turu', madya: 'Tilem', kramaInggil: 'Sare', arti: 'Tidur', contoh: 'Bapak saweg sare wonten kamar.', level: 'Mudah' },
  { id: 'f3', ngoko: 'Lunga', madya: 'Kesah', kramaInggil: 'Tindak', arti: 'Pergi / Berangkat', contoh: 'Ibu tindak dhateng peken enjang punika.', level: 'Mudah' },
  { id: 'f4', ngoko: 'Mulih', madya: 'Wangsul', kramaInggil: 'Kondur', arti: 'Pulang', contoh: 'Pak Guru kondur saking sekolah tabuh kalih.', level: 'Mudah' },
  { id: 'f5', ngoko: 'Ngomong', madya: 'Wicanten', kramaInggil: 'Ngendika', arti: 'Berbicara', contoh: 'Eyang ngendika kanthi alus lan wicaksana.', level: 'Sedang' },
  { id: 'f6', ngoko: 'Ndeleng', madya: 'Ningali', kramaInggil: 'Mirsani', arti: 'Melihat / Menonton', contoh: 'Kula lan adhik mirsani pagelaran wayang kulit.', level: 'Sedang' },
  { id: 'f7', ngoko: 'Aweh', madya: 'Nyukani', kramaInggil: 'Maringi', arti: 'Memberi', contoh: 'Bapak maringi buku Aksara Jawa dhateng kula.', level: 'Sedang' },
  { id: 'f8', ngoko: 'Lara', madya: 'Sakit', kramaInggil: 'Gerah', arti: 'Sakit', contoh: 'Sampun tigang dinten simbah gerah waja.', level: 'Sulit' },
  { id: 'f9', ngoko: 'Takon', madya: 'Taken', kramaInggil: 'Nyuwun pirsa / Mundhut pirsa', arti: 'Bertanya', contoh: 'Murid nyuwun pirsa babagan sandhangan wyanjana.', level: 'Sulit' },
  { id: 'f10', ngoko: 'Nggawa', madya: 'Mbekta', kramaInggil: 'Ngasta', arti: 'Membawa', contoh: 'Bu Guru ngasta tas lan buku modul ajar.', level: 'Sulit' },
];

export interface UnggahScenario {
  id: string;
  situasi: string;
  penutur: string;
  mitraTutur: string;
  pertanyaan: string;
  pilihan: string[];
  jawabanBenar: number;
  penjelasan: string;
  level: 'Mudah' | 'Sedang' | 'Sulit';
}

export const BUILTIN_UNGGAH_SCENARIOS: UnggahScenario[] = [
  {
    id: 'u1',
    situasi: 'Di ruang guru sebelum jam pelajaran pertama',
    penutur: 'Murid kelas XI',
    mitraTutur: 'Guru Bahasa Jawa',
    pertanyaan: 'Bagaimana kalimat permisi untuk menanyakan tugas yang tepat?',
    pilihan: [
      'Bu, aku takon tugase wingi opo ya?',
      'Nuwun sewu Bu, kula badhe nyuwun pirsa babagan tugas ingkang kalawingi.',
      'Nuwun sewu Bu, sampeyan punapa sampun dhahar?',
      'Bu, kula badhe tanglet tugas kula punapa sampun sampeyan priksa?',
    ],
    jawabanBenar: 1,
    penjelasan: 'Kepada guru digunakan Krama Alus dengan merendahkan diri (kula nyuwun pirsa) dan tidak memakai kata "sampeyan" atau ngoko.',
    level: 'Mudah',
  },
  {
    id: 'u2',
    situasi: 'Bercakap santai dengan teman sebaya di halaman sekolah',
    penutur: 'Siswa A',
    mitraTutur: 'Siswa B (teman akrab)',
    pertanyaan: 'Kalimat manakah yang paling sesuai secara unggah-ungguh?',
    pilihan: [
      'Kowe mengko sore sida melu latihan gamelan apa ora?',
      'Panjenengan mangke sonten tamtu ndherek latihan karawitan?',
      'Dalem mangke badhe tindak dalemipun panjenengan.',
      'Sampeyan dhahar sekul rumiyin nggih.',
    ],
    jawabanBenar: 0,
    penjelasan: 'Antar teman sebaya yang akrab menggunakan ragam Ngoko Lugu agar terasa hangat dan wajar.',
    level: 'Mudah',
  },
  {
    id: 'u3',
    situasi: 'Menyambut tamu orang tua di acara pentas seni sekolah',
    penutur: 'Pranatacara (siswa)',
    mitraTutur: 'Tamu undangan & wali murid',
    pertanyaan: 'Ungkapan persilakan duduk yang santun adalah...',
    pilihan: [
      'Monggo padha lungguh kabeh ing kursi ngarep.',
      'Sumangga kula aturi pinarak wonten papan palenggahan ingkang sampun kasadiyakaken.',
      'Mangga sami tilem rumiyin wonten pendhapa.',
      'Mangga sampeyan lenggah wonten ngajeng kula.',
    ],
    jawabanBenar: 1,
    penjelasan: '"Sumangga kula aturi pinarak..." merupakan ungkapan Krama Alus baku dalam pranatacara.',
    level: 'Sedang',
  },
  {
    id: 'u4',
    situasi: 'Berbicara dengan adik kelas yang baru dikenal',
    penutur: 'Kakak kelas XII',
    mitraTutur: 'Adik kelas X (belum akrab)',
    pertanyaan: 'Ragam bahasa apakah yang paling bijak digunakan agar tetap menghargai lawan bicara?',
    pilihan: [
      'Ngoko Lugu kasar',
      'Ngoko Alus atau Krama Madya ringan',
      'Krama Inggil untuk diri sendiri',
      'Basa Kedhaton sepenuhnya',
    ],
    jawabanBenar: 1,
    penjelasan: 'Ngoko Alus atau Krama Madya menunjukkan keakraban sekaligus penghormatan kepada lawan bicara yang belum terlalu akrab.',
    level: 'Sulit',
  },
];

export interface AksaraDrillItem {
  id: string;
  aksara: string;
  latin: string;
  kategori: 'Carakan' | 'Sandhangan' | 'Pasangan' | 'Murda/Swara' | 'Angka Jawa';
  opsi: string[];
  penjelasan: string;
}

export const BUILTIN_AKSARA_DRILLS: AksaraDrillItem[] = [
  {
    id: 'a1',
    aksara: 'ꦧꦱꦗꦮ',
    latin: 'basa jawa',
    kategori: 'Carakan',
    opsi: ['basa jawa', 'baca jaya', 'bapa kawa', 'rasa jawa'],
    penjelasan: 'ꦧ (ba) + ꦱ (sa) + ꦗ (ja) + ꦮ (wa) = basa jawa.',
  },
  {
    id: 'a2',
    aksara: 'ꦱꦶꦤꦲꦸ',
    latin: 'sinau',
    kategori: 'Sandhangan',
    opsi: ['sinau', 'sanai', 'sunau', 'sanyu'],
    penjelasan: 'ꦱꦶ (si, wulu) + ꦤ (na) + ꦲꦸ (u, suku) = sinau.',
  },
  {
    id: 'a3',
    aksara: 'ꦔꦸꦫꦶꦃꦔꦸꦫꦶ',
    latin: 'nguri-uri',
    kategori: 'Sandhangan',
    opsi: ['nguri-uri', 'ngari-ari', 'ngoro-oro', 'ngeri-eri'],
    penjelasan: 'ꦔꦸ (ngu) + ꦫꦶ (ri) dengan wignyan/suku.',
  },
  {
    id: 'a4',
    aksara: 'ꦯꦸꦫꦏꦂꦠ',
    latin: 'Surakarta',
    kategori: 'Murda/Swara',
    opsi: ['Surakarta', 'Yogyakarta', 'Sukoharjo', 'Purwokerto'],
    penjelasan: 'Menggunakan ꦯ (Sa Murda) untuk penulisan nama kota/kehormatan: Su-ra-kar-ta (layar).',
  },
  {
    id: 'a5',
    aksara: '꧇꧒꧐꧒꧖꧇',
    latin: '2026',
    kategori: 'Angka Jawa',
    opsi: ['2026', '2025', '1945', '2036'],
    penjelasan: 'Pada pangkat ꧇ mengapit angka Jawa ꧒ (2), ꧐ (0), ꧒ (2), ꧖ (6).',
  },
  {
    id: 'a6',
    aksara: 'ꦩꦔꦤ꧀ꦱꦼꦒ',
    latin: 'mangan sega',
    kategori: 'Pasangan',
    opsi: ['mangan sega', 'mangan seka', 'manan sega', 'mangun sega'],
    penjelasan: 'Aksara ꦤ mendapat pasangan ꧀ꦱ (pasangan sa) sehingga vokal a pada na mati menjadi "mangan sega".',
  },
];

export const BUILTIN_CULTURE_GUESS = [
  {
    id: 'c1',
    title: 'Wayang Kulit Purwa',
    image: '/src/assets/images/media_wayang_kulit_1796387401504.jpg',
    question: 'Seni pertunjukan bayangan warisan budaya Jawa yang dipimpin oleh seorang dalang adalah...',
    options: ['Wayang Kulit', 'Ketoprak', 'Ludruk', 'Srandul'],
    correctIndex: 0,
    fact: 'Wayang Kulit memadukan seni rupa tatah sungging, sastra pewayangan, suluk, dan iringan gamelan.',
  },
  {
    id: 'c2',
    title: 'Bonang & Gamelan Jawa',
    image: '/src/assets/images/media_gamelan_karawitan_1796387402238.jpg',
    question: 'Instrumen gamelan berderet dua baris berbahan perunggu yang berfungsi sebagai pemangku lagu disebut...',
    options: ['Saron', 'Bonang', 'Gender', 'Kendhang'],
    correctIndex: 1,
    fact: 'Bonang Barung dan Bonang Penerus memainkan pola sekaran dan mipil dalam laras Slendro maupun Pelog.',
  },
  {
    id: 'c3',
    title: 'Naskah Lontar & Manuskrip Jawa',
    image: '/src/assets/images/media_aksara_jawa_1796387401420.jpg',
    question: 'Media tulis tradisional dari daun siwalan yang digunakan leluhur Nusantara untuk menulis sastra Jawa adalah...',
    options: ['Batu Prasasti', 'Naskah Lontar', 'Kertas Dluwang', 'Kain Mori'],
    correctIndex: 1,
    fact: 'Kata lontar berasal dari "ron tal" (daun tal/siwalan) yang ditoreh menggunakan pisau pengutik.',
  },
  {
    id: 'c4',
    title: 'Arsitektur Pendhapa Joglo',
    image: '/src/assets/images/hero_java_culture_1796387399222.jpg',
    question: 'Bagian depan rumah tradisional Jawa yang terbuka luas untuk menerima tamu dan musyawarah warga disebut...',
    options: ['Gandhok', 'Sentong', 'Pendhapa', 'Pringgitan'],
    correctIndex: 2,
    fact: 'Pendhapa melambangkan keterbukaan, keramahtamahan (sumeh), dan gotong royong masyarakat Jawa.',
  },
];

export const BUILTIN_CROSSWORD = {
  title: 'Teka-Teki Silang Kawruh Basa & Tembang',
  clues: [
    { id: '1M', dir: 'Mendatar', num: 1, clue: 'Krama inggilipun tembung "mangan" (6 huruf)', answer: 'DHAHAR' },
    { id: '2M', dir: 'Mendatar', num: 2, clue: 'Tembang macapat ingkang watakipun welas asih lan sedhih (5 huruf)', answer: 'MIJIL' },
    { id: '3M', dir: 'Mendatar', num: 3, clue: 'Guru wilangan lan guru lagu saben gatra tembang kinanthi baris kapisan (2 angka + huruf, misal 8U)', answer: '8U' },
    { id: '4M', dir: 'Mendatar', num: 4, clue: 'Aksara Jawa ingkang cacahipun wonten 20 diarani aksara... (7 huruf)', answer: 'CARAKAN' },
    { id: '5M', dir: 'Mendatar', num: 5, clue: 'Unen-unen kang ajeg panganggone, mawa teges entar, nanging ora ngemu surasa pepindhan (9 huruf)', answer: 'PARIBASAN' },
  ],
};

export const BUILTIN_WORDSEARCH = {
  title: 'Cari Kata: Tembang Macapat & Unsur Budaya',
  words: ['POCUNG', 'GAMBUH', 'MIJIL', 'KINANTHI', 'SINOM', 'WAYANG', 'KRAMA', 'NGOKO'],
  grid: [
    ['P', 'O', 'C', 'U', 'N', 'G', 'A', 'K', 'R', 'S'],
    ['G', 'A', 'M', 'B', 'U', 'H', 'X', 'I', 'T', 'I'],
    ['W', 'M', 'I', 'J', 'I', 'L', 'B', 'N', 'Y', 'N'],
    ['A', 'D', 'K', 'R', 'A', 'M', 'A', 'A', 'Z', 'O'],
    ['Y', 'Q', 'N', 'G', 'O', 'K', 'O', 'N', 'L', 'M'],
    ['A', 'P', 'R', 'S', 'T', 'U', 'V', 'T', 'W', 'X'],
    ['N', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'],
    ['G', 'K', 'L', 'M', 'N', 'O', 'P', 'I', 'Q', 'R'],
  ],
};

export const BUILTIN_WHEEL_CHALLENGES = [
  'Ucapna tembung "Aku arep mulih saiki" nganggo Krama Alus!',
  'Sebutna 3 jeneng tembang Macapat lan watake!',
  'Wacanen aksara iki: ꦧꦸꦢꦪꦗꦮ (Budaya Jawa)!',
  'Gawenen ukara nganggo paribasan "Becik ketitik ala ketara"!',
  'Sebutna 5 sandhangan swara ing Aksara Jawa!',
  'Terangna bedane Ngoko Lugu lan Ngoko Alus!',
  'Ucapna salam pambuka pranatacara nganggo basa Krama!',
  'Sebutna jeneng tokoh Pandhawa Lima kanthi urut!',
];

export const BUILTIN_SENTENCE_SCRAMBLE = [
  {
    id: 's1',
    meaning: 'Ibu pergi ke pasar membeli beras dan gula.',
    tokens: ['Ibu', 'tindak', 'dhateng', 'peken', 'mundhut', 'uwos', 'kaliyan', 'gendhis.'],
  },
  {
    id: 's2',
    meaning: 'Kita semua wajib melestarikan bahasa dan budaya Jawa.',
    tokens: ['Kita', 'sedaya', 'wajib', 'nguri-uri', 'basa', 'saha', 'kabudayan', 'Jawi.'],
  },
  {
    id: 's3',
    meaning: 'Bapak guru sedang mengajar menulis Aksara Jawa.',
    tokens: ['Bapak', 'guru', 'saweg', 'mucal', 'nyerat', 'Aksara', 'Jawi.'],
  },
];
