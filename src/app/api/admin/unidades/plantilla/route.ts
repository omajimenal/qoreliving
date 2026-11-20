import { NextResponse } from 'next/server';
import * as XLSX from 'xlsx';
import { getApiSessionContext } from '@/server/services/session.service';

export const dynamic = 'force-dynamic';

const ADMIN_ROLES = new Set(['SUPERUSER', 'TENANT_ADMIN', 'LOCAL_ADMIN']);

export async function GET(req: Request) {
  try {
    const session = await getApiSessionContext('protected');
    if (!session) {
      return NextResponse.json(
        { error: 'No autorizado. Se requiere sesión activa.' },
        { status: 401 }
      );
    }
    if (!ADMIN_ROLES.has(session.role)) {
      return NextResponse.json(
        { error: 'Permisos insuficientes. Se requiere rol administrativo.' },
        { status: 403 }
      );
    }

    const url = new URL(req.url);
    const format = url.searchParams.get('format')?.toLowerCase();

    const sampleData = [
      {
        Manzana: 'Mz 18',
        Lote: 'Lt 01',
        Casa_Unidad: 'Casa 01',
        Nombre_Titular: 'Alejandro Morales Silva',
        Email: 'alejandro.morales@ejemplo.com',
        Telefono: '5512345678',
        Saldo_Inicial: 0,
        Cuota_Mantenimiento: 850,
      },
      {
        Manzana: 'Mz 18',
        Lote: 'Lt 01',
        Casa_Unidad: 'Casa 02',
        Nombre_Titular: 'Mariana Ríos Castillo',
        Email: 'mariana.rios@ejemplo.com',
        Telefono: '5598765432',
        Saldo_Inicial: 0,
        Cuota_Mantenimiento: 850,
      },
    ];

    // Si se solicita explícitamente en formato Excel (.xlsx)
    if (format === 'xlsx') {
      const workbook = XLSX.utils.book_new();
      const worksheet = XLSX.utils.json_to_sheet(sampleData, {
        header: [
          'Manzana',
          'Lote',
          'Casa_Unidad',
          'Nombre_Titular',
          'Email',
          'Telefono',
          'Saldo_Inicial',
          'Cuota_Mantenimiento',
        ],
      });

      worksheet['!cols'] = [
        { wch: 12 }, // Manzana
        { wch: 12 }, // Lote
        { wch: 16 }, // Casa_Unidad
        { wch: 28 }, // Nombre_Titular
        { wch: 32 }, // Email
        { wch: 18 }, // Telefono
        { wch: 16 }, // Saldo_Inicial
        { wch: 22 }, // Cuota_Mantenimiento
      ];

      XLSX.utils.book_append_sheet(workbook, worksheet, 'Padrón Residencial');

      const buffer = XLSX.write(workbook, {
        type: 'buffer',
        bookType: 'xlsx',
      });

      return new NextResponse(buffer, {
        status: 200,
        headers: {
          'Content-Type':
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'Content-Disposition':
            'attachment; filename="plantilla_padron_qoreliving.xlsx"',
          'Cache-Control': 'no-store, max-age=0',
        },
      });
    }

    // Por defecto: CSV descargable con UTF-8 BOM (\uFEFF) para visualización inmediata en Excel
    const csvContent =
      '\uFEFFManzana,Lote,Casa_Unidad,Nombre_Titular,Email,Telefono,Saldo_Inicial,Cuota_Mantenimiento\r\n' +
      'Mz 18,Lt 01,Casa 01,Alejandro Morales Silva,alejandro.morales@ejemplo.com,5512345678,0,850\r\n' +
      'Mz 18,Lt 01,Casa 02,Mariana Ríos Castillo,mariana.rios@ejemplo.com,5598765432,0,850\r\n';

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition':
          'attachment; filename="plantilla_padron_qoreliving.csv"',
        'Cache-Control': 'no-store, max-age=0',
      },
    });
  } catch (error) {
    console.error('Error generando plantilla descargable:', error);
    return NextResponse.json(
      { error: 'No se pudo generar la plantilla del padrón' },
      { status: 500 }
    );
  }
}
