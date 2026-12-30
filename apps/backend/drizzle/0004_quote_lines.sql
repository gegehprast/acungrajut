ALTER TABLE "custom_requests" ADD COLUMN "quote" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
UPDATE "custom_requests" SET "quote" = jsonb_build_array(jsonb_build_object('title', "title", 'quantity', "quantity", 'price', "price", 'weightGrams', "weight_grams")) WHERE "price" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "custom_requests" DROP COLUMN "title";--> statement-breakpoint
ALTER TABLE "custom_requests" DROP COLUMN "price";--> statement-breakpoint
ALTER TABLE "custom_requests" DROP COLUMN "weight_grams";