import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const publicKey =
    process.env.VAPID_PUBLIC_KEY?.trim() ||
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() ||
    '';

  return NextResponse.json(
    { publicKey },
    {
      headers: {
        'Cache-Control': 'no-store, max-age=0',
      },
    }
  );
}
