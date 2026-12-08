CREATE TABLE `abdm_events` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`patient_id` varchar(36),
	`consult_id` varchar(36),
	`kind` varchar(40) NOT NULL,
	`payload_json` longtext NOT NULL,
	`status` varchar(24) NOT NULL DEFAULT 'simulated_ok',
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `abdm_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `access_log` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`user_id` varchar(36),
	`patient_id` varchar(36) NOT NULL,
	`action` varchar(64) NOT NULL,
	`ip` varchar(64),
	`at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `access_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `audit_log` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36),
	`user_id` varchar(36),
	`action` varchar(64) NOT NULL,
	`entity_type` varchar(48) NOT NULL,
	`entity_id` varchar(36),
	`meta_json` text,
	`ip` varchar(64),
	`at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `audit_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `clinicians` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`display_name` varchar(160) NOT NULL,
	`profession` varchar(32) NOT NULL,
	`qualifications` varchar(160) NOT NULL,
	`council` varchar(160) NOT NULL,
	`registration_no` varchar(80) NOT NULL,
	`hpr_id` varchar(64),
	`emergency_phone` varchar(32),
	`signature_svg` text,
	`can_prescribe` boolean NOT NULL DEFAULT false,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `clinicians_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `consents` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`patient_id` varchar(36) NOT NULL,
	`consult_id` varchar(36),
	`type` varchar(24) NOT NULL,
	`language` varchar(10) NOT NULL,
	`text_version` varchar(32) NOT NULL DEFAULT 'v1.0',
	`method` varchar(40) NOT NULL,
	`token_hash` varchar(64),
	`given` boolean,
	`given_at` timestamp,
	`withdrawn_at` timestamp,
	`witnessed_by` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `consents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `consults` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`patient_id` varchar(36) NOT NULL,
	`clinician_id` varchar(36) NOT NULL,
	`template_id` varchar(36),
	`status` varchar(24) NOT NULL DEFAULT 'waiting',
	`mode` varchar(24) NOT NULL DEFAULT 'ambient',
	`chief_reason` varchar(240),
	`queue_order` int NOT NULL DEFAULT 0,
	`languages_heard_json` text,
	`checked_in_at` timestamp NOT NULL DEFAULT (now()),
	`started_at` timestamp,
	`ended_at` timestamp,
	`signed_at` timestamp,
	`documentation_seconds` int,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `consults_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `data_requests` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`patient_id` varchar(36) NOT NULL,
	`requested_by` varchar(36) NOT NULL,
	`type` varchar(24) NOT NULL,
	`status` varchar(24) NOT NULL DEFAULT 'completed',
	`notes` text,
	`due_at` timestamp NOT NULL,
	`completed_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `data_requests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `dental_charts` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`patient_id` varchar(36) NOT NULL,
	`consult_id` varchar(36) NOT NULL,
	`teeth_enc` longtext NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `dental_charts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `documents_rendered` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`consult_id` varchar(36) NOT NULL,
	`kind` varchar(32) NOT NULL,
	`format` varchar(8) NOT NULL,
	`version` int NOT NULL DEFAULT 1,
	`is_draft` boolean NOT NULL DEFAULT false,
	`pdf_path` text NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `documents_rendered_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `exercise_plans` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`consult_id` varchar(36) NOT NULL,
	`version` int NOT NULL DEFAULT 1,
	`status` varchar(16) NOT NULL DEFAULT 'draft',
	`items_enc` longtext NOT NULL,
	`advice_enc` text,
	`signed_by` varchar(36),
	`signed_at` timestamp,
	`amend_reason` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `exercise_plans_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `follow_ups` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`patient_id` varchar(36) NOT NULL,
	`consult_id` varchar(36) NOT NULL,
	`due_on` varchar(16) NOT NULL,
	`reason` varchar(240) NOT NULL,
	`status` varchar(24) NOT NULL DEFAULT 'scheduled',
	`reminded_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `follow_ups_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `formulary` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36),
	`generic_name` varchar(160) NOT NULL,
	`forms_strengths_json` text NOT NULL,
	`brand_aliases_json` text NOT NULL,
	`drug_class` varchar(80) NOT NULL,
	`is_sample` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `formulary_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `instructions` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`consult_id` varchar(36) NOT NULL,
	`version` int NOT NULL DEFAULT 1,
	`status` varchar(16) NOT NULL DEFAULT 'draft',
	`language` varchar(10) NOT NULL DEFAULT 'en',
	`blocks_enc` longtext NOT NULL,
	`signed_by` varchar(36),
	`signed_at` timestamp,
	`amend_reason` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `instructions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `integrations` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`provider` varchar(32) NOT NULL,
	`mode` varchar(24) NOT NULL DEFAULT 'simulated',
	`enabled` boolean NOT NULL DEFAULT true,
	`config_json` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `integrations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `invites` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`email` varchar(320) NOT NULL,
	`role` varchar(32) NOT NULL,
	`token_hash` varchar(64) NOT NULL,
	`invited_by` varchar(36) NOT NULL,
	`expires_at` timestamp NOT NULL,
	`used_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `invites_id` PRIMARY KEY(`id`),
	CONSTRAINT `invites_token_uq` UNIQUE(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `job_runs` (
	`id` varchar(36) NOT NULL,
	`job_name` varchar(64) NOT NULL,
	`status` varchar(24) NOT NULL,
	`processed_count` int NOT NULL DEFAULT 0,
	`summary` text,
	`started_at` timestamp NOT NULL DEFAULT (now()),
	`finished_at` timestamp,
	CONSTRAINT `job_runs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `lexicon_entries` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36),
	`term` varchar(160) NOT NULL,
	`language` varchar(10) NOT NULL,
	`script` varchar(24) NOT NULL DEFAULT 'native',
	`variants_json` text NOT NULL,
	`canonical` varchar(160) NOT NULL,
	`category` varchar(40) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `lexicon_entries_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `memberships` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`role` varchar(32) NOT NULL,
	`status` varchar(24) NOT NULL DEFAULT 'active',
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `memberships_id` PRIMARY KEY(`id`),
	CONSTRAINT `memberships_org_user_uq` UNIQUE(`org_id`,`user_id`)
);
--> statement-breakpoint
CREATE TABLE `notes` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`consult_id` varchar(36) NOT NULL,
	`version` int NOT NULL DEFAULT 1,
	`status` varchar(16) NOT NULL DEFAULT 'draft',
	`sections_enc` longtext NOT NULL,
	`edit_count` int NOT NULL DEFAULT 0,
	`signed_by` varchar(36),
	`signed_at` timestamp,
	`amend_reason` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `notes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `notifications` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`title` varchar(160) NOT NULL,
	`body` text NOT NULL,
	`href` varchar(240),
	`read_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `notifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `organizations` (
	`id` varchar(36) NOT NULL,
	`name` varchar(180) NOT NULL,
	`specialty` varchar(32) NOT NULL,
	`address` text NOT NULL,
	`pin_code` varchar(16) NOT NULL,
	`phone` varchar(32) NOT NULL,
	`logo_url` text,
	`letterhead_json` text,
	`hfr_id` varchar(64),
	`languages_json` text NOT NULL,
	`consent_texts_json` longtext,
	`audio_retention_days` int NOT NULL DEFAULT 7,
	`is_demo` boolean NOT NULL DEFAULT false,
	`onboarding_completed` boolean NOT NULL DEFAULT true,
	`wrapped_dek` text NOT NULL,
	`key_version` int NOT NULL DEFAULT 1,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `organizations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `outbox` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36),
	`channel` varchar(24) NOT NULL,
	`recipient_masked` varchar(120) NOT NULL,
	`subject` varchar(200),
	`body_preview` text NOT NULL,
	`link_url` text,
	`status` varchar(24) NOT NULL DEFAULT 'simulated_sent',
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `outbox_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `password_resets` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`token_hash` varchar(64) NOT NULL,
	`expires_at` timestamp NOT NULL,
	`used_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `password_resets_id` PRIMARY KEY(`id`),
	CONSTRAINT `password_resets_token_uq` UNIQUE(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `patient_links` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`patient_id` varchar(36) NOT NULL,
	`consult_id` varchar(36) NOT NULL,
	`token_hash` varchar(64) NOT NULL,
	`demo_plain_token` varchar(96),
	`expires_at` timestamp NOT NULL,
	`revoked_at` timestamp,
	`views` int NOT NULL DEFAULT 0,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `patient_links_id` PRIMARY KEY(`id`),
	CONSTRAINT `patient_links_token_uq` UNIQUE(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `patients` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`patient_code` varchar(32) NOT NULL,
	`name_enc` text NOT NULL,
	`phone_enc` text NOT NULL,
	`phone_hash` varchar(64) NOT NULL,
	`phone_last4` varchar(4) NOT NULL,
	`age_enc` text NOT NULL,
	`sex` varchar(16) NOT NULL,
	`preferred_language` varchar(10) NOT NULL DEFAULT 'en',
	`address_enc` text,
	`abha_number_enc` text,
	`allergies_enc` longtext,
	`conditions_noted_enc` longtext,
	`deleted_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `patients_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `photos` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`patient_id` varchar(36) NOT NULL,
	`consult_id` varchar(36) NOT NULL,
	`body_site` varchar(80) NOT NULL,
	`caption_enc` text,
	`file_path` text NOT NULL,
	`mime_type` varchar(64) NOT NULL DEFAULT 'image/svg+xml',
	`consent_id` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `photos_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `phrase_library` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36),
	`phrase_key` varchar(80) NOT NULL,
	`category` varchar(32) NOT NULL DEFAULT 'advice',
	`language` varchar(10) NOT NULL,
	`text` text NOT NULL,
	`english_ref` text NOT NULL,
	`reviewed` boolean NOT NULL DEFAULT false,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `phrase_library_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `prescriptions` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`consult_id` varchar(36) NOT NULL,
	`version` int NOT NULL DEFAULT 1,
	`status` varchar(16) NOT NULL DEFAULT 'draft',
	`items_enc` longtext NOT NULL,
	`advice_enc` text,
	`allergy_overrides_enc` text,
	`signed_by` varchar(36),
	`signed_at` timestamp,
	`amend_reason` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `prescriptions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `recordings` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`consult_id` varchar(36) NOT NULL,
	`audio_path` text,
	`chunk_count` int NOT NULL DEFAULT 0,
	`seconds` int NOT NULL DEFAULT 0,
	`deleted_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `recordings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `rx_sets` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`clinician_id` varchar(36) NOT NULL,
	`name` varchar(160) NOT NULL,
	`items_json` longtext NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `rx_sets_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`active_org_id` varchar(36),
	`token_hash` varchar(64) NOT NULL,
	`ip` varchar(64),
	`user_agent` varchar(255),
	`last_active_at` timestamp NOT NULL DEFAULT (now()),
	`expires_at` timestamp NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `sessions_id` PRIMARY KEY(`id`),
	CONSTRAINT `sessions_token_hash_uq` UNIQUE(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `templates` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36),
	`name` varchar(160) NOT NULL,
	`specialty` varchar(32) NOT NULL,
	`sections_json` longtext NOT NULL,
	`quick_picks_json` longtext NOT NULL,
	`default_advice_json` text,
	`is_default` boolean NOT NULL DEFAULT false,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `templates_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `transcript_segments` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`consult_id` varchar(36) NOT NULL,
	`idx` int NOT NULL,
	`start_ms` int NOT NULL DEFAULT 0,
	`end_ms` int NOT NULL DEFAULT 0,
	`speaker` varchar(24) NOT NULL,
	`language` varchar(10) NOT NULL DEFAULT 'en',
	`text_enc` text NOT NULL,
	`source` varchar(24) NOT NULL DEFAULT 'speech',
	`revision` int NOT NULL DEFAULT 1,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `transcript_segments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `usage_events` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`kind` varchar(40) NOT NULL,
	`language` varchar(10),
	`metric_value` int NOT NULL DEFAULT 1,
	`occurred_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `usage_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` varchar(36) NOT NULL,
	`email` varchar(320) NOT NULL,
	`name` varchar(160) NOT NULL,
	`password_hash` varchar(255) NOT NULL,
	`platform_role` varchar(32) NOT NULL DEFAULT 'user',
	`locale` varchar(10) NOT NULL DEFAULT 'en',
	`theme` varchar(16) NOT NULL DEFAULT 'light',
	`failed_logins` int NOT NULL DEFAULT 0,
	`locked_until` timestamp,
	`last_signed_in` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_email_uq` UNIQUE(`email`)
);
--> statement-breakpoint
CREATE INDEX `abdm_org_idx` ON `abdm_events` (`org_id`);--> statement-breakpoint
CREATE INDEX `access_org_idx` ON `access_log` (`org_id`);--> statement-breakpoint
CREATE INDEX `audit_org_idx` ON `audit_log` (`org_id`);--> statement-breakpoint
CREATE INDEX `clinicians_org_idx` ON `clinicians` (`org_id`);--> statement-breakpoint
CREATE INDEX `clinicians_user_idx` ON `clinicians` (`user_id`);--> statement-breakpoint
CREATE INDEX `consents_org_idx` ON `consents` (`org_id`);--> statement-breakpoint
CREATE INDEX `consents_consult_idx` ON `consents` (`consult_id`);--> statement-breakpoint
CREATE INDEX `consents_token_idx` ON `consents` (`token_hash`);--> statement-breakpoint
CREATE INDEX `consults_org_idx` ON `consults` (`org_id`);--> statement-breakpoint
CREATE INDEX `consults_org_status_idx` ON `consults` (`org_id`,`status`);--> statement-breakpoint
CREATE INDEX `consults_patient_idx` ON `consults` (`patient_id`);--> statement-breakpoint
CREATE INDEX `data_req_org_idx` ON `data_requests` (`org_id`);--> statement-breakpoint
CREATE INDEX `dental_org_consult_idx` ON `dental_charts` (`org_id`,`consult_id`);--> statement-breakpoint
CREATE INDEX `docs_org_consult_idx` ON `documents_rendered` (`org_id`,`consult_id`);--> statement-breakpoint
CREATE INDEX `ex_org_consult_idx` ON `exercise_plans` (`org_id`,`consult_id`);--> statement-breakpoint
CREATE INDEX `followups_org_due_idx` ON `follow_ups` (`org_id`,`due_on`);--> statement-breakpoint
CREATE INDEX `formulary_org_idx` ON `formulary` (`org_id`);--> statement-breakpoint
CREATE INDEX `inst_org_consult_idx` ON `instructions` (`org_id`,`consult_id`);--> statement-breakpoint
CREATE INDEX `integrations_org_idx` ON `integrations` (`org_id`);--> statement-breakpoint
CREATE INDEX `invites_org_idx` ON `invites` (`org_id`);--> statement-breakpoint
CREATE INDEX `lexicon_org_lang_idx` ON `lexicon_entries` (`org_id`,`language`);--> statement-breakpoint
CREATE INDEX `memberships_org_idx` ON `memberships` (`org_id`);--> statement-breakpoint
CREATE INDEX `memberships_user_idx` ON `memberships` (`user_id`);--> statement-breakpoint
CREATE INDEX `notes_org_consult_idx` ON `notes` (`org_id`,`consult_id`);--> statement-breakpoint
CREATE INDEX `notif_org_user_idx` ON `notifications` (`org_id`,`user_id`);--> statement-breakpoint
CREATE INDEX `outbox_org_idx` ON `outbox` (`org_id`);--> statement-breakpoint
CREATE INDEX `patient_links_org_idx` ON `patient_links` (`org_id`);--> statement-breakpoint
CREATE INDEX `patients_org_idx` ON `patients` (`org_id`);--> statement-breakpoint
CREATE INDEX `patients_org_phone_hash_idx` ON `patients` (`org_id`,`phone_hash`);--> statement-breakpoint
CREATE INDEX `photos_org_consult_idx` ON `photos` (`org_id`,`consult_id`);--> statement-breakpoint
CREATE INDEX `phrases_key_lang_idx` ON `phrase_library` (`phrase_key`,`language`);--> statement-breakpoint
CREATE INDEX `rx_org_consult_idx` ON `prescriptions` (`org_id`,`consult_id`);--> statement-breakpoint
CREATE INDEX `recordings_org_idx` ON `recordings` (`org_id`);--> statement-breakpoint
CREATE INDEX `recordings_consult_idx` ON `recordings` (`consult_id`);--> statement-breakpoint
CREATE INDEX `rx_sets_org_clin_idx` ON `rx_sets` (`org_id`,`clinician_id`);--> statement-breakpoint
CREATE INDEX `sessions_user_idx` ON `sessions` (`user_id`);--> statement-breakpoint
CREATE INDEX `templates_org_spec_idx` ON `templates` (`org_id`,`specialty`);--> statement-breakpoint
CREATE INDEX `transcript_org_consult_idx` ON `transcript_segments` (`org_id`,`consult_id`);--> statement-breakpoint
CREATE INDEX `usage_org_idx` ON `usage_events` (`org_id`);