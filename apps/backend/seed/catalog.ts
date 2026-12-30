/** Example content. Prices, stock and texts are placeholders to edit. */

interface DemoProduct {
  slug: string
  name: string
  category: string
  description: string
  material: string
  dimensions: string
  weightGrams: number
  featured: boolean
  /** Vertical focal point of the photo, in percent */
  focusY: number
  variants: Array<{
    name: string
    price: number
    compareAtPrice?: number
    stock: number
  }>
}

/** The shop only shows categories that have products */
export const demoCategories = [
  {
    slug: "totes",
    name: "Tote",
    description: "Tas bahu yang lega untuk ke pasar, kantor, atau pantai.",
  },
  {
    slug: "slings",
    name: "Tas Selempang",
    description: "Tas yang membuat kedua tangan tetap bebas.",
  },
  {
    slug: "pouches",
    name: "Pouch & Clutch",
    description: "Untuk alat rias, kabel, atau acara malam.",
  },
  {
    slug: "backpacks",
    name: "Ransel",
    description: "Ransel rajut yang ringan.",
  },
  {
    slug: "purses",
    name: "Dompet",
    description: "Dompet rajut untuk uang, kartu, dan barang kecil.",
  },
  {
    slug: "hats",
    name: "Topi",
    description: "Topi rajut untuk anak dan dewasa.",
  },
  {
    slug: "keychains",
    name: "Gantungan Kunci",
    description: "Hiasan kecil untuk kunci dan tas.",
  },
]

const COTTON = "Benang katun, lapisan kain"

export const demoProducts: DemoProduct[] = [
  {
    slug: "granny-square-tote",
    name: "Tote Granny Square",
    category: "totes",
    description:
      "Setiap kotak dirajut satu per satu lalu disambung dengan tangan, jadi susunan warnanya selalu berbeda.\n\n- Tali bahu panjang\n- Bagian atas terbuka\n- Warna bisa sedikit berbeda dari foto",
    material: COTTON,
    dimensions: "36 × 34 × 10 cm",
    weightGrams: 450,
    featured: true,
    focusY: 85,
    variants: [{ name: "", price: 385_000, stock: 4 }],
  },
  {
    slug: "maroon-stripe-tote",
    name: "Tote Garis Marun",
    category: "totes",
    description:
      "Tusuk kerang warna mustard di atas dasar marun tua. Talinya dirajut menyatu dengan badan tas, jadi tidak ada sambungan yang bisa lepas.",
    material: COTTON,
    dimensions: "38 × 30 × 10 cm",
    weightGrams: 400,
    featured: true,
    focusY: 52,
    variants: [
      { name: "Reguler", price: 285_000, stock: 6 },
      { name: "Besar", price: 335_000, stock: 3 },
    ],
  },
  {
    slug: "rainbow-stripe-tote",
    name: "Tote Garis Pelangi",
    category: "totes",
    description:
      "Garis-garis tipis dari sisa benang rajutan lain, dengan sederet bunga kuning di satu sisi.",
    material: COTTON,
    dimensions: "40 × 28 × 12 cm",
    weightGrams: 420,
    featured: false,
    focusY: 50,
    variants: [{ name: "", price: 295_000, compareAtPrice: 340_000, stock: 2 }],
  },
  {
    slug: "espresso-drawstring",
    name: "Tas Serut Espresso",
    category: "totes",
    description:
      "Rajutan longgar warna cokelat tua yang ditutup dengan tali serut kepang. Talinya ramping dan nyaman di bahu.",
    material: "Benang poliester, lapisan kain",
    dimensions: "32 × 34 cm",
    weightGrams: 350,
    featured: true,
    focusY: 70,
    variants: [{ name: "", price: 245_000, stock: 5 }],
  },
  {
    slug: "ocean-ombre-sling",
    name: "Selempang Ombre Laut",
    category: "slings",
    description:
      "Gradasi dari abu muda ke biru dongker, dengan tiga mawar rajut di bagian depan. Talinya bergaris senada.",
    material: COTTON,
    dimensions: "28 × 18 × 6 cm",
    weightGrams: 280,
    featured: true,
    focusY: 50,
    variants: [{ name: "", price: 265_000, stock: 7 }],
  },
  {
    slug: "scarlet-scales-sling",
    name: "Selempang Sisik Merah",
    category: "slings",
    description:
      "Tusuk buaya yang bertumpuk membentuk sisik pada tas selempang merah ini. Tepinya dihiasi sederet manik mutiara.",
    material: "Benang katun, manik mutiara, lapisan kain",
    dimensions: "26 × 18 × 6 cm",
    weightGrams: 320,
    featured: true,
    focusY: 80,
    variants: [{ name: "", price: 315_000, stock: 3 }],
  },
  {
    slug: "mint-houndstooth-sling",
    name: "Selempang Houndstooth Mint",
    category: "slings",
    description:
      "Tas selempang kecil bermotif houndstooth mint dan abu. Pas untuk ponsel, kunci, dan dompet.",
    material: COTTON,
    dimensions: "18 × 21 × 4 cm",
    weightGrams: 220,
    featured: true,
    focusY: 100,
    variants: [{ name: "", price: 215_000, stock: 8 }],
  },
  {
    slug: "dusty-rose-bucket",
    name: "Tas Bahu Dusty Rose",
    category: "slings",
    description:
      "Rajutan bergaris timbul warna mawar lembut, dengan tali ramping dan ring logam.",
    material: "Benang katun, tali kulit sintetis",
    dimensions: "22 × 24 × 6 cm",
    weightGrams: 300,
    featured: true,
    focusY: 90,
    variants: [{ name: "", price: 255_000, stock: 5 }],
  },
  {
    slug: "ruby-lace-flap",
    name: "Tas Renda Rubi",
    category: "slings",
    description:
      "Renda warna krem menutup badan tas merah rubi, dikunci dengan kancing rajut.",
    material: COTTON,
    dimensions: "24 × 22 × 8 cm",
    weightGrams: 300,
    featured: true,
    focusY: 35,
    variants: [{ name: "", price: 275_000, stock: 0 }],
  },
  {
    slug: "blue-blossom-pouch",
    name: "Pouch Bunga Biru",
    category: "pouches",
    description:
      "Krem di atas, biru denim di bawah, dengan tiga bunga rajut besar di bagian depan. Ditutup dengan ritsleting.",
    material: COTTON,
    dimensions: "30 × 22 cm",
    weightGrams: 240,
    featured: true,
    focusY: 72,
    variants: [{ name: "", price: 195_000, stock: 9 }],
  },
  {
    slug: "lava-gray-clutch",
    name: "Clutch Abu Lava",
    category: "pouches",
    description:
      "Clutch polos warna abu lava dengan rajutan rapat dan rumbai manik di ritsletingnya.",
    material: COTTON,
    dimensions: "28 × 16 cm",
    weightGrams: 200,
    featured: true,
    focusY: 50,
    variants: [{ name: "", price: 175_000, stock: 10 }],
  },
  {
    slug: "sage-two-tone-pouch",
    name: "Pouch Sage Dua Warna",
    category: "pouches",
    description:
      "Pouch lebar warna hijau sage dengan pita cokelat keabuan. Alasnya datar sehingga bisa berdiri tegak.",
    material: COTTON,
    dimensions: "26 × 17 × 8 cm",
    weightGrams: 220,
    featured: true,
    focusY: 48,
    variants: [{ name: "", price: 185_000, stock: 6 }],
  },
  {
    slug: "sunset-melange-purse",
    name: "Dompet Melange Senja",
    category: "purses",
    description:
      "Benang sembur oranye, krem, dan lila membuat pola yang berbeda di setiap dompet. Dilengkapi tali pergelangan.",
    material: COTTON,
    dimensions: "20 × 14 × 4 cm",
    weightGrams: 150,
    featured: true,
    focusY: 75,
    variants: [{ name: "", price: 135_000, stock: 12 }],
  },
  {
    slug: "flower-garden-pouch",
    name: "Pouch Taman Bunga",
    category: "pouches",
    description:
      "Deretan bunga kecil warna-warni di atas pouch merah tua dengan ritsleting.",
    material: COTTON,
    dimensions: "24 × 16 cm",
    weightGrams: 210,
    featured: false,
    focusY: 58,
    variants: [{ name: "", price: 205_000, stock: 4 }],
  },
  {
    slug: "berry-stripe-backpack",
    name: "Ransel Garis Beri",
    category: "backpacks",
    description:
      "Ransel kecil bergaris warna beri. Penutupnya dikancingkan di atas bukaan serut.",
    material: COTTON,
    dimensions: "26 × 30 × 12 cm",
    weightGrams: 480,
    featured: true,
    focusY: 52,
    variants: [{ name: "", price: 365_000, stock: 3 }],
  },
]

