import { NextResponse } from 'next/server';
import * as XLSX from 'xlsx';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const data = [
      {
        Numero_Casa: 'Mz 18 Lt 05',
        Nombre_Titular: 'Alejandro Morales Silva',
        Email: 'alejandro.morales@ejemplo.com',
        Telefono: '55 1234 5678',
        Saldo_Inicial: 0,
        Cuota_Mantenimiento: 850,
      },
      {
        Numero_Casa: 'Mz 18 Lt 06',
        Nombre_Titular: 'Mariana Ríos Castillo',
        Email: 'mariana.rios@ejemplo.com',
        Telefono: '55 9876 5432',
        Saldo_Inicial: 1700,
        Cuota_Mantenimiento: 850,
      },
    ];

    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.json_to_sheet(data, {
      header: [
        'Numero_Casa',
        'Nombre_Titular',
        'Email',
        'Telefono',
        'Saldo_Inicial',
        'Cuota_Mantenimiento',
      ],
    });

    // Ancho sugerido de columnas para mejor visualización
    worksheet['!cols'] = [
      { wch: 18 }, // Numero_Casa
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
  } catch (error) {
    console.error('Error generando plantilla Excel:', error);
    return NextResponse.json(
      { error: 'No se pudo generar la plantilla Excel' },
      { status: 500 }
    );
  }
}
