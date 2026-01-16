import QRCode from 'qrcode';
import { eq } from 'drizzle-orm';
import type { APIRoute } from 'astro';

import { db } from '../../db/db';
import { invitations } from '../../db/schema';
import { transporter, EMAIL_ACCOUNT } from '../../utils/mail';

// Define la cantidad de tickets por tier
const TIER_TICKETS: Record<string, number> = {
  'Regular Ticket': 1,
  'Indigo Supporter': 2,
  'Spotlight Sponsor': 4,
  'Presenting Sponsor': 5,
};

const handler: APIRoute = async ({ request }) => {
  try {
    const body = await request.json();
    const { uuid, tier } = body;
    if (!uuid || !tier) {
      return new Response(JSON.stringify({ ok: false, message: 'Invalid data.' }), { status: 400 });
    }

    // Obtener la cantidad de tickets según el tier
    const tickets_quantity = TIER_TICKETS[tier] ?? 1;

    // Actualizar registro en la DB
    await db
      .update(invitations)
      .set({
        confirmed: true,
        confirmed_at: new Date().toISOString(),
        paid_tier: tier,
        tickets_quantity, // <-- nuevo campo
      })
      .where(eq(invitations.uuid, uuid));
    // Obtener datos de la invitación
    const [inv] = await db.select().from(invitations).where(eq(invitations.uuid, uuid));
    if (!inv || !inv.email) {
      return new Response(JSON.stringify({ ok: false, message: 'Invitation not found.' }), { status: 404 });
    }
    const origin = request.headers.get('origin') || `https://bh-fashionshow.vercel.app`;
    const qrUrl = `${origin}/invitation/${uuid}`;
    const qrDataUrl = await QRCode.toDataURL(qrUrl, { width: 180, margin: 1 });
    // Convertir SVGs a base64

    const ticketHtml = `
      <html>
        <head>
          <link href="https://cdn.jsdelivr.net/npm/tailwindcss@2.2.19/dist/tailwind.min.css" rel="stylesheet" />
        </head>
        <body class="max-w-xl flex flex-col gap-16 pt-10 bg-white" style="position:relative;">
            <img src="https://res.cloudinary.com/dy1mvh6pb/image/upload/v1756819972/Component_1_qk46if.svg" alt="Top RSVP" class="self-end"/>
            <img src="https://res.cloudinary.com/dy1mvh6pb/image/upload/v1757093455/Component_2_kwmsiv.svg" alt="Bottom RSVP" class="mr-10" />
            <div style="position:absolute;right:110px;bottom:20px;z-index:50">
              <img src='${qrDataUrl}' alt='QR Code' style="width:100px;height:100px;box-shadow:0 2px 8px #0002"/>
            </div>
        </body>
      </html>
    `;
    // Generar imagen usando htmlcsstoimage
    const hctiUserId = '2180f52c-c164-4c75-8038-d1ddade0f377'; // Reemplaza por tu User ID
    const hctiApiKey = '4298dd2b-d338-46bb-9edf-8fa320ee5df9'; // Reemplaza por tu API Key
    const hctiUrl = 'https://hcti.io/v1/image';
    const response = await fetch(hctiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Basic ' + Buffer.from(hctiUserId + ':' + hctiApiKey).toString('base64'),
      },
      body: JSON.stringify({ html: ticketHtml, viewport_width: 576, viewport_height: 800 }),
    });
    if (!response.ok) {
      throw new Error('Error generating ticket image with htmlcsstoimage');
    }
    const hctiData = await response.json();
    // Descargar el PNG generado
    const imgRes = await fetch(hctiData.url);
    const ticketPng = await imgRes.arrayBuffer();
    await transporter.sendMail({
      from: EMAIL_ACCOUNT,
      to: inv.email,
      subject: `Your Invitation to ${inv.event_name}`,
      html: `
        <div style="background:#111;min-height:100vh;padding:0;margin:0;">
          <!-- Header -->
          <div style="background:#000;padding:24px 0;text-align:center;">
            <img src="https://res.cloudinary.com/dy1mvh6pb/image/upload/v1757079049/bh-white_c2zcn3.png" alt="Logo" style="height:100px;display:inline-block;" />
          </div>
          <!-- Card Body -->
          <div style="display:flex;justify-content:center;align-items:center;padding:32px 10px;">
            <div style="background:#fff;border:2px solid #000;border-radius:16px;max-width:480px;width:100%;margin:0 auto;padding:32px 24px;box-shadow:0 4px 24px rgba(0,0,0,0.08);font-family:system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;line-height:1.5;color:#111">
              <h2 style="color:#2B1062">Your Invitation is Confirmed!</h2>
              <p>Hello${inv.name ? ' ' + inv.name : ''},</p>
              <p>Your invitation to <strong>${inv.event_name}</strong> is confirmed.</p>
              <p><strong>Invitation Code:</strong> <span style="font-family:monospace;color:#2B1062">${uuid}</span></p>
              <p style="font-size:1rem;color:#222;margin-bottom:8px;">
              <strong>Date & Time:</strong> Thursday, September 25th, 7:00 pm – 10:30 pm
              </p>
              <p style="font-size:1rem;color:#222;margin-bottom:8px;">
                <strong>Location:</strong> 903 Hartford Way, Beverly Hills, CA 90210
              </p>
              <p>Find your ticket attached as an image. Show it at the entrance.</p>
              <p>We look forward to seeing you at the event!</p>
            </div>
          </div>
        </div>
      `,
      attachments: [
        {
          filename: 'ticket.png',
          content: Buffer.from(ticketPng),
          contentType: 'image/png',
        },
      ],
    });
    await transporter.sendMail({
      from: EMAIL_ACCOUNT,
      to: EMAIL_ACCOUNT,
      subject: `Invitation Confirmed — ${inv.event_name}`,
      html: `
    <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;line-height:1.5;color:#111">
      <h2 style="color:#2B1062">Invitation Confirmed</h2>
      <p><strong>Name:</strong> ${inv.name} ${inv.lastname}</p>
      <p><strong>Email:</strong> ${inv.email}</p>
      <p><strong>Business:</strong> ${inv.businessName}</p>
      <p><strong>Position:</strong> ${inv.position}</p>
      <p><strong>Event:</strong> ${inv.event_name}</p>
      <p><strong>Tier:</strong> ${inv.paid_tier}</p>
      <p><strong>Tickets:</strong> ${tickets_quantity}</p>
      <p><strong>Invitation Code:</strong> <span style="font-family:monospace;color:#2B1062">${uuid}</span></p>
    </div>
  `,
    });
    const ticketBase64 = Buffer.from(ticketPng).toString('base64');
    return new Response(JSON.stringify({ ok: true, ticket: `data:image/png;base64,${ticketBase64}` }), { status: 200 });
  } catch (error) {
    console.log(error);
    return new Response(JSON.stringify({ ok: false, message: 'Server error.' }), { status: 500 });
  }
};

export const POST = handler;
