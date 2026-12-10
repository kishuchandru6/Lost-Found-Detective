import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireReviewer } from '@/lib/auth';
import { handleApiError, jsonError } from '@/lib/http';
import { handoverPresetSchema } from '@/lib/validation';

export async function GET() {
  try {
    const presets = await prisma.handoverLocationPreset.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });
    return NextResponse.json({ presets });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    await requireReviewer();
    const body = await request.json();
    const parsed = handoverPresetSchema.parse(body);

    const existing = await prisma.handoverLocationPreset.findUnique({
      where: { name: parsed.name },
    });
    if (existing) {
      return jsonError('A handover location with this name already exists.', 409);
    }

    const preset = await prisma.handoverLocationPreset.create({
      data: {
        name: parsed.name,
        address: parsed.address,
        hours: parsed.hours,
        notes: parsed.notes,
        isActive: true,
      },
    });
    return NextResponse.json({ preset }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(request: Request) {
  try {
    await requireReviewer();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return jsonError('Preset id is required.', 400);
    }
    await prisma.handoverLocationPreset.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
