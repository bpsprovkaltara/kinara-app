import { NextRequest, NextResponse } from 'next/server';
import { resolveOpenCyclesForActiveTimsUseCase } from '@/application/composition/siklus-penugasan';

export async function POST(request: NextRequest) {
  try {
    const secret = request.headers.get('x-cron-secret');
    if (!process.env.CRON_SECRET || secret !== process.env.CRON_SECRET) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const sp = request.nextUrl.searchParams;
    const jenis = (sp.get('jenis') === 'BULANAN' ? 'BULANAN' : 'MINGGUAN') as 'MINGGUAN' | 'BULANAN';

    const useCase = resolveOpenCyclesForActiveTimsUseCase();
    const result = await useCase.execute(jenis);
    return NextResponse.json(result);
  } catch (error) {
    console.error('Open cycles cron error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
