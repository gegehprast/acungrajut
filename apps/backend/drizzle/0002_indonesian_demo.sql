-- Translate the demo content to Indonesian. Only rows that still have the
-- original English text are changed, so nothing that was edited is lost.
UPDATE "products" SET "name" = 'Tote Granny Square' WHERE "name" = 'Granny Square Tote' AND "slug" = 'granny-square-tote';
--> statement-breakpoint
UPDATE "products" SET "description" = 'Setiap kotak dirajut satu per satu lalu disambung dengan tangan, jadi susunan warnanya selalu berbeda.

- Tali bahu panjang
- Bagian atas terbuka
- Warna bisa sedikit berbeda dari foto' WHERE "description" = 'Every square on this tote is crocheted on its own and joined by hand, so the colours fall differently on each bag.

- Long shoulder handles
- Open top
- Colours vary slightly from the photo' AND "slug" = 'granny-square-tote';
--> statement-breakpoint
UPDATE "products" SET "material" = 'Benang katun, lapisan kain' WHERE "material" = 'Cotton yarn, fabric lining' AND "slug" = 'granny-square-tote';
--> statement-breakpoint
UPDATE "media" SET "alt" = 'Tote Granny Square' WHERE "alt" = 'Granny Square Tote';
--> statement-breakpoint
UPDATE "gallery_items" SET "caption" = 'Tote Granny Square' WHERE "caption" = 'Granny Square Tote';
--> statement-breakpoint
UPDATE "products" SET "name" = 'Tote Garis Marun' WHERE "name" = 'Maroon Stripe Tote' AND "slug" = 'maroon-stripe-tote';
--> statement-breakpoint
UPDATE "products" SET "description" = 'Tusuk kerang warna mustard di atas dasar marun tua. Talinya dirajut menyatu dengan badan tas, jadi tidak ada sambungan yang bisa lepas.' WHERE "description" = 'Mustard shell stitches run across a deep maroon base. The handles are worked in one piece with the body, so there is no seam to give way.' AND "slug" = 'maroon-stripe-tote';
--> statement-breakpoint
UPDATE "products" SET "material" = 'Benang katun, lapisan kain' WHERE "material" = 'Cotton yarn, fabric lining' AND "slug" = 'maroon-stripe-tote';
--> statement-breakpoint
UPDATE "media" SET "alt" = 'Tote Garis Marun' WHERE "alt" = 'Maroon Stripe Tote';
--> statement-breakpoint
UPDATE "gallery_items" SET "caption" = 'Tote Garis Marun' WHERE "caption" = 'Maroon Stripe Tote';
--> statement-breakpoint
UPDATE "product_variants" SET "name" = 'Reguler' WHERE "name" = 'Regular' AND "sku" = 'AR-002-1';
--> statement-breakpoint
UPDATE "product_variants" SET "name" = 'Besar' WHERE "name" = 'Large' AND "sku" = 'AR-002-2';
--> statement-breakpoint
UPDATE "products" SET "name" = 'Tote Garis Pelangi' WHERE "name" = 'Rainbow Stripe Tote' AND "slug" = 'rainbow-stripe-tote';
--> statement-breakpoint
UPDATE "products" SET "description" = 'Garis-garis tipis dari sisa benang rajutan lain, dengan sederet bunga kuning di satu sisi.' WHERE "description" = 'Narrow stripes made with leftover yarn from other bags, finished with a row of yellow flowers down one side.' AND "slug" = 'rainbow-stripe-tote';
--> statement-breakpoint
UPDATE "products" SET "material" = 'Benang katun, lapisan kain' WHERE "material" = 'Cotton yarn, fabric lining' AND "slug" = 'rainbow-stripe-tote';
--> statement-breakpoint
UPDATE "media" SET "alt" = 'Tote Garis Pelangi' WHERE "alt" = 'Rainbow Stripe Tote';
--> statement-breakpoint
UPDATE "gallery_items" SET "caption" = 'Tote Garis Pelangi' WHERE "caption" = 'Rainbow Stripe Tote';
--> statement-breakpoint
UPDATE "products" SET "name" = 'Tas Serut Espresso' WHERE "name" = 'Espresso Drawstring Bag' AND "slug" = 'espresso-drawstring';
--> statement-breakpoint
UPDATE "products" SET "description" = 'Rajutan longgar warna cokelat tua yang ditutup dengan tali serut kepang. Talinya ramping dan nyaman di bahu.' WHERE "description" = 'A loose, slouchy knit in dark brown that closes with a braided drawstring. The slim handle sits comfortably on the shoulder.' AND "slug" = 'espresso-drawstring';
--> statement-breakpoint
UPDATE "products" SET "material" = 'Benang poliester, lapisan kain' WHERE "material" = 'Polyester yarn, fabric lining' AND "slug" = 'espresso-drawstring';
--> statement-breakpoint
UPDATE "media" SET "alt" = 'Tas Serut Espresso' WHERE "alt" = 'Espresso Drawstring Bag';
--> statement-breakpoint
UPDATE "gallery_items" SET "caption" = 'Tas Serut Espresso' WHERE "caption" = 'Espresso Drawstring Bag';
--> statement-breakpoint
UPDATE "products" SET "name" = 'Selempang Ombre Laut' WHERE "name" = 'Ocean Ombre Sling' AND "slug" = 'ocean-ombre-sling';
--> statement-breakpoint
UPDATE "products" SET "description" = 'Gradasi dari abu muda ke biru dongker, dengan tiga mawar rajut di bagian depan. Talinya bergaris senada.' WHERE "description" = 'Fades from pale grey to deep navy, with three crocheted roses on the front. The strap is worked in matching stripes.' AND "slug" = 'ocean-ombre-sling';
--> statement-breakpoint
UPDATE "products" SET "material" = 'Benang katun, lapisan kain' WHERE "material" = 'Cotton yarn, fabric lining' AND "slug" = 'ocean-ombre-sling';
--> statement-breakpoint
UPDATE "media" SET "alt" = 'Selempang Ombre Laut' WHERE "alt" = 'Ocean Ombre Sling';
--> statement-breakpoint
UPDATE "gallery_items" SET "caption" = 'Selempang Ombre Laut' WHERE "caption" = 'Ocean Ombre Sling';
--> statement-breakpoint
UPDATE "products" SET "name" = 'Selempang Sisik Merah' WHERE "name" = 'Scarlet Scales Sling' AND "slug" = 'scarlet-scales-sling';
--> statement-breakpoint
UPDATE "products" SET "description" = 'Tusuk buaya yang bertumpuk membentuk sisik pada tas selempang merah ini. Tepinya dihiasi sederet manik mutiara.' WHERE "description" = 'Overlapping crocodile stitches give this red sling its scales. A row of pearl beads marks the edge.' AND "slug" = 'scarlet-scales-sling';
--> statement-breakpoint
UPDATE "products" SET "material" = 'Benang katun, manik mutiara, lapisan kain' WHERE "material" = 'Cotton yarn, pearl beads, fabric lining' AND "slug" = 'scarlet-scales-sling';
--> statement-breakpoint
UPDATE "media" SET "alt" = 'Selempang Sisik Merah' WHERE "alt" = 'Scarlet Scales Sling';
--> statement-breakpoint
UPDATE "gallery_items" SET "caption" = 'Selempang Sisik Merah' WHERE "caption" = 'Scarlet Scales Sling';
--> statement-breakpoint
UPDATE "products" SET "name" = 'Selempang Houndstooth Mint' WHERE "name" = 'Mint Houndstooth Sling' AND "slug" = 'mint-houndstooth-sling';
--> statement-breakpoint
UPDATE "products" SET "description" = 'Tas selempang kecil bermotif houndstooth mint dan abu. Pas untuk ponsel, kunci, dan dompet.' WHERE "description" = 'A small upright sling in a mint and grey houndstooth stitch. Just right for a phone, keys and a wallet.' AND "slug" = 'mint-houndstooth-sling';
--> statement-breakpoint
UPDATE "products" SET "material" = 'Benang katun, lapisan kain' WHERE "material" = 'Cotton yarn, fabric lining' AND "slug" = 'mint-houndstooth-sling';
--> statement-breakpoint
UPDATE "media" SET "alt" = 'Selempang Houndstooth Mint' WHERE "alt" = 'Mint Houndstooth Sling';
--> statement-breakpoint
UPDATE "gallery_items" SET "caption" = 'Selempang Houndstooth Mint' WHERE "caption" = 'Mint Houndstooth Sling';
--> statement-breakpoint
UPDATE "products" SET "name" = 'Tas Bahu Dusty Rose' WHERE "name" = 'Dusty Rose Shoulder Bag' AND "slug" = 'dusty-rose-bucket';
--> statement-breakpoint
UPDATE "products" SET "description" = 'Rajutan bergaris timbul warna mawar lembut, dengan tali ramping dan ring logam.' WHERE "description" = 'Ribbed stitches in a muted rose, hung from a slim handle with metal rings.' AND "slug" = 'dusty-rose-bucket';
--> statement-breakpoint
UPDATE "products" SET "material" = 'Benang katun, tali kulit sintetis' WHERE "material" = 'Cotton yarn, synthetic leather handle' AND "slug" = 'dusty-rose-bucket';
--> statement-breakpoint
UPDATE "media" SET "alt" = 'Tas Bahu Dusty Rose' WHERE "alt" = 'Dusty Rose Shoulder Bag';
--> statement-breakpoint
UPDATE "gallery_items" SET "caption" = 'Tas Bahu Dusty Rose' WHERE "caption" = 'Dusty Rose Shoulder Bag';
--> statement-breakpoint
UPDATE "products" SET "name" = 'Tas Renda Rubi' WHERE "name" = 'Ruby Lace Flap Bag' AND "slug" = 'ruby-lace-flap';
--> statement-breakpoint
UPDATE "products" SET "description" = 'Renda warna krem menutup badan tas merah rubi, dikunci dengan kancing rajut.' WHERE "description" = 'A cream lace doily folds over a ruby body and fastens with a crocheted button.' AND "slug" = 'ruby-lace-flap';
--> statement-breakpoint
UPDATE "products" SET "material" = 'Benang katun, lapisan kain' WHERE "material" = 'Cotton yarn, fabric lining' AND "slug" = 'ruby-lace-flap';
--> statement-breakpoint
UPDATE "media" SET "alt" = 'Tas Renda Rubi' WHERE "alt" = 'Ruby Lace Flap Bag';
--> statement-breakpoint
UPDATE "gallery_items" SET "caption" = 'Tas Renda Rubi' WHERE "caption" = 'Ruby Lace Flap Bag';
--> statement-breakpoint
UPDATE "products" SET "name" = 'Pouch Bunga Biru' WHERE "name" = 'Blue Blossom Pouch' AND "slug" = 'blue-blossom-pouch';
--> statement-breakpoint
UPDATE "products" SET "description" = 'Krem di atas, biru denim di bawah, dengan tiga bunga rajut besar di bagian depan. Ditutup dengan ritsleting.' WHERE "description" = 'Cream above, denim blue below, and three large crocheted flowers across the front. Closes with a zip.' AND "slug" = 'blue-blossom-pouch';
--> statement-breakpoint
UPDATE "products" SET "material" = 'Benang katun, lapisan kain' WHERE "material" = 'Cotton yarn, fabric lining' AND "slug" = 'blue-blossom-pouch';
--> statement-breakpoint
UPDATE "media" SET "alt" = 'Pouch Bunga Biru' WHERE "alt" = 'Blue Blossom Pouch';
--> statement-breakpoint
UPDATE "gallery_items" SET "caption" = 'Pouch Bunga Biru' WHERE "caption" = 'Blue Blossom Pouch';
--> statement-breakpoint
UPDATE "products" SET "name" = 'Clutch Abu Lava' WHERE "name" = 'Lava Gray Clutch' AND "slug" = 'lava-gray-clutch';
--> statement-breakpoint
UPDATE "products" SET "description" = 'Clutch polos warna abu lava dengan rajutan rapat dan rumbai manik di ritsletingnya.' WHERE "description" = 'A plain, tightly crocheted clutch in lava gray with a beaded tassel on the zip.' AND "slug" = 'lava-gray-clutch';
--> statement-breakpoint
UPDATE "products" SET "material" = 'Benang katun, lapisan kain' WHERE "material" = 'Cotton yarn, fabric lining' AND "slug" = 'lava-gray-clutch';
--> statement-breakpoint
UPDATE "media" SET "alt" = 'Clutch Abu Lava' WHERE "alt" = 'Lava Gray Clutch';
--> statement-breakpoint
UPDATE "gallery_items" SET "caption" = 'Clutch Abu Lava' WHERE "caption" = 'Lava Gray Clutch';
--> statement-breakpoint
UPDATE "products" SET "name" = 'Pouch Sage Dua Warna' WHERE "name" = 'Sage Two-Tone Pouch' AND "slug" = 'sage-two-tone-pouch';
--> statement-breakpoint
UPDATE "products" SET "description" = 'Pouch lebar warna hijau sage dengan pita cokelat keabuan. Alasnya datar sehingga bisa berdiri tegak.' WHERE "description" = 'A wide pouch in sage green with a contrasting taupe band. Stands upright on its flat base.' AND "slug" = 'sage-two-tone-pouch';
--> statement-breakpoint
UPDATE "products" SET "material" = 'Benang katun, lapisan kain' WHERE "material" = 'Cotton yarn, fabric lining' AND "slug" = 'sage-two-tone-pouch';
--> statement-breakpoint
UPDATE "media" SET "alt" = 'Pouch Sage Dua Warna' WHERE "alt" = 'Sage Two-Tone Pouch';
--> statement-breakpoint
UPDATE "gallery_items" SET "caption" = 'Pouch Sage Dua Warna' WHERE "caption" = 'Sage Two-Tone Pouch';
--> statement-breakpoint
UPDATE "products" SET "name" = 'Dompet Melange Senja' WHERE "name" = 'Sunset Melange Purse' AND "slug" = 'sunset-melange-purse';
--> statement-breakpoint
UPDATE "products" SET "description" = 'Benang sembur oranye, krem, dan lila membuat pola yang berbeda di setiap dompet. Dilengkapi tali pergelangan.' WHERE "description" = 'Variegated yarn in orange, cream and lilac makes a different pattern on every purse. Comes with a wrist loop.' AND "slug" = 'sunset-melange-purse';
--> statement-breakpoint
UPDATE "products" SET "material" = 'Benang katun, lapisan kain' WHERE "material" = 'Cotton yarn, fabric lining' AND "slug" = 'sunset-melange-purse';
--> statement-breakpoint
UPDATE "media" SET "alt" = 'Dompet Melange Senja' WHERE "alt" = 'Sunset Melange Purse';
--> statement-breakpoint
UPDATE "gallery_items" SET "caption" = 'Dompet Melange Senja' WHERE "caption" = 'Sunset Melange Purse';
--> statement-breakpoint
UPDATE "products" SET "name" = 'Pouch Taman Bunga' WHERE "name" = 'Flower Garden Pouch' AND "slug" = 'flower-garden-pouch';
--> statement-breakpoint
UPDATE "products" SET "description" = 'Deretan bunga kecil warna-warni di atas pouch merah tua dengan ritsleting.' WHERE "description" = 'Rows of small flowers in different colours on a dark red pouch with a zip.' AND "slug" = 'flower-garden-pouch';
--> statement-breakpoint
UPDATE "products" SET "material" = 'Benang katun, lapisan kain' WHERE "material" = 'Cotton yarn, fabric lining' AND "slug" = 'flower-garden-pouch';
--> statement-breakpoint
UPDATE "media" SET "alt" = 'Pouch Taman Bunga' WHERE "alt" = 'Flower Garden Pouch';
--> statement-breakpoint
UPDATE "gallery_items" SET "caption" = 'Pouch Taman Bunga' WHERE "caption" = 'Flower Garden Pouch';
--> statement-breakpoint
UPDATE "products" SET "name" = 'Ransel Garis Beri' WHERE "name" = 'Berry Stripe Backpack' AND "slug" = 'berry-stripe-backpack';
--> statement-breakpoint
UPDATE "products" SET "description" = 'Ransel kecil bergaris warna beri. Penutupnya dikancingkan di atas bukaan serut.' WHERE "description" = 'A small backpack in berry stripes. The flap buttons down over a drawstring opening.' AND "slug" = 'berry-stripe-backpack';
--> statement-breakpoint
UPDATE "products" SET "material" = 'Benang katun, lapisan kain' WHERE "material" = 'Cotton yarn, fabric lining' AND "slug" = 'berry-stripe-backpack';
--> statement-breakpoint
UPDATE "media" SET "alt" = 'Ransel Garis Beri' WHERE "alt" = 'Berry Stripe Backpack';
--> statement-breakpoint
UPDATE "gallery_items" SET "caption" = 'Ransel Garis Beri' WHERE "caption" = 'Berry Stripe Backpack';
--> statement-breakpoint
UPDATE "categories" SET "name" = 'Tote' WHERE "name" = 'Totes' AND "slug" = 'totes';
--> statement-breakpoint
UPDATE "categories" SET "description" = 'Tas bahu yang lega untuk ke pasar, kantor, atau pantai.' WHERE "description" = 'Roomy shoulder bags for the market, the office and the beach.' AND "slug" = 'totes';
--> statement-breakpoint
UPDATE "categories" SET "name" = 'Tas Selempang' WHERE "name" = 'Slings' AND "slug" = 'slings';
--> statement-breakpoint
UPDATE "categories" SET "description" = 'Tas yang membuat kedua tangan tetap bebas.' WHERE "description" = 'Cross-body bags that keep your hands free.' AND "slug" = 'slings';
--> statement-breakpoint
UPDATE "categories" SET "name" = 'Pouch & Clutch' WHERE "name" = 'Pouches & clutches' AND "slug" = 'pouches';
--> statement-breakpoint
UPDATE "categories" SET "description" = 'Untuk alat rias, kabel, atau acara malam.' WHERE "description" = 'Small bags for make-up, cables and evenings out.' AND "slug" = 'pouches';
--> statement-breakpoint
UPDATE "categories" SET "name" = 'Ransel' WHERE "name" = 'Backpacks' AND "slug" = 'backpacks';
--> statement-breakpoint
UPDATE "categories" SET "description" = 'Ransel rajut yang ringan.' WHERE "description" = 'Light crocheted backpacks with drawstring closures.' AND "slug" = 'backpacks';
--> statement-breakpoint
UPDATE "pages" SET "title" = 'Tentang kami' WHERE "title" = 'About us' AND "slug" = 'about';
--> statement-breakpoint
UPDATE "pages" SET "summary" = 'Apa saja bisa dirajut.' WHERE "summary" = 'How Acung Rajut bags are made.' AND "slug" = 'about';
--> statement-breakpoint
UPDATE "pages" SET "body" = 'Acung Rajut membuat barang rajutan tangan: tas, topi, dompet, gantungan kunci, dan apa pun yang bisa dibentuk dari benang.

