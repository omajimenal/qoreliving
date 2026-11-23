'use server';

import { revalidatePath } from 'next/cache';
import { requireFinanceAdminContext } from '@/shared/lib/finance-auth';
import { getClusterSettings, updateClusterSettings } from '@/modules/residents/actions';

export async function saveClusterSettingsAction(
  formData: FormData
): Promise<{ ok: boolean; message: string }> {
  const context = await requireFinanceAdminContext(true);
  const clusterId = String(formData.get('clusterId') || context.clusterId);
  const settings = await getClusterSettings(clusterId);

  const totalHouses = parseInt(String(formData.get('totalHousesInCluster') || '30'), 10) || 30;
  const maintenanceFee = String(formData.get('maintenanceFee') || '850.00');
  const dueDay = parseInt(String(formData.get('dueDay') || '10'), 10) || 10;
  const graceDays = Math.max(0, parseInt(String(formData.get('graceDays') || '0'), 10) || 0);
  const clusterName = String(formData.get('clusterName') || settings.clusterName).trim();
  const developmentName = String(
    formData.get('developmentName') || settings.developmentName || 'Los Héroes Tecámac'
  ).trim();
  const adminPhone = String(formData.get('adminPhone') || '').trim();
  const guardPhone = String(formData.get('guardPhone') || '').trim();
  const issuerName = String(formData.get('issuerName') || settings.issuerName || '').trim();
  const managerName = String(formData.get('managerName') || settings.managerName || '').trim();
  const contactEmail = String(formData.get('contactEmail') || settings.contactEmail || '').trim();
  const contactPhone = String(formData.get('contactPhone') || settings.contactPhone || '').trim();
  const address = String(formData.get('address') || settings.address || '').trim();
  const receiptPrefix = String(formData.get('receiptPrefix') || settings.receiptPrefix || 'REC-S18-').trim();

  if (!clusterName) {
    throw new Error('El nombre de la privada es obligatorio.');
  }

  const result = await updateClusterSettings({
    clusterId,
    totalHousesInCluster: totalHouses,
    maintenanceFee,
    dueDay,
    graceDays,
    clusterName,
    developmentName,
    adminPhone,
    guardPhone,
    issuerName,
    managerName,
    contactEmail,
    contactPhone,
    address,
    receiptPrefix,
  });

  revalidatePath('/admin/configuracion');
  revalidatePath('/admin/residentes');
  revalidatePath('/admin/finanzas');
  revalidatePath('/admin');
  revalidatePath('/residente/finanzas');
  revalidatePath('/residente');

  return {
    ok: true,
    message: result.message || 'Parámetros de la privada guardados correctamente.',
  };
}
