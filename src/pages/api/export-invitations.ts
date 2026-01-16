import ExcelJS from 'exceljs';
import { eq } from 'drizzle-orm';

import { db } from '../../db/db';
import { invitations } from '../../db/schema';

export const GET = async () => {
  const all = await db.select().from(invitations).where(eq(invitations.confirmed, true));
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Invitations');
  sheet.columns = [
    { header: 'Name', key: 'name' },
    { header: 'Last Name', key: 'lastname' },
    { header: 'Business', key: 'businessName' },
    { header: 'Position', key: 'position' },
    { header: 'Referred By', key: 'referred_by' },
    { header: 'Tier', key: 'paid_tier' },
    { header: 'Tickets', key: 'tickets_quantity' },
  ];
  all.forEach((inv) => sheet.addRow(inv));
  const buffer = await workbook.xlsx.writeBuffer();
  return new Response(buffer, {
    status: 200,
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="invitations.xlsx"',
    },
  });
};