Kami tidak memproduksi massal. Setiap barang dirajut satu per satu sesuai permintaan. Yang Anda lihat di toko ini adalah kumpulan karya yang pernah kami buat.

Suka salah satunya? Pesan apa adanya, minta warna atau ukuran lain, atau ceritakan ide Anda sendiri lewat [Pesan Custom](/custom).

*Ini teks contoh. Ganti dengan cerita Anda sendiri di menu Halaman pada panel admin.*' WHERE "body" = '*Rajut* is Indonesian for knitting and crochet, and that is all we do.

Every bag is made by hand, from the first loop to the lining. That is why we make small batches, and why two bags of the same design are never exactly alike.

*This is example text. Replace it with your own story under Pages in the admin panel.*' AND "slug" = 'about';
--> statement-breakpoint
UPDATE "pages" SET "title" = 'Cara memesan' WHERE "title" = 'How to order' AND "slug" = 'how-to-order';
--> statement-breakpoint
UPDATE "pages" SET "summary" = 'Pesan apa adanya, minta penyesuaian, atau buat dari nol.' WHERE "summary" = 'Ordering, paying and tracking your parcel.' AND "slug" = 'how-to-order';
--> statement-breakpoint
UPDATE "pages" SET "body" = '## Pesan apa adanya

1. Masukkan barang ke keranjang lalu checkout. Anda tidak perlu punya akun.
2. Transfer totalnya ke rekening yang tertera di halaman pesanan.
3. Unggah foto atau tangkapan layar bukti transfer.
4. Setelah pembayaran kami periksa, pesanan Anda kami siapkan. Barang yang belum tersedia kami rajut dulu untuk Anda.

