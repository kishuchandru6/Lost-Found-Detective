import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionUser, requireAuth } from '@/lib/auth';
import { MAX_IMAGES_PER_REPORT } from '@/lib/constants';
import { handleApiError, jsonError } from '@/lib/http';
import { serializePublicReport } from '@/lib/serializers';
import { storageProvider } from '@/lib/storage';
import { reportCreateSchema } from '@/lib/validation';
import { runReportDetectiveWorkflow } from '@/lib/workflow';

export async function GET(request: Request) {
  try {
    const viewer = await getSessionUser();
    const { searchParams } = new URL(request.url);
    const q = searchParams.get('q')?.trim();
    const type = searchParams.get('type')?.trim();
    const category = searchParams.get('category')?.trim();
    const status = searchParams.get('status')?.trim();
    const location = searchParams.get('location')?.trim();
    const dateFrom = searchParams.get('dateFrom')?.trim();
    const dateTo = searchParams.get('dateTo')?.trim();
    const mine = searchParams.get('mine') === 'true';

    const where: Record<string, unknown> = {};

    if (mine && viewer) {
      where.userId = viewer.id;
    }
    if (type === 'LOST' || type === 'FOUND') {
      where.type = type;
    }
    if (category && category !== 'ALL') {
      where.category = category;
    }
    if (status && status !== 'ALL') {
      where.status = status;
    }
    if (location) {
      where.OR = [
        { locationText: { contains: location, mode: 'insensitive' } },
        { landmark: { contains: location, mode: 'insensitive' } },
      ];
    }
    if (q) {
      const qFilter = [
        { title: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
        { brand: { contains: q, mode: 'insensitive' } },
        { color: { contains: q, mode: 'insensitive' } },
        { locationText: { contains: q, mode: 'insensitive' } },
        { distinguishingMarks: { contains: q, mode: 'insensitive' } },
      ];
      if (where.OR) {
        where.AND = [{ OR: where.OR }, { OR: qFilter }];
        delete where.OR;
      } else {
        where.OR = qFilter;
      }
    }

    if (dateFrom || dateTo) {
      const eventDateFilter: Record<string, Date> = {};
      if (dateFrom && !Number.isNaN(Date.parse(dateFrom))) {
        eventDateFilter.gte = new Date(dateFrom);
      }
      if (dateTo && !Number.isNaN(Date.parse(dateTo))) {
        const end = new Date(dateTo);
        end.setHours(23, 59, 59, 999);
        eventDateFilter.lte = end;
      }
      if (Object.keys(eventDateFilter).length > 0) {
        where.eventDate = eventDateFilter;
      }
    }

    const reports = await prisma.report.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        images: true,
        user: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json({
      reports: reports.map((r) => serializePublicReport(r, viewer)),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireAuth();
    const contentType = request.headers.get('content-type') || '';

    let rawPayload: Record<string, unknown> = {};
    const uploadedFiles: { buffer: Buffer; mimeType: string }[] = [];

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const fields = [
        'type',
        'title',
        'category',
        'description',
        'color',
        'brand',
        'distinguishingMarks',
        'eventDate',
        'locationText',
        'landmark',
        'latitude',
        'longitude',
        'privateVerificationDetails',
        'contactPreference',
      ];
      for (const field of fields) {
        const val = formData.get(field);
        if (typeof val === 'string') {
          rawPayload[field] = val;
        }
      }

      const files = formData.getAll('images');
      if (files.length > MAX_IMAGES_PER_REPORT) {
        return jsonError(
          `You can upload at most ${MAX_IMAGES_PER_REPORT} images per report.`,
          400
        );
      }

      for (const item of files) {
        if (item instanceof File && item.size > 0) {
          const arrayBuffer = await item.arrayBuffer();
          uploadedFiles.push({
            buffer: Buffer.from(arrayBuffer),
            mimeType: item.type,
          });
        }
      }
    } else {
      rawPayload = await request.json();
    }

    const parsed = reportCreateSchema.parse(rawPayload);

    // Validate and store all images BEFORE creating the report record
    const storedImages: {
      storageKey: string;
      mimeType: string;
      sizeBytes: number;
    }[] = [];

    try {
      for (const file of uploadedFiles) {
        const saved = await storageProvider.saveImage(file.buffer, file.mimeType);
        storedImages.push(saved);
      }
    } catch (uploadErr) {
      // Clean up any files already saved before failing
      for (const img of storedImages) {
        await storageProvider.deleteImage(img.storageKey);
      }
      return jsonError(
        uploadErr instanceof Error ? uploadErr.message : 'Invalid image upload.',
        400
      );
    }

    const report = await prisma.report.create({
      data: {
        type: parsed.type,
        title: parsed.title,
        category: parsed.category,
        description: parsed.description,
        color: parsed.color,
        brand: parsed.brand,
        distinguishingMarks: parsed.distinguishingMarks,
        eventDate: new Date(parsed.eventDate),
        locationText: parsed.locationText,
        landmark: parsed.landmark,
        latitude: parsed.latitude,
        longitude: parsed.longitude,
        privateVerificationDetails: parsed.privateVerificationDetails,
        contactPreference: parsed.contactPreference,
        status: 'OPEN',
        isDemo: false,
        userId: user.id,
        images: {
          create: storedImages.map((img) => ({
            storageKey: img.storageKey,
            mimeType: img.mimeType,
            sizeBytes: img.sizeBytes,
          })),
        },
      },
      include: {
        images: true,
        user: { select: { id: true, name: true } },
      },
    });

    // Run observable agentic matching & notification workflow
    const workflow = await runReportDetectiveWorkflow(report.id);

    const updatedReport = await prisma.report.findUnique({
      where: { id: report.id },
      include: {
        images: true,
        user: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json(
      {
        report: serializePublicReport(updatedReport ?? report, user),
        workflow,
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
