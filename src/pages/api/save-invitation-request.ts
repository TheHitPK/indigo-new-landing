import { eq } from 'drizzle-orm';
import type { APIRoute } from 'astro';

import { db } from '../../db/db';
import { invitations } from '../../db/schema';
import { transporter, EMAIL_ACCOUNT } from '../../utils/mail';

export const POST: APIRoute = async ({ request }) => {
  try {
    const formData = await request.formData();
    const name = (formData.get('name')?.toString() || '').trim();
    const lastname = (formData.get('lastname')?.toString() || '').trim();
    const business = (formData.get('business')?.toString() || '').trim();
    const position = (formData.get('position')?.toString() || '').trim();
    const emailRaw = (formData.get('email')?.toString() || '').trim();
    const referredBy = (formData.get('referredBy')?.toString() || '').trim();
    const eventName = formData.get('eventName')?.toString().trim();
    const email = emailRaw.toLowerCase();

    if (!name || !lastname || !business || !position || !email) {
      return new Response(JSON.stringify({ error: 'Missing required fields.' }), { status: 400 });
    }

    // Prevent duplicate email submissions (case-insensitive)
    const existing = await db
      .select({ uuid: invitations.uuid })
      .from(invitations)
      .where(eq(invitations.email, email))
      .limit(1);

    if (existing.length > 0) {
      return new Response(
        JSON.stringify({
          error: `You have already requested an invitation for the ${eventName || 'BH Fashion Show'} with this email.`,
          code: 'DUPLICATE_EMAIL',
        }),
        { status: 409 }
      );
    }

    await db.insert(invitations).values({
      name,
      lastname,
      businessName: business,
      position,
      email,
      referred_by: referredBy,
      event_name: eventName,
    });

    // Notificación interna por correo
    await transporter.sendMail({
      from: EMAIL_ACCOUNT,
      to: EMAIL_ACCOUNT,
      subject: `New Invitation Request — ${eventName || 'BH Fashion Show'}`,
      html: `
        <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;line-height:1.5;color:#111">
          <h2 style="color:#2B1062">New Invitation Request</h2>
          <p><strong>Name:</strong> ${name} ${lastname}</p>
          <p><strong>Email:</strong> ${email}</p>
          <p><strong>Business:</strong> ${business}</p>
          <p><strong>Position:</strong> ${position}</p>
          <p><strong>Event:</strong> ${eventName || 'BH Fashion Show'}</p>
          ${referredBy ? `<p><strong>Referred By:</strong> ${referredBy}</p>` : ''}
        </div>
      `,
    });

    return new Response(JSON.stringify({ success: true }), { status: 200 });
  } catch (err: unknown) {
    console.log(err);
    return new Response(JSON.stringify({ error: 'Error saving invitation.' }), { status: 500 });
  }
};
