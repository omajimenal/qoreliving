import { NextResponse } from 'next/server';

export function GET() { return NextResponse.json({ service: 'qoreliving', status: 'ok', timestamp: new Date().toISOString() }); }
