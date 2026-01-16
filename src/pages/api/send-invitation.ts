import { eq } from 'drizzle-orm';
import type { APIRoute } from 'astro';

import { db } from '../../db/db';
import { invitations } from '../../db/schema';
import { transporter, EMAIL_ACCOUNT } from '../../utils/mail';

type Invitation = {
  uuid: string;
  name?: string | null;
  lastname?: string | null;
  email?: string | null;
  is_accepted?: boolean | null;
  confirmed?: boolean | null;
  event_name?: string | null;
};

const handler: APIRoute = async ({ request }) => {
  try {
    const url = new URL(request.url);
    const uuid = url.searchParams.get('uuid');
    const origin = url.origin;

    if (!uuid) {
      return new Response(JSON.stringify({ ok: false, message: 'Missing uuid parameter' }), {
        status: 400,
        headers: { 'content-type': 'application/json; charset=utf-8' },
      });
    }

    // Buscar la invitación por UUID
    const [inv] = (await db.select().from(invitations).where(eq(invitations.uuid, uuid))) as Invitation[];

    if (!inv) {
      return new Response(JSON.stringify({ ok: false, message: 'Invitation not found' }), {
        status: 404,
        headers: { 'content-type': 'application/json; charset=utf-8' },
      });
    }

    if (!inv.is_accepted || !inv.email || inv.confirmed) {
      return new Response(JSON.stringify({ ok: false, message: 'Invitation not eligible for sending' }), {
        status: 400,
        headers: { 'content-type': 'application/json; charset=utf-8' },
      });
    }

    const fullName = [inv.name, inv.lastname].filter(Boolean).join(' ');
    const eventName = inv.event_name || 'Event';
    const confirmUrl = `${origin}/confirm/${encodeURIComponent(inv.uuid)}`;

    await transporter.sendMail({
      from: EMAIL_ACCOUNT,
      to: String(inv.email).trim(),
      subject: `${eventName} — Invitation Confirmation Required`,
      html: `
        <div style="background:#111;min-height:100vh;padding:0;margin:0;">
            <!-- Header -->
            <div style="background:#000;padding:24px 0;text-align:center;">
              <img src="https://res.cloudinary.com/dy1mvh6pb/image/upload/v1757079049/bh-white_c2zcn3.png" alt="Logo" style="height:100px;display:inline-block;" />
            </div>
            <!-- Card Body -->
            <div style="display:flex;justify-content:center;align-items:center;padding:32px 10px;">
              <div style="background:#fff;border:2px solid #000;border-radius:16px;max-width:480px;width:100%;margin:0 auto;padding:32px 24px;box-shadow:0 4px 24px rgba(0,0,0,0.08);">
                <h2 style="font-size:2rem;font-weight:700;color:#2B1062;margin-bottom:12px;">${eventName} Invitation</h2>
                <p style="font-size:1.1rem;color:#222;margin-bottom:18px;">
                  <strong>Congratulations!</strong>
                </p>
                <p style="font-size:1rem;color:#222;margin-bottom:16px;">
                  You’re invited to the <strong>${eventName}</strong> supporting <strong>PACTO, Financial Literacy & Leadership</strong>, empowering first-generation and international communities.
                </p>
                <p style="font-size:1rem;color:#222;margin-bottom:8px;">
                <strong>Date & Time:</strong> Thursday, September 25th, 7:00 pm – 10:30 pm
                </p>
                <p style="font-size:1rem;color:#222;margin-bottom:16px;">
                  The evening also celebrates fashion as a platform for leadership and talent, showcasing Los Angeles County as a creative hub and Beverly Hills as the fashion capital of the U.S.
                </p>
                <p style="font-size:1rem;color:#222;margin-bottom:16px;">
                  Minimum donation required to attend.
                </p>
                <p style="font-size:1rem;color:#222;margin-bottom:16px;">
                  Click below to join and celebrate with us!
                </p>
                <p style="margin:16px 0;">
                  <a href="${confirmUrl}" style="display:inline-block;background:#2B1062;color:#fff;padding:12px 28px;border-radius:8px;text-decoration:none;font-weight:700;font-size:1.1rem;">
                    Confirm your invitation
                  </a>
                </p>
              </div>
            </div>
            <!-- Footer -->
            <div style="background:#000;padding:24px 0;text-align:center;">
              <img src="https://res.cloudinary.com/dy1mvh6pb/image/upload/v1757079049/bh-white_c2zcn3.png" alt="Logo" style="height:100px;display:inline-block;" />
            </div>
          </div>
      `,
    });

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'content-type': 'application/json; charset=utf-8' },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to send invitation';
    return new Response(JSON.stringify({ ok: false, message }), {
      status: 500,
      headers: { 'content-type': 'application/json; charset=utf-8' },
    });
  }
};

export const POST = handler;
export const GET = handler;
