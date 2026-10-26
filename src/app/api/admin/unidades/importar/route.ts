import { NextRequest, NextResponse } from 'next/server';
import { and, eq, inArray } from 'drizzle-orm';
import * as XLSX from 'xlsx';
import bcrypt from 'bcryptjs';
import { revalidatePath } from 'next/cache';
import { db } from '@/shared/db/client';
import {
  clusters,
  maintenanceInvoices,
  units,
  userAssignments,
  users,
} from '@/shared/db/schema';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { syncResidentInMemory } from '@/modules/residents/actions';
import { sendWelcomeCredentialsEmail } from '@/modules/email';

export const dynamic = 'force-dynamic';

function getVal(row: Record<string, any>, ...aliases: string[]): string {
  for (const key of Object.keys(row)) {
    const normalizedKey = key.toLowerCase().replace(/[^a-z0-9]/g, '');
    for (const alias of aliases) {
      if (normalizedKey === alias.toLowerCase().replace(/[^a-z0-9]/g, '')) {
        const val = row[key];
        return val !== undefined && val !== null ? String(val).trim() : '';
      }
    }
  }
  return '';
}

export async function POST(req: NextRequest) {
  try {
    // 1. Validar que la sesión pertenezca a Admin o Superadmin con cluster_id activo
    let context;
    try {
      context = await getCurrentClusterContext('admin');
    } catch {
      return NextResponse.json(
        { error: 'No autorizado. Se requiere sesión de administrador.' },
        { status: 401 }
      );
    }

    const allowedRoles = ['SUPERUSER', 'TENANT_ADMIN', 'LOCAL_ADMIN'];
    if (!allowedRoles.includes(context.role)) {
      return NextResponse.json(
        { error: 'Permisos insuficientes. Se requiere rol de Administrador.' },
        { status: 403 }
      );
    }

    const clusterId = context.clusterId;
    const tenantId = context.tenantId;

    if (!clusterId) {
      return NextResponse.json(
        { error: 'No se detectó un clúster activo para esta sesión.' },
        { status: 400 }
      );
    }

    // 2. Extraer archivo de FormData
    const formData = await req.formData();
    const file = formData.get('file');

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: 'No se adjuntó ningún archivo válido (.xlsx o .csv).' },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // 3. Parsear hoja con XLSX
    let workbook: XLSX.WorkBook;
    try {
      workbook = XLSX.read(buffer, { type: 'buffer' });
    } catch (parseErr) {
      return NextResponse.json(
        { error: 'No se pudo leer el archivo. Asegúrate de que sea un Excel (.xlsx) o CSV válido.' },
        { status: 400 }
      );
    }

    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      return NextResponse.json(
        { error: 'El archivo Excel no contiene hojas de cálculo.' },
        { status: 400 }
      );
    }

    const sheet = workbook.Sheets[firstSheetName];
    const rows = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, { defval: '' });

    if (rows.length === 0) {
      return NextResponse.json(
        { error: 'La hoja de cálculo está vacía o no tiene filas de datos.' },
        { status: 400 }
      );
    }

    let totalProcesados = 0;
    let creados = 0;
    let actualizados = 0;
    const errores: string[] = [];
    const newResidentsToNotify: Array<{
      to: string;
      name: string;
      unitAddress: string;
      tempPassword: string;
    }> = [];

    // Pre-hashear contraseña estándar 'QoreLiving2026!' una sola vez para rendimiento óptimo
    const defaultPassword = 'QoreLiving2026!';
    const defaultPasswordHash = await bcrypt.hash(defaultPassword, 10);
    const todayStr = new Date().toISOString().split('T')[0];

    // 4. Ejecución atómica en transacción PostgreSQL
    await db.transaction(async (tx) => {
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const rowNum = i + 2; // Fila en Excel contando encabezado

        const casaUnidad = getVal(
          row,
          'Casa_Unidad',
          'CasaUnidad',
          'Numero_Casa',
          'NumeroCasa',
          'Casa',
          'Unidad',
          'Numero'
        );
        const manzana = getVal(row, 'Manzana', 'Mz', 'MANZANA');
        const lote = getVal(row, 'Lote', 'Lt', 'LOTE');

        let unitNumber = casaUnidad;
        if (!unitNumber && (manzana || lote)) {
          unitNumber = [manzana, lote].filter(Boolean).join(' ');
        }

        if (!unitNumber) {
          errores.push(`Fila ${rowNum}: El campo 'Casa_Unidad' o 'Numero_Casa' es obligatorio y está vacío.`);
          continue;
        }

        const titular = getVal(
          row,
          'Nombre_Titular',
          'NombreTitular',
          'Nombre',
          'Residente',
          'Titular',
          'Propietario'
        );
        const email = getVal(
          row,
          'Email',
          'Correo',
          'Correo_Electronico',
          'CorreoElectronico'
        ).toLowerCase();
        const telefono = getVal(row, 'Telefono', 'Celular', 'Tel', 'Phone');
        const rawSaldo = getVal(
          row,
          'Saldo_Inicial',
          'SaldoInicial',
          'Saldo',
          'Adeudo',
          'Deuda'
        );
        const saldoInicial = Math.max(0, parseFloat(rawSaldo) || 0);
        const rawCuota = getVal(
          row,
          'Cuota_Mantenimiento',
          'CuotaMantenimiento',
          'Cuota',
          'Mantenimiento'
        );
        const cuota = Math.max(0, parseFloat(rawCuota) || 0);

        try {
          // a) Buscar si la unidad ya existe en el clúster
          const candidates = [unitNumber];
          if (manzana && lote && casaUnidad) {
            candidates.push(`${manzana} ${lote} ${casaUnidad}`);
          }
          const [existingUnit] = await tx
            .select()
            .from(units)
            .where(and(eq(units.clusterId, clusterId), inArray(units.unitNumber, candidates)))
            .limit(1);

          let unitId: string;
          let isNewUnit = false;

          if (existingUnit) {
            unitId = existingUnit.id;
            await tx
              .update(units)
              .set({
                currentBalance: saldoInicial.toFixed(2),
                solvencyStatus: saldoInicial > 0 ? 'DELINQUENT' : 'SOLVENT',
              })
              .where(eq(units.id, existingUnit.id));
            actualizados++;
          } else {
            const [newUnit] = await tx
              .insert(units)
              .values({
                clusterId,
                unitNumber,
                currentBalance: saldoInicial.toFixed(2),
                solvencyStatus: saldoInicial > 0 ? 'DELINQUENT' : 'SOLVENT',
              })
              .returning();
            unitId = newUnit.id;
            isNewUnit = true;
            creados++;
          }

          // b) Manejo de Residente si viene Email
          let userId: string | null = null;
          let firstName = 'Sin habitante';
          let lastName = 'registrado';

          if (email && email.includes('@')) {
            const parts = titular ? titular.trim().split(/\s+/) : [];
            firstName = parts.length > 0 ? parts[0] : 'Residente';
            lastName = parts.length > 1 ? parts.slice(1).join(' ') : 'Titular';

            const [existingUser] = await tx
              .select()
              .from(users)
              .where(eq(users.email, email))
              .limit(1);

            if (existingUser) {
              userId = existingUser.id;
              if (titular || telefono) {
                await tx
                  .update(users)
                  .set({
                    firstName: firstName || existingUser.firstName,
                    lastName: lastName || existingUser.lastName,
                    phone: telefono || existingUser.phone,
                  })
                  .where(eq(users.id, existingUser.id));
              }
            } else {
              const [newUser] = await tx
                .insert(users)
                .values({
                  email,
                  passwordHash: defaultPasswordHash,
                  firstName,
                  lastName,
                  phone: telefono || null,
                  isActive: true,
                  mustChangePassword: true,
                })
                .returning();
              userId = newUser.id;

              if (email) {
                newResidentsToNotify.push({
                  to: email,
                  name: `${firstName} ${lastName}`.trim(),
                  unitAddress: unitNumber,
                  tempPassword: defaultPassword,
                });
              }
            }

            // Asignación de rol RESIDENT_OWNER a la unidad
            if (userId) {
              const [existingAssignment] = await tx
                .select()
                .from(userAssignments)
                .where(
                  and(
                    eq(userAssignments.userId, userId),
                    eq(userAssignments.unitId, unitId)
                  )
                )
                .limit(1);

              if (!existingAssignment) {
                await tx.insert(userAssignments).values({
                  userId,
                  role: 'RESIDENT_OWNER',
                  tenantId: tenantId || null,
                  clusterId,
                  unitId,
                });
              }
            }
          }

          // c) Si Saldo_Inicial > 0, registrar o conciliar factura de regularización
          if (saldoInicial > 0) {
            const conceptName = 'Adeudo inicial de regularización';
            const [existingInvoice] = await tx
              .select()
              .from(maintenanceInvoices)
              .where(
                and(
                  eq(maintenanceInvoices.unitId, unitId),
                  eq(maintenanceInvoices.concept, conceptName)
                )
              )
              .limit(1);

            if (existingInvoice) {
              await tx
                .update(maintenanceInvoices)
                .set({
                  amount: saldoInicial.toFixed(2),
                  status: 'OVERDUE',
                })
                .where(eq(maintenanceInvoices.id, existingInvoice.id));
            } else {
              await tx.insert(maintenanceInvoices).values({
                unitId,
                concept: conceptName,
                amount: saldoInicial.toFixed(2),
                dueDate: todayStr,
                status: 'OVERDUE',
              });
            }
          }

          // d) Si cuota viene especificada, sincronizarla si aplica
          if (cuota > 0) {
            try {
              await tx
                .update(clusters)
                .set({ maintenanceFee: cuota.toFixed(2) })
                .where(eq(clusters.id, clusterId));
            } catch (feeErr) {
              console.warn('No se pudo actualizar maintenanceFee en clúster:', feeErr);
            }
          }

          // e) Sincronizar estado en memoria para reflejo inmediato en UI
          await syncResidentInMemory({
            unitId,
            unitNumber,
            clusterId,
            clusterName: context.displayName || 'Senderos Mz 18 Lt 1',
            solvencyStatus: saldoInicial > 0 ? 'DELINQUENT' : 'SOLVENT',
            currentBalance: saldoInicial.toFixed(2),
            residentId: userId || undefined,
            firstName: userId ? firstName : 'Sin habitante',
            lastName: userId ? lastName : 'registrado',
            email: userId ? email : '',
            phone: userId ? telefono : '',
            occupantType: 'RESIDENT_OWNER',
            pendingInvoicesCount: saldoInicial > 0 ? 1 : 0,
            isOccupied: Boolean(userId),
          });

          totalProcesados++;
        } catch (itemErr: any) {
          errores.push(`Fila ${rowNum} (${unitNumber}): ${itemErr.message || 'Error procesando registro'}`);
        }
      }
    });

    revalidatePath('/admin/residentes');
    revalidatePath('/admin/finanzas');

    // 5. Despachar correos de bienvenida en segundo plano de manera no bloqueante
    for (const resident of newResidentsToNotify) {
      void sendWelcomeCredentialsEmail(resident);
    }

    return NextResponse.json({
      totalProcesados,
      creados,
      actualizados,
      errores,
    });
  } catch (error: any) {
    console.error('Error general en importación masiva:', error);
    return NextResponse.json(
      { error: error.message || 'Error al procesar la importación masiva de unidades.' },
      { status: 500 }
    );
  }
}