## Minta penyesuaian

Ingin warna, ukuran, atau detail yang berbeda? Pilih *Minta penyesuaian* di halaman barang dan jelaskan yang ingin diubah.

## Pesan custom

1. Ceritakan ide Anda di [Pesan Custom](/custom). Foto contoh sangat membantu.
2. Kami mengirimkan penawaran harga lewat email.
3. Kalau cocok, setujui penawarannya lalu bayar seperti pesanan biasa.

Pesanan yang tidak dibayar sampai batas waktunya akan dibatalkan otomatis.' WHERE "body" = '1. Add a bag to your cart and check out. You don''t need an account.
2. Transfer the total to the bank account shown on your order page.
3. Upload a photo or screenshot of your transfer.
4. We check the payment and send you the tracking number by email.

Unpaid orders are cancelled automatically, so that others can buy the bag.' AND "slug" = 'how-to-order';
--> statement-breakpoint
UPDATE "pages" SET "title" = 'Merawat rajutan' WHERE "title" = 'Caring for your bag' AND "slug" = 'care';
--> statement-breakpoint
UPDATE "pages" SET "summary" = 'Supaya rajutan awet dan tidak melar.' WHERE "summary" = 'Keep a crocheted bag in shape.' AND "slug" = 'care';
--> statement-breakpoint
UPDATE "pages" SET "body" = '- Cuci dengan tangan memakai air dingin dan detergen lembut.
- Tekan dengan handuk untuk mengeluarkan air. Jangan diperas.
- Keringkan mendatar di tempat teduh.
- Jangan menggantung barang yang berat terlalu lama, karena benangnya bisa melar.' WHERE "body" = '- Wash by hand in cold water with a mild detergent.
- Press the water out in a towel. Don''t wring it.
- Dry flat in the shade.
- Don''t hang a heavy bag for a long time, since the yarn stretches.' AND "slug" = 'care';
--> statement-breakpoint
UPDATE "shipping_methods" SET "name" = 'Reguler' WHERE "name" = 'Regular';
--> statement-breakpoint
UPDATE "shipping_methods" SET "name" = 'Ekspres' WHERE "name" = 'Express';
--> statement-breakpoint
UPDATE "shipping_methods" SET "description" = '2 sampai 4 hari kerja' WHERE "description" = '2 to 4 working days';
--> statement-breakpoint
UPDATE "shipping_methods" SET "description" = 'Hari kerja berikutnya di sebagian besar kota' WHERE "description" = 'Next working day in most cities';
--> statement-breakpoint
UPDATE "bank_accounts" SET "bank" = 'Bank Contoh' WHERE "bank" = 'Example Bank';
--> statement-breakpoint
UPDATE "bank_accounts" SET "holder" = 'GANTI DI PENGATURAN' WHERE "holder" = 'CHANGE ME IN SETTINGS';
--> statement-breakpoint
UPDATE "store_settings" SET "hero_title" = 'Apa pun yang Anda mau, kami rajut dengan tangan' WHERE "hero_title" = 'Bags made by hand, one stitch at a time';
--> statement-breakpoint
UPDATE "store_settings" SET "hero_text" = 'Tas, topi, dompet, gantungan kunci, atau ide Anda sendiri. Setiap barang dibuat satu per satu sesuai permintaan.' WHERE "hero_text" = 'Totes, slings and pouches crocheted in small batches. No two are quite the same.';
--> statement-breakpoint
UPDATE "store_settings" SET "meta_description" = 'Rajutan tangan sesuai permintaan: tas, topi, dompet, gantungan kunci, dan ide Anda sendiri.' WHERE "meta_description" = 'Acung Rajut makes crocheted bags by hand: totes, slings and pouches in small batches.';
--> statement-breakpoint
INSERT INTO "categories" ("slug", "name", "description", "position") SELECT 'purses', 'Dompet', 'Dompet rajut untuk uang, kartu, dan barang kecil.', 4 FROM "store_settings" WHERE "demo_seeded_at" IS NOT NULL ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "categories" ("slug", "name", "description", "position") SELECT 'hats', 'Topi', 'Topi rajut untuk anak dan dewasa.', 5 FROM "store_settings" WHERE "demo_seeded_at" IS NOT NULL ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "categories" ("slug", "name", "description", "position") SELECT 'keychains', 'Gantungan Kunci', 'Hiasan kecil untuk kunci dan tas.', 6 FROM "store_settings" WHERE "demo_seeded_at" IS NOT NULL ON CONFLICT DO NOTHING;
--> statement-breakpoint
UPDATE "products" SET "category_id" = (SELECT "id" FROM "categories" WHERE "slug" = 'purses') WHERE "slug" = 'sunset-melange-purse' AND "category_id" = (SELECT "id" FROM "categories" WHERE "slug" = 'pouches') AND EXISTS (SELECT 1 FROM "categories" WHERE "slug" = 'purses');
