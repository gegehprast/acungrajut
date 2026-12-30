ALTER TABLE "messages" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "messages" CASCADE;--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "email" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "phone" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "phone" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "store_settings" DROP COLUMN "email";--> statement-breakpoint
ALTER TABLE "custom_requests" DROP COLUMN "email";--> statement-breakpoint
ALTER TABLE "orders" DROP COLUMN "email";--> statement-breakpoint
-- Phone numbers become digits with the country code
UPDATE "users" SET "phone" = nullif(CASE WHEN "phone" LIKE '+%' THEN regexp_replace(regexp_replace("phone", '\D', '', 'g'), '^620', '62') ELSE regexp_replace(regexp_replace(regexp_replace(regexp_replace("phone", '\D', '', 'g'), '^620', '62'), '^0+', '62'), '^8', '628') END, '');--> statement-breakpoint
-- Two accounts can't share a number: the oldest keeps it, the others sign in by email
UPDATE "users" SET "phone" = NULL WHERE "email" IS NOT NULL AND EXISTS (SELECT 1 FROM "users" older WHERE older."phone" = "users"."phone" AND (older."created_at", older."id") < ("users"."created_at", "users"."id"));--> statement-breakpoint
UPDATE "orders" SET "phone" = CASE WHEN "phone" LIKE '+%' THEN regexp_replace(regexp_replace("phone", '\D', '', 'g'), '^620', '62') ELSE regexp_replace(regexp_replace(regexp_replace(regexp_replace("phone", '\D', '', 'g'), '^620', '62'), '^0+', '62'), '^8', '628') END;--> statement-breakpoint
UPDATE "custom_requests" SET "phone" = CASE WHEN "phone" LIKE '+%' THEN regexp_replace(regexp_replace("phone", '\D', '', 'g'), '^620', '62') ELSE regexp_replace(regexp_replace(regexp_replace(regexp_replace("phone", '\D', '', 'g'), '^620', '62'), '^0+', '62'), '^8', '628') END;--> statement-breakpoint
UPDATE "addresses" SET "phone" = CASE WHEN "phone" LIKE '+%' THEN regexp_replace(regexp_replace("phone", '\D', '', 'g'), '^620', '62') ELSE regexp_replace(regexp_replace(regexp_replace(regexp_replace("phone", '\D', '', 'g'), '^620', '62'), '^0+', '62'), '^8', '628') END;--> statement-breakpoint
UPDATE "store_settings" SET "whatsapp" = CASE WHEN "whatsapp" LIKE '+%' THEN regexp_replace(regexp_replace("whatsapp", '\D', '', 'g'), '^620', '62') ELSE regexp_replace(regexp_replace(regexp_replace(regexp_replace("whatsapp", '\D', '', 'g'), '^620', '62'), '^0+', '62'), '^8', '628') END;--> statement-breakpoint
UPDATE "pages" SET "body" = replace("body", 'penawaran harga lewat email', 'penawaran harga lewat WhatsApp') WHERE "slug" = 'how-to-order';--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_phone_unique" UNIQUE("phone");--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "can_sign_in" CHECK ("users"."phone" is not null or "users"."email" is not null);