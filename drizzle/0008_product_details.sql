ALTER TABLE "products" ADD COLUMN "material" varchar(24);--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "composition" jsonb;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "fit" jsonb;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "care" jsonb;--> statement-breakpoint
CREATE INDEX "products_material_idx" ON "products" USING btree ("material");