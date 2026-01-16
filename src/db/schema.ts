import { text, uuid, date, pgTable, boolean, integer } from 'drizzle-orm/pg-core';

export const invitations = pgTable('invitations', {
  uuid: uuid('uuid').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  lastname: text('lastname').notNull(),
  businessName: text('business_name').notNull(),
  position: text('position').notNull(),
  email: text('email').notNull(),
  created_at: date('created_at').notNull().default('now()'),
  updated_at: date('updated_at').notNull().default('now()'),
  is_accepted: boolean('is_accepted').notNull().default(false),
  referred_by: text('referred_by'),
  confirmed: boolean('confirmed').notNull().default(false),
  confirmed_at: date('confirmed_at'),
  event_name: text('event_name').default('BH Fashion Show'),
  paid_tier: text('paid_tier'),
  tickets_quantity: integer('tickets_quantity'),
});
