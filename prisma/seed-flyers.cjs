// Seed the PDF flyer template registry.
// Idempotent: upserts on variantKey.
// Run: node prisma/seed-flyers.cjs
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const TEMPLATES = [
  {
    variantKey: 'f1',
    name: 'Flyer V1 - Classic',
    description:
      'Letter-size classic flyer with a large hero photo, property facts, agent card, and QR code linking to Property V1.',
    pageWidth: 1275,
    pageHeight: 1650,
    status: 'active',
  },
  {
    variantKey: 'f2',
    name: 'Flyer V2 - Feature Grid',
    description:
      'Letter-size flyer with a feature-focused photo grid, bold headline, property facts, and QR code linking to Property V2.',
    pageWidth: 1275,
    pageHeight: 1650,
    status: 'active',
  },
  {
    variantKey: 'f3',
    name: 'Flyer V3 - Editorial',
    description:
      'Letter-size editorial flyer with a framed hero image, refined typography, agent branding, and QR code linking to Property V3.',
    pageWidth: 1275,
    pageHeight: 1650,
    status: 'active',
  },
];

async function main() {
  let created = 0;
  let updated = 0;
  for (let i = 0; i < TEMPLATES.length; i++) {
    const t = TEMPLATES[i];
    const { variantKey, ...data } = t;
    const existing = await prisma.flyerTemplate.findUnique({ where: { variantKey } });
    await prisma.flyerTemplate.upsert({
      where: { variantKey },
      update: { ...data, sortOrder: i },
      create: { variantKey, ...data, sortOrder: i },
    });
    if (existing) updated += 1;
    else created += 1;
  }
  console.log(`FlyerTemplate: ${created} created, ${updated} updated, ${TEMPLATES.length} total.`);

  const active = await prisma.flyerTemplate.count({ where: { status: 'active' } });
  console.log(`Active flyer templates: ${active}.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
