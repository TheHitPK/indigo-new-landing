import QRCode from 'qrcode';

import { db } from '../../db/db';
import { invitations } from '../../db/schema';
import { transporter, EMAIL_ACCOUNT } from '../../utils/mail';

const TIER_TICKETS: Record<string, number> = {
  'Regular Ticket': 1,
  'Indigo Supporter': 2,
  'Spotlight Sponsor': 4,
  'Presenting Sponsor': 5,
};

export const POST = async ({ request }) => {
  try {
    const body = await request.json();
    const { name, lastname, business, position, email, tier, eventName } = body;

    if (!name || !lastname || !business || !position || !email || !tier || !eventName) {
      return new Response(JSON.stringify({ ok: false, message: 'Missing required fields.' }), { status: 400 });
    }

    // Crear invitación aceptada y confirmada
    const tickets_quantity = TIER_TICKETS[tier] ?? 1;
    const [uuid] = crypto.randomUUID ? [crypto.randomUUID()] : [Math.random().toString(36).slice(2) + Date.now()];
    await db.insert(invitations).values({
      uuid,
      name,
      lastname,
      businessName: business,
      position,
      email,
      event_name: eventName,
      paid_tier: tier,
      tickets_quantity,
      is_accepted: true,
      confirmed: true,
      confirmed_at: new Date().toISOString(),
    });

    // Generar QR
    const origin = request.headers.get('origin') || `https://bh-fashionshow.vercel.app`;
    const qrUrl = `${origin}/invitation/${uuid}`;
    const qrDataUrl = await QRCode.toDataURL(qrUrl, { width: 180, margin: 1 });

    // HTML igual que confirm-invitation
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
    const imgRes = await fetch(hctiData.url);
    const ticketPng = await imgRes.arrayBuffer();

    // Enviar correo con el ticket
    await transporter.sendMail({
      from: EMAIL_ACCOUNT,
      to: email,
      subject: `${eventName} — Direct Invitation`,
      html: `
        <div style="background:#111;min-height:100vh;padding:0;margin:0;">
          <!-- Header -->
          <div style="background:#000;padding:24px 0;text-align:center;">
            <img src="https://res.cloudinary.com/dy1mvh6pb/image/upload/v1757079049/bh-white_c2zcn3.png" alt="Logo" style="height:100px;display:inline-block;" />
          </div>
          <!-- Card Body -->
          <div style="display:flex;justify-content:center;align-items:center;padding:32px 10px;">
            <div style="background:#fff;border:2px solid #000;border-radius:16px;max-width:480px;width:100%;margin:0 auto;padding:32px 24px;box-shadow:0 4px 24px rgba(0,0,0,0.08);font-family:system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;line-height:1.5;color:#111">
              <h2 style="color:#2B1062">Your Direct Invitation is Confirmed!</h2>
              <p>Hello ${name} ${lastname},</p>
              <p>Your invitation to <strong>${eventName}</strong> is confirmed.</p>
              <p><strong>Tier:</strong> ${tier}</p>
              <p><strong>Tickets:</strong> ${tickets_quantity}</p>
              <p><strong>Invitation Code:</strong> <span style="font-family:monospace;color:#2B1062">${uuid}</span></p>
              <p>Find your ticket attached as an image. Show it at the entrance.</p>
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

    // Devuelve el ticket al frontend
    const ticketBase64 = Buffer.from(ticketPng).toString('base64');
    return new Response(JSON.stringify({ ok: true, ticket: `data:image/png;base64,${ticketBase64}` }), {
      status: 200,
      headers: { 'content-type': 'application/json; charset=utf-8' },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to send direct invitation';
    return new Response(JSON.stringify({ ok: false, message }), {
      status: 500,
      headers: { 'content-type': 'application/json; charset=utf-8' },
    });
  }
};
