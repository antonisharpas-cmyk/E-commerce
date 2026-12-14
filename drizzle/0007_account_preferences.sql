ALTER TABLE "users" ADD COLUMN "offers_sms" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "news_email" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "news_sms" boolean DEFAULT true NOT NULL;