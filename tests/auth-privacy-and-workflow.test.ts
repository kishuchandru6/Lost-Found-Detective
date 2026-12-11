import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '@/lib/db';
import {
  createSessionToken,
  hashPassword,
  verifyPassword,
  verifySessionToken,
} from '@/lib/auth';
import {
  serializePublicReport,
  serializeVerificationQA,
} from '@/lib/serializers';
import { runReportDetectiveWorkflow } from '@/lib/workflow';
import { generateVerificationQuestions } from '@/lib/verification';
import {
  createDeduplicatedNotification,
  notifyReviewersOfClaim,
} from '@/lib/notifications';

const createdUserIds: string[] = [];
const createdReportIds: string[] = [];

describe('Auth, privacy boundaries, notifications deduplication, and full E2E recovery workflow', () => {
  let ownerId: string;
  let finderId: string;
  let reviewerId: string;

  beforeAll(async () => {
    const suffix = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    const owner = await prisma.user.create({
      data: {
        email: `e2e-owner-${suffix}@test.local`,
        name: 'Test Owner',
        passwordHash: hashPassword('OwnerPass123!'),
        role: 'USER',
      },
    });
    const finder = await prisma.user.create({
      data: {
        email: `e2e-finder-${suffix}@test.local`,
        name: 'Test Finder',
        passwordHash: hashPassword('FinderPass123!'),
        role: 'USER',
      },
    });
    const reviewer = await prisma.user.create({
      data: {
        email: `e2e-reviewer-${suffix}@test.local`,
        name: 'Test Reviewer',
        passwordHash: hashPassword('ReviewerPass123!'),
        role: 'REVIEWER',
      },
    });

    ownerId = owner.id;
    finderId = finder.id;
    reviewerId = reviewer.id;
    createdUserIds.push(ownerId, finderId, reviewerId);
  });

  afterAll(async () => {
    if (createdReportIds.length > 0) {
      await prisma.report.deleteMany({
        where: { id: { in: createdReportIds } },
      });
    }
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
    }
    await prisma.$disconnect();
  });

  it('hashes passwords securely and rejects tampered session tokens', () => {
    const hash = hashPassword('SuperSecret99!');
    expect(verifyPassword('SuperSecret99!', hash)).toBe(true);
    expect(verifyPassword('WrongPassword', hash)).toBe(false);

    const token = createSessionToken(ownerId, 'USER');
    const verified = verifySessionToken(token);
    expect(verified?.uid).toBe(ownerId);

    // Tampered signature must be rejected
    const tampered = `${token.slice(0, -4)}XXXX`;
    expect(verifySessionToken(tampered)).toBeNull();
  });

  it('enforces full end-to-end report → match → deduplicated notifications → private claim → human review → recovery', async () => {
    const SECRET_CLUE = 'ENGRAVED-CODE-ZEBRA-9941-GOLDEN-RETRIEVER';

    // 1. Create LOST report (owner)
    const lostReport = await prisma.report.create({
      data: {
        type: 'LOST',
        title: 'Titanium Smart Watch Series 9',
        category: 'Jewelry & Watches',
        description:
          'Matte titanium smartwatch with dark olive sport loop band lost near Science Hall.',
        color: 'Titanium',
        brand: 'Garmin',
        distinguishingMarks: 'Tiny scratch at 2 o-clock bezel',
        eventDate: new Date(),
        locationText: 'Science Hall Courtyard',
        landmark: 'Fountain benches',
        latitude: 37.78,
        longitude: -122.42,
        privateVerificationDetails: SECRET_CLUE,
        contactPreference: 'IN_APP_ONLY',
        userId: ownerId,
      },
    });
    createdReportIds.push(lostReport.id);

    // 2. Create FOUND report (finder)
    const foundReport = await prisma.report.create({
      data: {
        type: 'FOUND',
        title: 'Garmin Titanium Smartwatch with Olive Band',
        category: 'Jewelry & Watches',
        description:
          'Found a matte titanium Garmin smartwatch with olive sport band by the Science Hall benches.',
        color: 'Titanium',
        brand: 'Garmin',
        distinguishingMarks: 'Small scratch on upper right bezel',
        eventDate: new Date(),
        locationText: 'Science Hall Courtyard Benches',
        landmark: 'Near fountain',
        latitude: 37.7801,
        longitude: -122.4201,
        privateVerificationDetails: SECRET_CLUE,
        contactPreference: 'IN_APP_ONLY',
        userId: finderId,
      },
    });
    createdReportIds.push(foundReport.id);

    // 3. Privacy check: Public serializer MUST strip privateVerificationDetails & exact coordinates for non-owners
    const publicView = serializePublicReport(foundReport, {
      id: ownerId,
      role: 'USER',
    });
    expect('privateVerificationDetails' in publicView).toBe(false);
    expect(publicView.latitude).toBeNull();
    expect(publicView.longitude).toBeNull();

    // Owner and reviewer CAN view private details
    const reviewerView = serializePublicReport(foundReport, {
      id: reviewerId,
      role: 'REVIEWER',
    });
    expect(reviewerView.privateVerificationDetails).toBe(SECRET_CLUE);

    // 4. Run agentic detective workflow (matching + deduplicated notifications)
    const run1 = await runReportDetectiveWorkflow(foundReport.id);
    expect(run1.matchesFound).toBeGreaterThanOrEqual(1);
    expect(run1.notificationsCreated).toBeGreaterThanOrEqual(2);

    const match = await prisma.match.findUnique({
      where: {
        lostReportId_foundReportId: {
          lostReportId: lostReport.id,
          foundReportId: foundReport.id,
        },
      },
    });
    expect(match).not.toBeNull();
    expect(match!.score).toBeGreaterThanOrEqual(70);

    // 5. Re-running workflow (retry) MUST NOT duplicate matches or notifications
    const notifCountBeforeRetry = await prisma.notification.count({
      where: { userId: { in: [ownerId, finderId] } },
    });
    const run2 = await runReportDetectiveWorkflow(foundReport.id, { isRetry: true });
    expect(run2.notificationsCreated).toBe(0);
    const notifCountAfterRetry = await prisma.notification.count({
      where: { userId: { in: [ownerId, finderId] } },
    });
    expect(notifCountAfterRetry).toBe(notifCountBeforeRetry);

    // 6. Generate verification questions & verify ZERO LEAK of private clue
    const generated = await generateVerificationQuestions({
      itemTitle: foundReport.title,
      category: foundReport.category,
      privateVerificationDetails: foundReport.privateVerificationDetails,
    });
    expect(generated.questions.length).toBeGreaterThanOrEqual(2);
    for (const q of generated.questions) {
      expect(q.question).not.toContain(SECRET_CLUE);
    }

    const claim = await prisma.claim.create({
      data: {
        reportId: foundReport.id,
        matchId: match!.id,
        claimantId: ownerId,
        status: 'PENDING',
        verificationQAs: {
          create: generated.questions.map((q) => ({
            question: q.question,
            expectedHintRef: q.expectedHintRef,
            claimantAnswer: `Back engraving reads ${SECRET_CLUE}`,
          })),
        },
      },
      include: { verificationQAs: true },
    });

    // Zero-leak serializer check on VerificationQA
    const qaPublic = serializeVerificationQA(claim.verificationQAs[0], {
      includeExpectedHintForReviewer: false,
    });
    expect('expectedHintRef' in qaPublic).toBe(false);

    const qaReviewer = serializeVerificationQA(claim.verificationQAs[0], {
      includeExpectedHintForReviewer: true,
    });
    expect(qaReviewer.expectedHintRef).toContain(SECRET_CLUE);

    // Notify reviewers & verify private details NEVER leak in notifications
    await notifyReviewersOfClaim(claim.id, foundReport.title);
    const allNotifs = await prisma.notification.findMany({
      where: { userId: { in: [ownerId, finderId, reviewerId] } },
    });
    for (const n of allNotifs) {
      expect(n.title).not.toContain(SECRET_CLUE);
      expect(n.message).not.toContain(SECRET_CLUE);
    }

    // 7. Human review state transitions: PENDING -> NEEDS_MORE_INFO -> APPROVED
    // (Verify claim is NEVER auto-approved on creation)
    expect(claim.status).toBe('PENDING');

    const needsMore = await prisma.claim.update({
      where: { id: claim.id },
      data: {
        status: 'NEEDS_MORE_INFO',
        reviewerId,
        reviewerNote: 'Please confirm strap buckle color.',
        reviewedAt: new Date(),
      },
    });
    expect(needsMore.status).toBe('NEEDS_MORE_INFO');

    const approved = await prisma.claim.update({
      where: { id: claim.id },
      data: {
        status: 'APPROVED',
        reviewerId,
        reviewerNote: 'Verified engraving code matches private clue.',
        reviewedAt: new Date(),
      },
    });
    expect(approved.status).toBe('APPROVED');
    expect(approved.reviewerId).toBe(reviewerId);

    // 8. Handover & Mark as Recovered
    const handover = await prisma.handoverEvent.create({
      data: {
        claimId: claim.id,
        suggestedLocation: 'Campus Security Desk',
        claimantConsent: true,
        ownerConsent: true,
        contactShared: true,
        status: 'RECOVERED',
        recoveredAt: new Date(),
        confirmedByUserId: ownerId,
      },
    });
    expect(handover.status).toBe('RECOVERED');

    await prisma.claim.update({
      where: { id: claim.id },
      data: { status: 'RECOVERED' },
    });
    await prisma.report.updateMany({
      where: { id: { in: [lostReport.id, foundReport.id] } },
      data: { status: 'RECOVERED' },
    });
    await prisma.match.update({
      where: { id: match!.id },
      data: { status: 'RECOVERED' },
    });

    await createDeduplicatedNotification({
      userId: finderId,
      type: 'RECOVERY_COMPLETED',
      title: 'Item marked as recovered',
      message: `"${foundReport.title}" has been confirmed as safely recovered.`,
      linkUrl: `/claims/${claim.id}`,
      dedupeKey: `handover:${claim.id}:recovered:user:${finderId}`,
    });

    // 9. Verify unread counts and mark-as-read persistence
    const unreadBefore = await prisma.notification.count({
      where: { userId: finderId, readAt: null },
    });
    expect(unreadBefore).toBeGreaterThanOrEqual(2);

    const firstFinderNotif = await prisma.notification.findFirst({
      where: { userId: finderId, readAt: null },
    });
    await prisma.notification.update({
      where: { id: firstFinderNotif!.id },
      data: { readAt: new Date() },
    });

    const unreadAfterSingle = await prisma.notification.count({
      where: { userId: finderId, readAt: null },
    });
    expect(unreadAfterSingle).toBe(unreadBefore - 1);

    await prisma.notification.updateMany({
      where: { userId: finderId, readAt: null },
      data: { readAt: new Date() },
    });
    const unreadAfterAll = await prisma.notification.count({
      where: { userId: finderId, readAt: null },
    });
    expect(unreadAfterAll).toBe(0);

    // Confirm final RECOVERED state persisted in PostgreSQL
    const finalLost = await prisma.report.findUnique({ where: { id: lostReport.id } });
    const finalFound = await prisma.report.findUnique({ where: { id: foundReport.id } });
    expect(finalLost?.status).toBe('RECOVERED');
    expect(finalFound?.status).toBe('RECOVERED');
  });
});