export const demoPages = [
  {
    slug: "about",
    title: "Tentang kami",
    summary: "Apa saja bisa dirajut.",
    body: "Acung Rajut membuat barang rajutan tangan: tas, topi, dompet, gantungan kunci, dan apa pun yang bisa dibentuk dari benang.\n\nKami tidak memproduksi massal. Setiap barang dirajut satu per satu sesuai permintaan. Yang Anda lihat di toko ini adalah kumpulan karya yang pernah kami buat.\n\nSuka salah satunya? Pesan apa adanya, minta warna atau ukuran lain, atau ceritakan ide Anda sendiri lewat [Pesan Custom](/custom).\n\n*Ini teks contoh. Ganti dengan cerita Anda sendiri di menu Halaman pada panel admin.*",
  },
  {
    slug: "how-to-order",
    title: "Cara memesan",
    summary: "Pesan apa adanya, minta penyesuaian, atau buat dari nol.",
    body: "## Pesan apa adanya\n\n1. Masukkan barang ke keranjang lalu checkout. Anda tidak perlu punya akun.\n2. Transfer totalnya ke rekening yang tertera di halaman pesanan.\n3. Unggah foto atau tangkapan layar bukti transfer.\n4. Setelah pembayaran kami periksa, pesanan Anda kami siapkan. Barang yang belum tersedia kami rajut dulu untuk Anda.\n\n## Minta penyesuaian\n\nIngin warna, ukuran, atau detail yang berbeda? Pilih *Minta penyesuaian* di halaman barang dan jelaskan yang ingin diubah.\n\n## Pesan custom\n\n1. Ceritakan ide Anda di [Pesan Custom](/custom). Foto contoh sangat membantu.\n2. Kami mengirimkan penawaran harga lewat WhatsApp.\n3. Kalau cocok, setujui penawarannya lalu bayar seperti pesanan biasa.\n\nPesanan yang tidak dibayar sampai batas waktunya akan dibatalkan otomatis.",
  },
  {
    slug: "care",
    title: "Merawat rajutan",
    summary: "Supaya rajutan awet dan tidak melar.",
    body: "- Cuci dengan tangan memakai air dingin dan detergen lembut.\n- Tekan dengan handuk untuk mengeluarkan air. Jangan diperas.\n- Keringkan mendatar di tempat teduh.\n- Jangan menggantung barang yang berat terlalu lama, karena benangnya bisa melar.",
  },
]
