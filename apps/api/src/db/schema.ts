import { relations, sql } from "drizzle-orm";
import {
  integer,
  pgTable,
  varchar,
  text,
  timestamp,
  decimal,
  boolean,
  pgEnum,
  check,
  uuid,
  unique,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

const usersTable = pgTable("users", {
  userId: uuid("user_id").primaryKey().defaultRandom(),
  username: varchar("username", { length: 255 }).notNull().unique(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  avatarUrl: text("avatar_url"),

  isVerified: boolean("is_verified").default(false).notNull(),

  locationName: varchar("location_name"),

  latitude: decimal("latitude", { precision: 10, scale: 8 }),
  longitude: decimal("longitude", { precision: 11, scale: 8 }),

  createdAt: timestamp("created_at").defaultNow().notNull(),
});

const emailOptsTable = pgTable("emailOpt", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  codeHash: varchar("code_hash", { length: 255 }).notNull(),
  purpose: varchar("purpose", { length: 32 }).notNull(),
  attempts: integer("attempts").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  consumedAt: timestamp("consumed_at"),
});

export const categoryEnum = pgEnum("category", [
  "electronics",
  "education",
  "fashion",
  "furniture",
  "vehicle",
  "others",
]);

export const conditionEnum = pgEnum("condition", [
  "new",
  "good",
  "fair",
  "old",
]);

export const statusEnum = pgEnum("status", ["available", "pending", "sold"]);

export const messageTypeEnum = pgEnum("message_type", [
  "user",
  "offer_made",
  "offer_accepted",
  "offer_rejected",
  "offer_cancelled",
]);

const listingsTable = pgTable(
  "listings",
  {
    listingId: uuid("listing_id").primaryKey().defaultRandom(),
    title: varchar("title", { length: 100 }).notNull(),
    description: text("description"),
    price: integer("price").notNull(),
    category: categoryEnum().notNull(),
    condition: conditionEnum().notNull(),
    locationName: varchar("location_name").notNull(),

    latitude: decimal("latitude", { precision: 10, scale: 8 }),
    longitude: decimal("longitude", { precision: 11, scale: 8 }),

    status: statusEnum().notNull().default("available"),
    soldChatId: uuid("sold_chat_id"),

    imageUrls: text("image_urls")
      .array()
      .notNull()
      .default(sql`ARRAY[]::text[]`),
    authorId: uuid("author_id")
      .notNull()
      .references(() => usersTable.userId, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    check("price_check", sql`${table.price} > 0`),
    index("listings_author_id_idx").on(table.authorId),
    index("listings_status_created_at_idx").on(table.status, table.createdAt),
    index("listings_category_status_idx").on(table.category, table.status),
  ],
);

export const listingsRelations = relations(listingsTable, ({ one, many }) => ({
  author: one(usersTable, {
    fields: [listingsTable.authorId],
    references: [usersTable.userId],
  }),
  chats: many(chatsTable),
  savedBy: many(savedListingsTable),
}));

const chatsTable = pgTable(
  "chats",
  {
    chatId: uuid("chat_id").primaryKey().defaultRandom(),
    listingId: uuid("listing_id")
      .references(() => listingsTable.listingId, {
        onDelete: "cascade",
      })
      .notNull(),
    buyerId: uuid("buyer_id")
      .references(() => usersTable.userId)
      .notNull(),
    sellerId: uuid("seller_id")
      .references(() => usersTable.userId)
      .notNull(),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (table) => [
    unique("unique_conv_idx").on(
      table.listingId,
      table.buyerId,
      table.sellerId,
    ),
    index("chats_buyer_id_idx").on(table.buyerId),
    index("chats_seller_id_idx").on(table.sellerId),
    index("chats_listing_id_idx").on(table.listingId),
  ],
);

const messagesTable = pgTable(
  "messages",
  {
    messageId: uuid("message_id").primaryKey().defaultRandom(),
    chatId: uuid("chat_id")
      .references(() => chatsTable.chatId, {
        onDelete: "cascade",
      })
      .notNull(),
    senderId: uuid("sender_id")
      .references(() => usersTable.userId)
      .notNull(),
    content: text("content").notNull(),
    messageType: messageTypeEnum("message_type").notNull().default("user"),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (table) => [
    index("messages_chat_id_created_at_idx").on(table.chatId, table.createdAt),
  ],
);

export const offerStatusEnum = pgEnum("offer_status", [
  "pending",
  "accepted",
  "rejected",
  "cancelled",
  "expired",
]);

const offersTable = pgTable(
  "offers",
  {
    offerId: uuid("offer_id").primaryKey().defaultRandom(),
    proposedBy: uuid("proposed_by")
      .references(() => usersTable.userId, {
        onDelete: "cascade",
      })
      .notNull(),
    chatId: uuid("chat_id")
      .references(() => chatsTable.chatId, {
        onDelete: "cascade",
      })
      .notNull(),
    status: offerStatusEnum("status").notNull(),
    price: integer("price").notNull(),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (table) => [
    check("price_check", sql`${table.price} > 0`),
    uniqueIndex("unique_pending_offer_idx")
      .on(table.chatId)
      .where(sql`${table.status} = 'pending'`),
    index("offers_chat_id_status_idx").on(table.chatId, table.status),
  ],
);

export const chatsRelations = relations(chatsTable, ({ one, many }) => ({
  listing: one(listingsTable, {
    fields: [chatsTable.listingId],
    references: [listingsTable.listingId],
  }),
  buyer: one(usersTable, {
    fields: [chatsTable.buyerId],
    references: [usersTable.userId],
  }),
  seller: one(usersTable, {
    fields: [chatsTable.sellerId],
    references: [usersTable.userId],
  }),
  messages: many(messagesTable),
  offers: many(offersTable),
}));

export const offersRelations = relations(offersTable, ({ one }) => ({
  chat: one(chatsTable, {
    fields: [offersTable.chatId],
    references: [chatsTable.chatId],
  }),
  proposedByUser: one(usersTable, {
    fields: [offersTable.proposedBy],
    references: [usersTable.userId],
  }),
}));

const savedListingsTable = pgTable(
  "saved_listings",
  {
    saveId: uuid("save_id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .references(() => usersTable.userId, { onDelete: "cascade" })
      .notNull(),
    listingId: uuid("listing_id")
      .references(() => listingsTable.listingId, { onDelete: "cascade" })
      .notNull(),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (table) => [
    unique("unique_save_idx").on(table.userId, table.listingId),
    index("saved_listings_user_id_idx").on(table.userId),
  ],
);

export const savedListingsRelations = relations(
  savedListingsTable,
  ({ one }) => ({
    user: one(usersTable, {
      fields: [savedListingsTable.userId],
      references: [usersTable.userId],
    }),
    listing: one(listingsTable, {
      fields: [savedListingsTable.listingId],
      references: [listingsTable.listingId],
    }),
  }),
);

export const userRelations = relations(usersTable, ({ many }) => ({
  listings: many(listingsTable),
}));

export {
  usersTable,
  emailOptsTable,
  listingsTable,
  chatsTable,
  messagesTable,
  offersTable,
  savedListingsTable,
};
