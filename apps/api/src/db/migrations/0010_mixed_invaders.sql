CREATE TYPE "public"."message_type" AS ENUM('user', 'offer_made', 'offer_accepted', 'offer_rejected', 'offer_cancelled');--> statement-breakpoint
ALTER TABLE "messages" ADD COLUMN "message_type" "message_type" DEFAULT 'user' NOT NULL;--> statement-breakpoint
UPDATE "messages" SET "message_type" = 'offer_accepted' WHERE "content" LIKE 'Offer of Rs.% was accepted!';--> statement-breakpoint
UPDATE "messages" SET "message_type" = 'offer_rejected' WHERE "content" LIKE 'Offer of Rs.% was rejected.';--> statement-breakpoint
UPDATE "messages" SET "message_type" = 'offer_cancelled' WHERE "content" LIKE 'Offer of Rs.% was cancelled.';