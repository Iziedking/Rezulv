ALTER TABLE "users" ADD COLUMN "x_user_id" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "x_handle" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "x_name" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "x_avatar_url" text;--> statement-breakpoint
CREATE UNIQUE INDEX "users_x_user_id_idx" ON "users" USING btree ("x_user_id");