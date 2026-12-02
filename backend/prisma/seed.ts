import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
const db = new PrismaClient();
const photo = (id: string, _width = 1200) => `/images/${id}.jpg`;
const images = {
  necklace: photo("photo-1599643477877-530eb83abc8e"),
  earrings: photo("photo-1535632066927-ab7c9ab60908"),
  ring: photo("photo-1605100804763-247f67b3557e"),
  bracelet: photo("photo-1611591437281-460bfbe1220a"),
  pearl: photo("photo-1617038220319-276d3cfab638"),
  gold: photo("photo-1611652022419-a9419f74343d"),
  model: photo("photo-1617038260897-41a1f14a8ca0", 2200),
  jewel: photo("photo-1549465220-1a8b9238cd48"),
};
const categories: Record<string, string[]> = {
  Earrings: [
    "Stud earrings",
    "Hoop earrings",
    "Drop earrings",
    "Dangle earrings",
    "Jhumkas",
    "Chandbali earrings",
    "Ear cuffs",
    "Statement earrings",
  ],
  Necklaces: [
    "Pendant necklaces",
    "Chokers",
    "Layered necklaces",
    "Chain necklaces",
    "Pearl necklaces",
    "Statement necklaces",
    "Traditional necklaces",
    "Minimal necklaces",
  ],
  Rings: [
    "Solitaire rings",
    "Stackable rings",
    "Statement rings",
    "Adjustable rings",
    "Band rings",
    "Cocktail rings",
    "Couple rings",
  ],
  Bracelets: [
    "Chain bracelets",
    "Cuff bracelets",
    "Charm bracelets",
    "Tennis bracelets",
    "Beaded bracelets",
    "Minimal bracelets",
  ],
  Bangles: [
    "Traditional bangles",
    "Contemporary bangles",
    "Stackable bangles",
    "Stone-studded bangles",
  ],
  Anklets: [
    "Minimal anklets",
    "Chain anklets",
    "Charm anklets",
    "Traditional anklets",
  ],
  "Jewellery Sets": [
    "Bridal sets",
    "Necklace and earring sets",
    "Festive sets",
    "Everyday jewellery sets",
    "Luxury gift sets",
  ],
  Accessories: [
    "Brooches",
    "Hair accessories",
    "Jewellery organizers",
    "Bag charms",
    "Cufflinks",
    "Jewellery travel cases",
  ],
  "Men’s Collection": ["Rings", "Bracelets", "Chains", "Pendants", "Cufflinks"],
};
const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
async function main() {
  const actions = [
    "products",
    "inventory",
    "orders",
    "customers",
    "content",
    "analytics",
    "promotions",
    "reviews",
    "staff",
    "settings",
    "audit",
  ];
  for (const action of actions)
    await db.permission.upsert({
      where: { action },
      create: { action },
      update: {},
    });
  const roles: Record<string, string[]> = {
    SUPER_ADMIN: actions,
    ADMIN: actions.filter((a) => !["staff", "settings"].includes(a)),
    INVENTORY_MANAGER: ["inventory"],
    ORDER_MANAGER: ["orders"],
    CUSTOMER: [],
  };
  for (const [name, permissions] of Object.entries(roles))
    await db.role.upsert({
      where: { name },
      create: {
        name,
        permissions: { connect: permissions.map((action) => ({ action })) },
      },
      update: {
        permissions: { set: permissions.map((action) => ({ action })) },
      },
    });
  if (!process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.length < 12)
    throw new Error(
      "Set a unique ADMIN_PASSWORD of at least 12 characters before seeding.",
    );
  const adminRole = await db.role.findUniqueOrThrow({
    where: { name: "SUPER_ADMIN" },
  });
  await db.user.upsert({
    where: { email: process.env.ADMIN_EMAIL || "admin@saphire.local" },
    create: {
      name: "Saphire Administrator",
      email: process.env.ADMIN_EMAIL || "admin@saphire.local",
      passwordHash: await bcrypt.hash(process.env.ADMIN_PASSWORD, 12),
      verified: true,
      roles: { create: { roleId: adminRole.id } },
    },
    update: {},
  });
  let position = 0;
  for (const [name, subs] of Object.entries(categories)) {
    const image =
      name === "Earrings"
        ? images.earrings
        : name === "Rings"
          ? images.ring
          : name === "Bracelets" || name === "Bangles"
            ? images.bracelet
            : images.necklace;
    const category = await db.category.upsert({
      where: { slug: slug(name) },
      create: { name, slug: slug(name), image, position: position++ },
      update: {},
    });
    for (const sub of subs)
      await db.subcategory.upsert({
        where: { slug: `${category.slug}-${slug(sub)}` },
        create: {
          name: sub,
          slug: `${category.slug}-${slug(sub)}`,
          categoryId: category.id,
        },
        update: {},
      });
  }
  for (const name of [
    "Sterling silver",
    "Gold-plated jewellery",
    "Rose gold-plated jewellery",
    "Stainless steel",
    "Pearls",
    "Cubic zirconia",
    "Gemstones",
    "Artificial jewellery",
  ])
    await db.material.upsert({ where: { name }, create: { name }, update: {} });
  for (const name of [
    "Cubic zirconia",
    "Freshwater pearl",
    "Synthetic emerald",
    "Glass crystal",
  ])
    await db.gemstone.upsert({ where: { name }, create: { name }, update: {} });
  const collections = [
    "The Emerald Edit",
    "The Pearl Collection",
    "The Golden Hour",
    "The Royal Heritage",
    "The Ivory Collection",
    "The Signature Collection",
    "The Bridal Edit",
    "The Everyday Luxe",
  ];
  for (const name of collections)
    await db.collection.upsert({
      where: { slug: slug(name) },
      create: {
        name,
        slug: slug(name),
        description:
          "Considered details. Effortless elegance. A collection to make your own.",
        image: name.includes("Pearl")
          ? images.pearl
          : name.includes("Emerald")
            ? images.ring
            : images.gold,
        featured: true,
      },
      update: {},
    });
  const products = [
    [
      "The Aurelia Hoops",
      "Earrings",
      349000,
      images.earrings,
      "Gold-plated jewellery",
      "The Golden Hour",
      "Everyday essentials",
    ],
    [
      "Éclat Solitaire Ring",
      "Rings",
      429000,
      images.ring,
      "Sterling silver",
      "The Signature Collection",
      "Anniversary gifts",
    ],
    [
      "The Serene Pendant",
      "Necklaces",
      299000,
      images.necklace,
      "Gold-plated jewellery",
      "The Everyday Luxe",
      "Office wear",
    ],
    [
      "The Celeste Bracelet",
      "Bracelets",
      389000,
      images.bracelet,
      "Sterling silver",
      "The Signature Collection",
      "Everyday essentials",
    ],
    [
      "Pearl of the Moment",
      "Earrings",
      279000,
      images.pearl,
      "Pearls",
      "The Pearl Collection",
      "Wedding collection",
    ],
    [
      "The Golden Muse",
      "Necklaces",
      549000,
      images.gold,
      "Gold-plated jewellery",
      "The Golden Hour",
      "Party wear",
    ],
    [
      "Emerald Reverie Ring",
      "Rings",
      459000,
      images.ring,
      "Sterling silver",
      "The Emerald Edit",
      "Festive collection",
    ],
    [
      "The Amara Cuff",
      "Bangles",
      329000,
      images.bracelet,
      "Gold-plated jewellery",
      "The Royal Heritage",
      "Festive collection",
    ],
    [
      "Lumière Pearl Necklace",
      "Necklaces",
      649000,
      images.necklace,
      "Pearls",
      "The Pearl Collection",
      "Wedding collection",
    ],
    [
      "The Everyday Chain",
      "Anklets",
      189000,
      images.bracelet,
      "Stainless steel",
      "The Everyday Luxe",
      "Everyday essentials",
    ],
    [
      "The Heirloom Edit Set",
      "Jewellery Sets",
      899000,
      images.gold,
      "Gold-plated jewellery",
      "The Bridal Edit",
      "Wedding collection",
    ],
    [
      "The Signature Travel Case",
      "Accessories",
      249000,
      images.jewel,
      "Artificial jewellery",
      "The Ivory Collection",
      "Birthday gifts",
    ],
    [
      "The Atlas Chain",
      "Men’s Collection",
      399000,
      images.necklace,
      "Stainless steel",
      "The Signature Collection",
      "Office wear",
    ],
    [
      "Rosé Petal Studs",
      "Earrings",
      229000,
      images.earrings,
      "Rose gold-plated jewellery",
      "The Ivory Collection",
      "Birthday gifts",
    ],
    [
      "The Infinite Band",
      "Rings",
      249000,
      images.ring,
      "Sterling silver",
      "The Everyday Luxe",
      "Anniversary gifts",
    ],
    [
      "The Sienna Drops",
      "Earrings",
      379000,
      images.pearl,
      "Gold-plated jewellery",
      "The Royal Heritage",
      "Party wear",
    ],
  ] as const;
  for (let i = 0; i < products.length; i++) {
    const [
      name,
      categoryName,
      price,
      image,
      materialName,
      collectionName,
      occasion,
    ] = products[i];
    const category = await db.category.findUniqueOrThrow({
      where: { slug: slug(categoryName) },
      include: { subcategories: true },
    });
    const material = await db.material.findUniqueOrThrow({
      where: { name: materialName },
    });
    const sizes =
      categoryName === "Rings" ? ["US 6", "US 7", "US 8"] : ["One size"];
    const sku = `SAP-${String(i + 1).padStart(4, "0")}`;
    const description = `${name} brings a quietly distinctive finish to your everyday. Thoughtfully designed in ${materialName.toLowerCase()}, with a considered balance of form and movement. ${materialName.includes("plated") ? "This is plated jewellery, not solid gold. " : ""}${categoryName === "Rings" ? "Set with cubic zirconia or synthetic stones; no natural diamonds. " : ""}Presented in our signature Saphire packaging.`;
    const gem =
      categoryName === "Rings"
        ? await db.gemstone.findUnique({
            where: {
              name: name.includes("Emerald")
                ? "Synthetic emerald"
                : "Cubic zirconia",
            },
          })
        : null;
    await db.product.upsert({
      where: { slug: slug(name) },
      update: {},
      create: {
        name,
        slug: slug(name),
        sku,
        description,
        price,
        compareAtPrice: i % 3 === 0 ? price + 100000 : null,
        categoryId: category.id,
        subcategoryId: category.subcategories[0]?.id,
        materialId: material.id,
        gemstoneId: gem?.id,
        featured: i < 4,
        color: name.includes("Rosé")
          ? "Rose gold"
          : categoryName === "Rings"
            ? "Silver"
            : "Gold",
        plating:
          materialName === "Sterling silver"
            ? "Rhodium plated"
            : materialName.includes("Rose")
              ? "Rose gold plated"
              : materialName.includes("Gold")
                ? "18k gold plated"
                : "Unplated",
        occasion,
        dimensions:
          categoryName === "Earrings"
            ? "Length 2.5 cm · Width 1.5 cm"
            : categoryName === "Necklaces"
              ? "Chain length 45 cm + 5 cm extension"
              : "See size guide",
        weight: `${3 + (i % 7)} g`,
        collections: { connect: [{ slug: slug(collectionName) }] },
        images: {
          create: [
            { url: image, alt: name, position: 0 },
            {
              url: image,
              alt: `${name} detail`,
              position: 1,
            },
          ],
        },
        variants: {
          create: sizes.map((size, j) => ({
            sku: `${sku}-${j + 1}`,
            size,
            color: categoryName === "Rings" ? "Silver" : "Gold",
            inventory: {
              create: {
                quantity: 12 + (i % 9),
                movements: {
                  create: {
                    delta: 12 + (i % 9),
                    reason: "Development seed opening inventory",
                  },
                },
              },
            },
          })),
        },
      },
    });
  }
  const settings: Record<string, unknown> = {
    announcement:
      "A little luxury, on us. Complimentary shipping on orders above ₹2,999.",
    hero: {
      eyebrow: "THE ART OF EVERYDAY LUXURY",
      title: "Some things\nare simply timeless.",
      description:
        "Thoughtfully crafted jewellery. Quietly extraordinary.\nDiscover pieces that feel like you.",
      image: images.model,
      link: "/shop",
      button: "EXPLORE THE COLLECTION",
    },
    shipping: {
      freeAbove: 299900,
      standard: 9900,
      giftPackaging: 19900,
      blockedPins: [],
      codEnabled: true,
    },
    occasions: [
      "Everyday essentials",
      "Office wear",
      "Wedding collection",
      "Party wear",
      "Festive collection",
      "Anniversary gifts",
      "Birthday gifts",
      "Minimal luxury",
    ],
    about:
      "We believe the most beautiful things are the ones that feel like you. Saphire brings a considered collection of contemporary jewellery and timeless accessories to the everyday. Each piece is selected for its balance, detail, and effortless wearability.",
    faq: "Our materials are described on every product page. Plated pieces are not solid gold. Standard delivery takes an estimated 5–7 business days after dispatch. Contact us through our support form for order enquiries.",
    "shipping-policy":
      "Standard delivery is estimated at 5–7 business days. Shipping is complimentary above ₹2,999. A ₹99 shipping fee applies below that amount. Delivery availability is checked at checkout.",
    "return-policy":
      "Request a return from your account within 7 days of delivery. Items must be unworn with original packaging. For hygiene reasons, opened earrings may not be eligible. Requests are reviewed before approval.",
    "privacy-policy":
      "We use account and order information to fulfil orders and provide support. Promotional emails require your opt-in consent. Request account deletion from your account settings. This development store must receive a legal policy review before accepting live orders.",
    "terms-and-conditions":
      "Prices are in Indian rupees and include applicable taxes. Product materials are disclosed on each product page. Development payments are simulations and do not transfer money. This development store must receive a legal policy review before accepting live orders.",
  };
  for (const [key, value] of Object.entries(settings))
    await db.siteSettings.upsert({
      where: { key },
      update: {},
      create: { key, value: value as any },
    });
  await db.coupon.upsert({
    where: { code: "WELCOME10" },
    update: {},
    create: {
      code: "WELCOME10",
      type: "PERCENT",
      value: 10,
      maxDiscount: 100000,
      minOrder: 200000,
      usageLimit: 1000,
      firstOrderOnly: true,
      expiresAt: new Date("2028-12-31"),
    },
  });
  console.log(
    `Seeded ${products.length} products. No orders, sales, customers or reviews were fabricated.`,
  );
}
main().finally(() => db.$disconnect());
