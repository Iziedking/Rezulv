CREATE TABLE "challenges" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"category" text NOT NULL,
	"host_user_id" uuid NOT NULL,
	"host_address" text,
	"stake_luna" text DEFAULT '0' NOT NULL,
	"currency" text DEFAULT 'NIM' NOT NULL,
	"duration_days" integer NOT NULL,
	"target_checkins" integer NOT NULL,
	"payout_rule" text DEFAULT 'equal_split' NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "checkins" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"challenge_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"day_index" integer NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "onchain_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"tx_hash" text NOT NULL,
	"challenge_id" uuid,
	"from_address" text,
	"to_address" text,
	"value_luna" text,
	"memo" text,
	"block_number" integer,
	"network_id" integer,
	"raw" jsonb,
	"seen_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "participants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"challenge_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"joined_at" timestamp with time zone DEFAULT now() NOT NULL,
	"stake_status" text DEFAULT 'none' NOT NULL,
	"stake_memo" text,
	"stake_tx_hash" text,
	"stake_confirmed_at" timestamp with time zone,
	"checkin_count" integer DEFAULT 0 NOT NULL,
	"current_streak" integer DEFAULT 0 NOT NULL,
	"best_streak" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payouts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"challenge_id" uuid NOT NULL,
	"to_user_id" uuid NOT NULL,
	"to_address" text NOT NULL,
	"amount_luna" text NOT NULL,
	"memo" text NOT NULL,
	"tx_hash" text,
	"status" text DEFAULT 'owed' NOT NULL,
	"confirmed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"device_hash" text NOT NULL,
	"display_name" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wallets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"address" text NOT NULL,
	"public_key" text,
	"verified" boolean DEFAULT false NOT NULL,
	"verified_via" text,
	"bound_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "challenges" ADD CONSTRAINT "challenges_host_user_id_users_id_fk" FOREIGN KEY ("host_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "checkins" ADD CONSTRAINT "checkins_challenge_id_challenges_id_fk" FOREIGN KEY ("challenge_id") REFERENCES "public"."challenges"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "checkins" ADD CONSTRAINT "checkins_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "onchain_events" ADD CONSTRAINT "onchain_events_challenge_id_challenges_id_fk" FOREIGN KEY ("challenge_id") REFERENCES "public"."challenges"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "participants" ADD CONSTRAINT "participants_challenge_id_challenges_id_fk" FOREIGN KEY ("challenge_id") REFERENCES "public"."challenges"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "participants" ADD CONSTRAINT "participants_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payouts" ADD CONSTRAINT "payouts_challenge_id_challenges_id_fk" FOREIGN KEY ("challenge_id") REFERENCES "public"."challenges"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payouts" ADD CONSTRAINT "payouts_to_user_id_users_id_fk" FOREIGN KEY ("to_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wallets" ADD CONSTRAINT "wallets_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "challenges_slug_idx" ON "challenges" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "challenges_status_idx" ON "challenges" USING btree ("status");--> statement-breakpoint
CREATE INDEX "challenges_category_idx" ON "challenges" USING btree ("category");--> statement-breakpoint
CREATE UNIQUE INDEX "checkins_unique_day_idx" ON "checkins" USING btree ("challenge_id","user_id","day_index");--> statement-breakpoint
CREATE UNIQUE INDEX "onchain_events_kind_hash_idx" ON "onchain_events" USING btree ("kind","tx_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "participants_challenge_user_idx" ON "participants" USING btree ("challenge_id","user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "participants_stake_memo_idx" ON "participants" USING btree ("stake_memo");--> statement-breakpoint
CREATE INDEX "participants_challenge_idx" ON "participants" USING btree ("challenge_id");--> statement-breakpoint
CREATE UNIQUE INDEX "payouts_memo_idx" ON "payouts" USING btree ("memo");--> statement-breakpoint
CREATE INDEX "payouts_challenge_idx" ON "payouts" USING btree ("challenge_id");--> statement-breakpoint
CREATE UNIQUE INDEX "users_device_hash_idx" ON "users" USING btree ("device_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "wallets_user_address_idx" ON "wallets" USING btree ("user_id","address");--> statement-breakpoint
CREATE INDEX "wallets_address_idx" ON "wallets" USING btree ("address");