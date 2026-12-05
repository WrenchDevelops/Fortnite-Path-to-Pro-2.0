import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function POST(request: Request) {
  void request;
  return NextResponse.json({ message: 'Billing is managed directly in Path to Pro now.' }, { status: 410, headers: { 'Cache-Control': 'no-store' } });
}
