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

export const demoCategories = [
  {
    slug: "totes",
    name: "Totes",
    description:
      "Roomy shoulder bags for the market, the office and the beach.",
  },
  {
    slug: "slings",
    name: "Slings",
    description: "Cross-body bags that keep your hands free.",
  },
  {
    slug: "pouches",
    name: "Pouches & clutches",
    description: "Small bags for make-up, cables and evenings out.",
  },
  {
    slug: "backpacks",
    name: "Backpacks",
    description: "Light crocheted backpacks with drawstring closures.",
  },
]

const COTTON = "Cotton yarn, fabric lining"

export const demoProducts: DemoProduct[] = [
  {
    slug: "granny-square-tote",
    name: "Granny Square Tote",
    category: "totes",
    description:
      "Every square on this tote is crocheted on its own and joined by hand, so the colours fall differently on each bag.\n\n- Long shoulder handles\n- Open top\n- Colours vary slightly from the photo",
    material: COTTON,
    dimensions: "36 × 34 × 10 cm",
    weightGrams: 450,
    featured: true,
    focusY: 85,
    variants: [{ name: "", price: 385_000, stock: 4 }],
  },
  {
    slug: "maroon-stripe-tote",
    name: "Maroon Stripe Tote",
    category: "totes",
    description:
      "Mustard shell stitches run across a deep maroon base. The handles are worked in one piece with the body, so there is no seam to give way.",
    material: COTTON,
    dimensions: "38 × 30 × 10 cm",
    weightGrams: 400,
    featured: true,
    focusY: 52,
    variants: [
      { name: "Regular", price: 285_000, stock: 6 },
      { name: "Large", price: 335_000, stock: 3 },
    ],
  },
  {
    slug: "rainbow-stripe-tote",
    name: "Rainbow Stripe Tote",
    category: "totes",
    description:
      "Narrow stripes made with leftover yarn from other bags, finished with a row of yellow flowers down one side.",
    material: COTTON,
    dimensions: "40 × 28 × 12 cm",
    weightGrams: 420,
    featured: false,
    focusY: 50,
    variants: [{ name: "", price: 295_000, compareAtPrice: 340_000, stock: 2 }],
  },
  {
    slug: "espresso-drawstring",
    name: "Espresso Drawstring Bag",
    category: "totes",
    description:
      "A loose, slouchy knit in dark brown that closes with a braided drawstring. The slim handle sits comfortably on the shoulder.",
    material: "Polyester yarn, fabric lining",
    dimensions: "32 × 34 cm",
    weightGrams: 350,
    featured: true,
    focusY: 70,
    variants: [{ name: "", price: 245_000, stock: 5 }],
  },
  {
    slug: "ocean-ombre-sling",
    name: "Ocean Ombre Sling",
    category: "slings",
    description:
      "Fades from pale grey to deep navy, with three crocheted roses on the front. The strap is worked in matching stripes.",
    material: COTTON,
    dimensions: "28 × 18 × 6 cm",
    weightGrams: 280,
    featured: true,
    focusY: 50,
    variants: [{ name: "", price: 265_000, stock: 7 }],
  },
  {
    slug: "scarlet-scales-sling",
    name: "Scarlet Scales Sling",
    category: "slings",
    description:
      "Overlapping crocodile stitches give this red sling its scales. A row of pearl beads marks the edge.",
    material: "Cotton yarn, pearl beads, fabric lining",
    dimensions: "26 × 18 × 6 cm",
    weightGrams: 320,
    featured: true,
    focusY: 80,
    variants: [{ name: "", price: 315_000, stock: 3 }],
  },
  {
    slug: "mint-houndstooth-sling",
    name: "Mint Houndstooth Sling",
    category: "slings",
    description:
      "A small upright sling in a mint and grey houndstooth stitch. Just right for a phone, keys and a wallet.",
    material: COTTON,
    dimensions: "18 × 21 × 4 cm",
    weightGrams: 220,
    featured: true,
    focusY: 100,
    variants: [{ name: "", price: 215_000, stock: 8 }],
  },
  {
    slug: "dusty-rose-bucket",
    name: "Dusty Rose Shoulder Bag",
    category: "slings",
    description:
      "Ribbed stitches in a muted rose, hung from a slim handle with metal rings.",
    material: "Cotton yarn, synthetic leather handle",
    dimensions: "22 × 24 × 6 cm",
    weightGrams: 300,
    featured: true,
    focusY: 90,
    variants: [{ name: "", price: 255_000, stock: 5 }],
  },
  {
    slug: "ruby-lace-flap",
    name: "Ruby Lace Flap Bag",
    category: "slings",
    description:
      "A cream lace doily folds over a ruby body and fastens with a crocheted button.",
    material: COTTON,
    dimensions: "24 × 22 × 8 cm",
    weightGrams: 300,
    featured: true,
    focusY: 35,
    variants: [{ name: "", price: 275_000, stock: 0 }],
  },
  {
    slug: "blue-blossom-pouch",
    name: "Blue Blossom Pouch",
    category: "pouches",
    description:
      "Cream above, denim blue below, and three large crocheted flowers across the front. Closes with a zip.",
    material: COTTON,
    dimensions: "30 × 22 cm",
    weightGrams: 240,
    featured: true,
    focusY: 72,
    variants: [{ name: "", price: 195_000, stock: 9 }],
  },
  {
    slug: "lava-gray-clutch",
    name: "Lava Gray Clutch",
    category: "pouches",
    description:
      "A plain, tightly crocheted clutch in lava gray with a beaded tassel on the zip.",
    material: COTTON,
    dimensions: "28 × 16 cm",
    weightGrams: 200,
    featured: true,
    focusY: 50,
    variants: [{ name: "", price: 175_000, stock: 10 }],
  },
  {
    slug: "sage-two-tone-pouch",
    name: "Sage Two-Tone Pouch",
    category: "pouches",
    description:
      "A wide pouch in sage green with a contrasting taupe band. Stands upright on its flat base.",
    material: COTTON,
    dimensions: "26 × 17 × 8 cm",
    weightGrams: 220,
    featured: true,
    focusY: 48,
    variants: [{ name: "", price: 185_000, stock: 6 }],
  },
  {
    slug: "sunset-melange-purse",
    name: "Sunset Melange Purse",
    category: "pouches",
    description:
      "Variegated yarn in orange, cream and lilac makes a different pattern on every purse. Comes with a wrist loop.",
    material: COTTON,
    dimensions: "20 × 14 × 4 cm",
    weightGrams: 150,
    featured: true,
    focusY: 75,
    variants: [{ name: "", price: 135_000, stock: 12 }],
  },
  {
    slug: "flower-garden-pouch",
    name: "Flower Garden Pouch",
    category: "pouches",
    description:
      "Rows of small flowers in different colours on a dark red pouch with a zip.",
    material: COTTON,
    dimensions: "24 × 16 cm",
    weightGrams: 210,
    featured: false,
    focusY: 58,
    variants: [{ name: "", price: 205_000, stock: 4 }],
  },
  {
    slug: "berry-stripe-backpack",
    name: "Berry Stripe Backpack",
    category: "backpacks",
    description:
      "A small backpack in berry stripes. The flap buttons down over a drawstring opening.",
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
    title: "About us",
    summary: "How Acung Rajut bags are made.",
    body: "*Rajut* is Indonesian for knitting and crochet, and that is all we do.\n\nEvery bag is made by hand, from the first loop to the lining. That is why we make small batches, and why two bags of the same design are never exactly alike.\n\n*This is example text. Replace it with your own story under Pages in the admin panel.*",
  },
  {
    slug: "how-to-order",
    title: "How to order",
    summary: "Ordering, paying and tracking your parcel.",
    body: "1. Add a bag to your cart and check out. You don't need an account.\n2. Transfer the total to the bank account shown on your order page.\n3. Upload a photo or screenshot of your transfer.\n4. We check the payment and send you the tracking number by email.\n\nUnpaid orders are cancelled automatically, so that others can buy the bag.",
  },
  {
    slug: "care",
    title: "Caring for your bag",
    summary: "Keep a crocheted bag in shape.",
    body: "- Wash by hand in cold water with a mild detergent.\n- Press the water out in a towel. Don't wring it.\n- Dry flat in the shade.\n- Don't hang a heavy bag for a long time, since the yarn stretches.",
  },
]
