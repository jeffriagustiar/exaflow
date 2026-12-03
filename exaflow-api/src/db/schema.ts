import { pgTable, serial, varchar, timestamp, boolean } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uuid: varchar('uuid', { length: 36 }).unique().notNull(),
  name: varchar('name', { length: 255 }).notNull(),
  email: varchar('email', { length: 255 }).unique().notNull(),
  firebaseUid: varchar('firebase_uid', { length: 128 }).unique(),
  role: varchar('role', { length: 20 }).default('teacher').notNull(),
  sekolahId: varchar('sekolah_id', { length: 30 }),
  phone: varchar('phone', { length: 30 }),
  address: varchar('address', { length: 500 }),
  dateOfBirth: varchar('date_of_birth', { length: 10 }),
  gender: varchar('gender', { length: 20 }),
  profilePhotoUrl: varchar('profile_photo_url', { length: 500 }),
  profileCompleted: boolean('profile_completed').default(false).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});
