import { eq } from 'drizzle-orm';
import type { APIRoute } from 'astro';

import { db } from '../../db/db';
import { invitations } from '../../db/schema';

export const POST: APIRoute = async ({ request, url }) => {
  const uuid = url.searchParams.get('uuid');
  if (!uuid) {
    return new Response(JSON.stringify({ error: 'Missing uuid' }), { status: 400 });
  }
  try {
    await db.update(invitations).set({ is_accepted: false }).where(eq(invitations.uuid, uuid));
    return new Response(JSON.stringify({ success: true }), { status: 200 });
  } catch {
    return new Response(JSON.stringify({ error: 'Error updating invitation' }), { status: 500 });
  }
};
