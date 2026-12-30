CREATE TYPE "public"."custom_request_status" AS ENUM('new', 'quoted', 'ordered', 'declined', 'cancelled');--> statement-breakpoint
CREATE TABLE "custom_request_photos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"request_id" uuid NOT NULL,
	"file" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "custom_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"number" text NOT NULL,
	"access_key" text NOT NULL,
	"user_id" uuid,
	"status" "custom_request_status" DEFAULT 'new' NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"phone" text NOT NULL,
	"description" text NOT NULL,
	"quantity" integer DEFAULT 1 NOT NULL,
	"product_id" uuid,
	"title" text DEFAULT '' NOT NULL,
	"price" integer,
	"weight_grams" integer DEFAULT 0 NOT NULL,
	"shop_note" text DEFAULT '' NOT NULL,
	"order_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "custom_requests_number_unique" UNIQUE("number")
);
--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "made_to_order" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "order_items" ADD COLUMN "from_stock" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "custom_request_photos" ADD CONSTRAINT "custom_request_photos_request_id_custom_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."custom_requests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "custom_requests" ADD CONSTRAINT "custom_requests_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "custom_requests" ADD CONSTRAINT "custom_requests_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "custom_requests" ADD CONSTRAINT "custom_requests_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "custom_request_photos_request_id_index" ON "custom_request_photos" USING btree ("request_id");--> statement-breakpoint
CREATE INDEX "custom_requests_user_id_index" ON "custom_requests" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "custom_requests_order_id_index" ON "custom_requests" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "custom_requests_status_created_at_index" ON "custom_requests" USING btree ("status","created_at");--> statement-breakpoint
-- Until now every ordered item came out of stock
UPDATE "order_items" SET "from_stock" = "quantity";
