CREATE TABLE "employees" (
	"id" text PRIMARY KEY NOT NULL,
	"first_name" text NOT NULL,
	"last_name" text NOT NULL,
	"email" text NOT NULL,
	"department" text NOT NULL,
	"title" text NOT NULL,
	"level" text NOT NULL,
	"location" text NOT NULL,
	"status" text NOT NULL,
	"salary" integer NOT NULL,
	"hire_date" date NOT NULL,
	"rating" numeric(2, 1) NOT NULL,
	"manager_id" text,
	"search" text GENERATED ALWAYS AS (lower(id || ' ' || first_name || ' ' || last_name || ' ' || email || ' ' || title)) STORED NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "employees_email_unique" UNIQUE("email"),
	CONSTRAINT "employees_status_chk" CHECK ("employees"."status" in ('active', 'on_leave', 'probation', 'terminated')),
	CONSTRAINT "employees_level_chk" CHECK ("employees"."level" in ('L1', 'L2', 'L3', 'L4', 'L5', 'L6', 'L7')),
	CONSTRAINT "employees_salary_chk" CHECK ("employees"."salary" >= 0),
	CONSTRAINT "employees_rating_chk" CHECK ("employees"."rating" between 1 and 5)
);
--> statement-breakpoint
CREATE TABLE "performance_reviews" (
	"employee_id" text NOT NULL,
	"year" smallint NOT NULL,
	"rating" numeric(2, 1) NOT NULL,
	"summary" text NOT NULL,
	CONSTRAINT "performance_reviews_employee_id_year_pk" PRIMARY KEY("employee_id","year"),
	CONSTRAINT "reviews_rating_chk" CHECK ("performance_reviews"."rating" between 1 and 5)
);
--> statement-breakpoint
ALTER TABLE "employees" ADD CONSTRAINT "employees_manager_id_employees_id_fk" FOREIGN KEY ("manager_id") REFERENCES "public"."employees"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "performance_reviews" ADD CONSTRAINT "performance_reviews_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "employees_department_idx" ON "employees" USING btree ("department");--> statement-breakpoint
CREATE INDEX "employees_status_idx" ON "employees" USING btree ("status");--> statement-breakpoint
CREATE INDEX "employees_location_idx" ON "employees" USING btree ("location");--> statement-breakpoint
CREATE INDEX "employees_level_idx" ON "employees" USING btree ("level");--> statement-breakpoint
CREATE INDEX "employees_salary_idx" ON "employees" USING btree ("salary");--> statement-breakpoint
CREATE INDEX "employees_hire_date_idx" ON "employees" USING btree ("hire_date");--> statement-breakpoint
CREATE INDEX "employees_name_idx" ON "employees" USING btree ("last_name","first_name","id");--> statement-breakpoint
CREATE INDEX "employees_manager_idx" ON "employees" USING btree ("manager_id");--> statement-breakpoint
CREATE INDEX "employees_search_trgm_idx" ON "employees" USING gin ("search" gin_trgm_ops);