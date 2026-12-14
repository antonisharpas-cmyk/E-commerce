ALTER TABLE "orders" ADD COLUMN "cart_id" uuid;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "tracking_number" varchar(80);--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "tracking_url" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "pending_email" varchar(255);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "email_unverified" boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- Delivery is by BOX NOW: the seeded "Home delivery" option is renamed (only if it still has its seeded name, so an edited one is left alone).
UPDATE "delivery_options" SET "name" = '{"en":"BOX NOW delivery","el":"Αποστολή με BOX NOW","ru":"Доставка BOX NOW"}'::jsonb, "description" = '{"en":"Anywhere in Cyprus, 2–4 working days. BOX NOW texts you when it is ready to collect.","el":"Σε όλη την Κύπρο, 2–4 εργάσιμες. Η BOX NOW σού στέλνει μήνυμα όταν είναι έτοιμο για παραλαβή.","ru":"По всему Кипру, 2–4 рабочих дня. BOX NOW пришлёт SMS, когда заказ можно забрать."}'::jsonb WHERE "kind" = 'SHIPPING' AND "name"->>'en' = 'Home delivery';
