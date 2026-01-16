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

type SendSummary = {
  total: number;
  acceptedCount: number;
  sent: number;
  failed: number;
  errors: Array<{ email: string; error: string }>; // minimal error info
};

async function sendEmails(opts?: { dry?: boolean; origin?: string }): Promise<SendSummary> {
  const dry = Boolean(opts?.dry);
  const origin = opts?.origin || 'http://localhost:4321';
  const all = (await db.select().from(invitations)) as Invitation[];
  const accepted = all.filter((i) => Boolean(i?.is_accepted) && Boolean(i?.email) && !i?.confirmed) as Invitation[];

  const results = await Promise.allSettled(
    accepted.map(async (inv) => {
      const to = String(inv.email).trim();
      if (!to) throw new Error('Missing email');

      if (dry) return; // simulate success in dry-run

      const fullName = [inv.name, inv.lastname].filter(Boolean).join(' ');

      const eventName = inv.event_name;
      // Usar el origin dinámico
      const confirmUrl = `${origin}/confirm/${encodeURIComponent(inv.uuid)}`;
      await transporter.sendMail({
        from: EMAIL_ACCOUNT,
        to,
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
    })
  );

  const summary: SendSummary = {
    total: all.length,
    acceptedCount: accepted.length,
    sent: results.filter((r) => r.status === 'fulfilled').length,
    failed: results.filter((r) => r.status === 'rejected').length,
    errors: results
      .map((r, idx) => ({ r, idx }))
      .filter((x): x is { r: PromiseRejectedResult; idx: number } => x.r.status === 'rejected')
      .map((x) => ({ email: String(accepted[x.idx].email), error: String((x.r as PromiseRejectedResult).reason) })),
  };

  return summary;
}

const handler: APIRoute = async ({ request }) => {
  try {
    const url = new URL(request.url);
    const dryParam = url.searchParams.get('dry');
    const dry = dryParam === '1' || dryParam === 'true';
    const origin = url.origin;

    const summary = await sendEmails({ dry, origin });
    return new Response(JSON.stringify({ ok: true, dry, ...summary }), {
      status: 200,
      headers: { 'content-type': 'application/json; charset=utf-8' },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to send emails';
    return new Response(JSON.stringify({ ok: false, message }), {
      status: 500,
      headers: { 'content-type': 'application/json; charset=utf-8' },
    });
  }
};

export const GET = handler;
export const POST = handler;
