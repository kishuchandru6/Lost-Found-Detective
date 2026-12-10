import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/lib/auth';
import { computeDeterministicMatch } from '../src/lib/matching';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Lost & Found Detective database...');

  // 1. Seed demo users (local development only)
  const alice = await prisma.user.upsert({
    where: { email: 'alice@demo.local' },
    update: {},
    create: {
      email: 'alice@demo.local',
      name: 'Alice Rivera',
      passwordHash: hashPassword('DemoPass123!'),
      role: 'USER',
      contactPreference: 'OPT_IN_AFTER_APPROVAL',
    },
  });

  const bob = await prisma.user.upsert({
    where: { email: 'bob@demo.local' },
    update: {},
    create: {
      email: 'bob@demo.local',
      name: 'Bob Chen',
      passwordHash: hashPassword('DemoPass123!'),
      role: 'USER',
      contactPreference: 'IN_APP_ONLY',
    },
  });

  const reviewer = await prisma.user.upsert({
    where: { email: 'reviewer@demo.local' },
    update: {},
    create: {
      email: 'reviewer@demo.local',
      name: 'Morgan Hayes (Reviewer)',
      passwordHash: hashPassword('ReviewerPass123!'),
      role: 'REVIEWER',
      contactPreference: 'IN_APP_ONLY',
    },
  });

  // 2. Seed safe public handover location presets
  const presets = [
    {
      name: 'Campus Security Desk',
      address: '100 University Plaza, Main Lobby',
      hours: 'Open 24/7',
      notes: 'Staffed security counter with CCTV and sign-in log.',
    },
    {
      name: 'Main Library Front Desk',
      address: '240 Scholar Way, Ground Floor',
      hours: 'Mon–Sun 8:00 AM – 10:00 PM',
      notes: 'Ask for the Lost & Found verification binder at circulation.',
    },
    {
      name: 'Central Transit Info Booth',
      address: '55 Metro Station Concourse B',
      hours: 'Daily 6:00 AM – 11:00 PM',
      notes: 'Well-lit concourse next to customer service officers.',
    },
    {
      name: 'Municipal Police Lobby',
      address: '410 Civic Center Blvd, Safe Exchange Zone',
      hours: 'Open 24/7',
      notes: 'Designated community safe-exchange lobby.',
    },
  ];

  for (const preset of presets) {
    await prisma.handoverLocationPreset.upsert({
      where: { name: preset.name },
      update: {},
      create: preset,
    });
  }

  // Skip re-seeding reports if demo reports already exist
  const existingDemoCount = await prisma.report.count({ where: { isDemo: true } });
  if (existingDemoCount > 0) {
    console.log(`Found ${existingDemoCount} existing demo reports. Skipping duplicate seed.`);
    return;
  }

  const now = new Date();
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 60 * 60 * 1000);

  // 3. Seed realistic demo reports
  const lostHeadphones = await prisma.report.create({
    data: {
      type: 'LOST',
      title: 'Sony WH-1000XM5 Wireless Headphones',
      category: 'Electronics',
      description:
        'Midnight navy over-ear noise cancelling headphones left in a soft fabric carrying case after studying near the quiet reading tables.',
      color: 'Midnight Navy',
      brand: 'Sony',
      distinguishingMarks: 'Small scuff mark on the outer left earcup hinge.',
      eventDate: hoursAgo(26),
      locationText: 'Central Library, 2nd Floor Quiet Study Wing',
      landmark: 'Near the north window carrels',
      latitude: 37.7793,
      longitude: -122.4192,
      privateVerificationDetails:
        'Inside the zipper pouch of the case is a bright orange braided USB-C cable and a handwritten sticky note with initials A.R. Last 4 digits of serial: 4821.',
      contactPreference: 'OPT_IN_AFTER_APPROVAL',
      status: 'MATCHED',
      isDemo: true,
      userId: alice.id,
    },
  });

  const foundHeadphones = await prisma.report.create({
    data: {
      type: 'FOUND',
      title: 'Dark Blue Sony Over-Ear Headphones in Case',
      category: 'Electronics',
      description:
        'Found a dark blue/navy pair of Sony wireless headphones tucked beside a power strip at the Central Library 2nd floor study tables.',
      color: 'Navy Blue',
      brand: 'Sony',
      distinguishingMarks: 'Light scratch near the left hinge; fabric travel case included.',
      eventDate: hoursAgo(20),
      locationText: 'Central Library 2nd Floor Study Commons',
      landmark: 'North window desks',
      latitude: 37.7795,
      longitude: -122.419,
      privateVerificationDetails:
        'Case pouch holds a bright orange braided USB-C cable and a small yellow sticky note with initials A.R. Serial ends in 4821.',
      contactPreference: 'IN_APP_ONLY',
      status: 'MATCHED',
      isDemo: true,
      userId: bob.id,
    },
  });

  const foundKeys = await prisma.report.create({
    data: {
      type: 'FOUND',
      title: 'Set of Apartment Keys with Brass Compass Charm',
      category: 'Keys',
      description:
        'Found a silver keyring on a bench outside the transit plaza. Has multiple house keys and a small vintage-style brass charm.',
      color: 'Silver & Brass',
      brand: null,
      distinguishingMarks: 'Small brass compass charm attached to split ring.',
      eventDate: hoursAgo(48),
      locationText: 'Central Transit Plaza East Bench',
      landmark: 'Across from Coffee Kiosk',
      latitude: 37.7765,
      longitude: -122.417,
      privateVerificationDetails:
        'There are 3 metal keys (one painted teal at the top) plus a black RFID building fob numbered 904 and a tiny brass compass engraved with N/S/E/W.',
      contactPreference: 'IN_APP_ONLY',
      status: 'CLAIMED',
      isDemo: true,
      userId: bob.id,
    },
  });

  const lostKeys = await prisma.report.create({
    data: {
      type: 'LOST',
      title: 'House Keys on Ring with Compass Keychain',
      category: 'Keys',
      description:
        'Dropped my keyring while rushing for the evening bus near Central Transit Plaza.',
      color: 'Silver',
      brand: null,
      distinguishingMarks: 'Brass compass keychain.',
      eventDate: hoursAgo(50),
      locationText: 'Central Transit Plaza',
      landmark: 'East bus stop benches',
      latitude: 37.7766,
      longitude: -122.4172,
      privateVerificationDetails:
        '3 keys including a teal-painted apartment key, black RFID fob 904, and brass compass.',
      contactPreference: 'OPT_IN_AFTER_APPROVAL',
      status: 'CLAIMED',
      isDemo: true,
      userId: alice.id,
    },
  });

  const lostBackpack = await prisma.report.create({
    data: {
      type: 'LOST',
      title: 'Olive Green Canvas Commuter Backpack',
      category: 'Bags & Luggage',
      description:
        'Medium-sized olive green weatherproof canvas backpack with leather buckle straps. Left on a café chair during lunch.',
      color: 'Olive Green',
      brand: 'Herschel',
      distinguishingMarks: 'Enamel pine tree pin on the front pocket flap.',
      eventDate: hoursAgo(72),
      locationText: 'Market Street Roasters Café',
      landmark: 'Patio seating near oak tree',
      latitude: 37.7812,
      longitude: -122.4115,
      privateVerificationDetails:
        'Contains a dotted Moleskine notebook with architectural sketches and a stainless steel insulated bottle with a National Park sticker.',
      contactPreference: 'IN_APP_ONLY',
      status: 'OPEN',
      isDemo: true,
      userId: alice.id,
    },
  });

  const foundWallet = await prisma.report.create({
    data: {
      type: 'FOUND',
      title: 'Tan Leather Bifold Wallet',
      category: 'Wallet & ID',
      description:
        'Found a slim tan leather bifold wallet near the Civic Park fountain benches. Turned in safely and logged for owner verification.',
      color: 'Tan',
      brand: 'Bellroy',
      distinguishingMarks: 'Subtle embossed owl logo on the lower right corner.',
      eventDate: hoursAgo(14),
      locationText: 'Civic Park South Fountain',
      landmark: 'Wooden bench facing the amphitheater',
      latitude: 37.7749,
      longitude: -122.4194,
      privateVerificationDetails:
        'Contains a transit smartcard with a blue whale sticker on the back, two library cards, and a folded coffee punch card with 6 stamps.',
      contactPreference: 'IN_APP_ONLY',
      status: 'OPEN',
      isDemo: true,
      userId: bob.id,
    },
  });

  // 4. Compute & persist strong plausible matches
  const headphoneMatchResult = computeDeterministicMatch(
    lostHeadphones,
    foundHeadphones
  );
  const headphoneMatch = await prisma.match.create({
    data: {
      lostReportId: lostHeadphones.id,
      foundReportId: foundHeadphones.id,
      score: headphoneMatchResult.score,
      explanationJson: JSON.stringify(headphoneMatchResult.explanation),
      analysisMode: headphoneMatchResult.analysisMode,
      status: 'POTENTIAL',
    },
  });

  const keysMatchResult = computeDeterministicMatch(lostKeys, foundKeys);
  const keysMatch = await prisma.match.create({
    data: {
      lostReportId: lostKeys.id,
      foundReportId: foundKeys.id,
      score: keysMatchResult.score,
      explanationJson: JSON.stringify(keysMatchResult.explanation),
      analysisMode: keysMatchResult.analysisMode,
      status: 'CLAIMED',
    },
  });

  // 5. Seed Workflow Events for observability
  const workflowSeedData = [
    {
      reportId: lostHeadphones.id,
      step: 'REPORT_DETECTED',
      status: 'COMPLETED',
      mode: 'SYSTEM',
      details: 'LOST report registered for automated detective matching.',
    },
    {
      reportId: lostHeadphones.id,
      step: 'CONTENT_ANALYZED',
      status: 'COMPLETED',
      mode: 'FALLBACK',
      details:
        'Extracted structured text, brand, color, date, and location cues in Deterministic Fallback Mode.',
    },
    {
      reportId: lostHeadphones.id,
      step: 'MATCHES_RANKED',
      status: 'COMPLETED',
      mode: 'FALLBACK',
      details: `Ranked opposite-type reports and persisted 1 strong match (${headphoneMatch.score}/100).`,
    },
    {
      reportId: lostHeadphones.id,
      step: 'NOTIFICATIONS_DISPATCHED',
      status: 'COMPLETED',
      mode: 'SYSTEM',
      details: 'Dispatched deduplicated in-app alerts to both participants.',
    },
    {
      reportId: foundKeys.id,
      step: 'REPORT_DETECTED',
      status: 'COMPLETED',
      mode: 'SYSTEM',
      details: 'FOUND report registered for automated detective matching.',
    },
    {
      reportId: foundKeys.id,
      step: 'CONTENT_ANALYZED',
      status: 'COMPLETED',
      mode: 'FALLBACK',
      details: 'Extracted key attributes and location cues.',
    },
    {
      reportId: foundKeys.id,
      step: 'MATCHES_RANKED',
      status: 'COMPLETED',
      mode: 'FALLBACK',
      details: `Matched with lost key report (${keysMatch.score}/100).`,
    },
    {
      reportId: foundKeys.id,
      step: 'VERIFICATION_PREPARED',
      status: 'COMPLETED',
      mode: 'FALLBACK',
      details: 'Generated 2 non-leaking ownership verification questions.',
    },
    {
      reportId: foundKeys.id,
      step: 'AWAITING_HUMAN_REVIEW',
      status: 'PENDING',
      mode: 'SYSTEM',
      details: 'Claimant submitted answers; awaiting authorized reviewer decision.',
    },
    {
      reportId: lostBackpack.id,
      step: 'REPORT_DETECTED',
      status: 'COMPLETED',
      mode: 'SYSTEM',
      details: 'LOST report registered and monitored for incoming matches.',
    },
    {
      reportId: foundWallet.id,
      step: 'REPORT_DETECTED',
      status: 'COMPLETED',
      mode: 'SYSTEM',
      details: 'FOUND report registered and monitored for incoming matches.',
    },
  ];

  for (const ev of workflowSeedData) {
    await prisma.workflowEvent.create({ data: ev });
  }

  // 6. Seed a pending claim-review scenario for the Reviewer Queue
  const pendingClaim = await prisma.claim.create({
    data: {
      matchId: keysMatch.id,
      reportId: foundKeys.id,
      claimantId: alice.id,
      status: 'PENDING',
      verificationQAs: {
        create: [
          {
            question:
              'How many keys are on the ring, and are there any distinctive colors or markings on them?',
            expectedHintRef:
              '3 metal keys, one painted teal at the top, plus black RFID fob #904.',
            claimantAnswer:
              'There are 3 metal keys — my apartment key is painted teal at the top — plus a black RFID building fob numbered 904.',
          },
          {
            question:
              'What specific charm or accessory is attached, and where did you last have the keys?',
            expectedHintRef:
              'Small vintage brass compass engraved N/S/E/W; lost near Central Transit Plaza east bench.',
            claimantAnswer:
              'A small vintage brass compass charm with N/S/E/W markings. I dropped them near the east bus benches at Central Transit Plaza.',
          },
        ],
      },
    },
  });

  // 7. Seed initial deduplicated notifications
  await prisma.notification.createMany({
    data: [
      {
        userId: alice.id,
        type: 'MATCH_FOUND',
        title: `Potential match found (${headphoneMatch.score}% similarity)`,
        message:
          'Your lost report "Sony WH-1000XM5 Wireless Headphones" matched a found item ("Dark Blue Sony Over-Ear Headphones in Case"). Review the factor breakdown to submit a claim.',
        linkUrl: `/dashboard#match-${headphoneMatch.id}`,
        dedupeKey: `match:${headphoneMatch.id}:user:${alice.id}`,
      },
      {
        userId: bob.id,
        type: 'MATCH_FOUND',
        title: `Potential owner match (${headphoneMatch.score}% similarity)`,
        message:
          'The found item "Dark Blue Sony Over-Ear Headphones in Case" matched a lost report ("Sony WH-1000XM5 Wireless Headphones").',
        linkUrl: `/dashboard#match-${headphoneMatch.id}`,
        dedupeKey: `match:${headphoneMatch.id}:user:${bob.id}`,
      },
      {
        userId: bob.id,
        type: 'CLAIM_SUBMITTED',
        title: 'Ownership claim submitted for your found item',
        message:
          'A community member submitted a verification claim for "Set of Apartment Keys with Brass Compass Charm". A reviewer will verify ownership privately.',
        linkUrl: `/dashboard`,
        dedupeKey: `claim:${pendingClaim.id}:owner:${bob.id}:submitted`,
      },
      {
        userId: reviewer.id,
        type: 'CLAIM_SUBMITTED',
        title: 'New ownership claim awaiting review',
        message:
          'A verification claim for "Set of Apartment Keys with Brass Compass Charm" is ready in the Reviewer Queue.',
        linkUrl: `/review`,
        dedupeKey: `claim:${pendingClaim.id}:reviewer:${reviewer.id}:submitted`,
      },
    ],
  });

  console.log('Seed complete! Demo accounts: alice@demo.local, bob@demo.local, reviewer@demo.local');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
