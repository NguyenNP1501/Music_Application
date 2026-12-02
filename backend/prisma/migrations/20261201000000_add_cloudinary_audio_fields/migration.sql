ALTER TABLE `song`
    MODIFY `audio_url` VARCHAR(1000) NOT NULL,
    ADD COLUMN `audio_public_id` VARCHAR(255) NULL;
