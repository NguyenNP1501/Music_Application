-- CreateTable
CREATE TABLE `User` (
    `user_id` INTEGER NOT NULL AUTO_INCREMENT,
    `full_name` VARCHAR(255) NOT NULL,
    `email` VARCHAR(255) NOT NULL,
    `password` VARCHAR(255) NOT NULL,
    `dateOfBirth` DATE NOT NULL,
    `avatar_url` VARCHAR(255) NOT NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `nickname` VARCHAR(255) NULL,
    `role` VARCHAR(20) NOT NULL DEFAULT 'user',
    UNIQUE INDEX `User_email_key`(`email`),
    PRIMARY KEY (`user_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Playlist` (
    `playlist_id` INTEGER NOT NULL AUTO_INCREMENT,
    `title` VARCHAR(255) NULL,
    `description` VARCHAR(255) NULL,
    `cover_image_url` VARCHAR(255) NULL,
    `visibility` VARCHAR(255) NOT NULL,
    `created_at` TIMESTAMP(0) NOT NULL,
    `updated_at` TIMESTAMP(0) NULL,
    `Useruser_id` INTEGER NOT NULL,

    PRIMARY KEY (`playlist_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Song` (
    `song_id` INTEGER NOT NULL AUTO_INCREMENT,
    `title` VARCHAR(255) NOT NULL,
    `release` DATE NOT NULL,
    `audio_url` VARCHAR(255) NOT NULL,
    `description` VARCHAR(255) NULL,
    `genre` VARCHAR(255) NOT NULL,
    `composer` VARCHAR(255) NOT NULL,
    `singer` VARCHAR(255) NOT NULL,
    `Albumalbum_id` INTEGER NULL,
    `Roomroom_id` INTEGER NULL,
    `Useruser_id` INTEGER NOT NULL,

    PRIMARY KEY (`song_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Album` (
    `album_id` INTEGER NOT NULL AUTO_INCREMENT,
    `title` VARCHAR(255) NOT NULL,
    `release` TIMESTAMP(0) NOT NULL,
    `cover_image_url` VARCHAR(255) NULL,
    `description` VARCHAR(255) NULL,
    `Useruser_id` INTEGER NOT NULL,

    PRIMARY KEY (`album_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Message` (
    `message_id` INTEGER NOT NULL AUTO_INCREMENT,
    `content` VARCHAR(255) NOT NULL,
    `created_at` TIMESTAMP(0) NOT NULL,
    `sender_id` INTEGER NOT NULL,
    `receiver_id` INTEGER NULL,
    `Roomroom_id` INTEGER NOT NULL,

    PRIMARY KEY (`message_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Playlist_Song` (
    `Playlistplaylist_id` INTEGER NOT NULL,
    `Songsong_id` INTEGER NOT NULL,
    `added_at` TIMESTAMP(0) NOT NULL,

    PRIMARY KEY (`Playlistplaylist_id`, `Songsong_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Room` (
    `room_id` INTEGER NOT NULL AUTO_INCREMENT,
    `room_name` VARCHAR(100) NOT NULL,
    `room_code` VARCHAR(100) NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `is_playing` BOOLEAN NOT NULL DEFAULT false,
    `position_seconds` DOUBLE NOT NULL DEFAULT 0,
    `playback_started_at` TIMESTAMP(3) NULL,
    `playback_version` INTEGER NOT NULL DEFAULT 0,
    `created_by` INTEGER NOT NULL,
    `songId` INTEGER NOT NULL,

    UNIQUE INDEX `Room_songId_key`(`songId`),
    PRIMARY KEY (`room_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `User_Room` (
    `Useruser_id` INTEGER NOT NULL,
    `Roomroom_id` INTEGER NOT NULL,
    `jointed_at` TIMESTAMP(0) NOT NULL,
    `role` VARCHAR(255) NULL,

    PRIMARY KEY (`Useruser_id`, `Roomroom_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Notification` (
    `notification_id` INTEGER NOT NULL AUTO_INCREMENT,
    `content` VARCHAR(255) NOT NULL,
    `created_at` TIMESTAMP(0) NOT NULL,
    `is_read` BOOLEAN NOT NULL,
    `Useruser_id` INTEGER NOT NULL,
    `Albumalbum_id` INTEGER NULL,
    `Songsong_id` INTEGER NULL,

    PRIMARY KEY (`notification_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Follow` (
    `follower_id` INTEGER NOT NULL,
    `following_id` INTEGER NOT NULL,
    `created_at` TIMESTAMP(0) NOT NULL,

    PRIMARY KEY (`follower_id`, `following_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Playlist` ADD CONSTRAINT `Playlist_Useruser_id_fkey` FOREIGN KEY (`Useruser_id`) REFERENCES `User`(`user_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Song` ADD CONSTRAINT `Song_Albumalbum_id_fkey` FOREIGN KEY (`Albumalbum_id`) REFERENCES `Album`(`album_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Song` ADD CONSTRAINT `Song_Useruser_id_fkey` FOREIGN KEY (`Useruser_id`) REFERENCES `User`(`user_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Album` ADD CONSTRAINT `Album_Useruser_id_fkey` FOREIGN KEY (`Useruser_id`) REFERENCES `User`(`user_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Message` ADD CONSTRAINT `Message_sender_id_fkey` FOREIGN KEY (`sender_id`) REFERENCES `User`(`user_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Message` ADD CONSTRAINT `Message_receiver_id_fkey` FOREIGN KEY (`receiver_id`) REFERENCES `User`(`user_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Message` ADD CONSTRAINT `Message_Roomroom_id_fkey` FOREIGN KEY (`Roomroom_id`) REFERENCES `Room`(`room_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Playlist_Song` ADD CONSTRAINT `Playlist_Song_Playlistplaylist_id_fkey` FOREIGN KEY (`Playlistplaylist_id`) REFERENCES `Playlist`(`playlist_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Playlist_Song` ADD CONSTRAINT `Playlist_Song_Songsong_id_fkey` FOREIGN KEY (`Songsong_id`) REFERENCES `Song`(`song_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Room` ADD CONSTRAINT `Room_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `User`(`user_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Room` ADD CONSTRAINT `Room_songId_fkey` FOREIGN KEY (`songId`) REFERENCES `Song`(`song_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `User_Room` ADD CONSTRAINT `User_Room_Useruser_id_fkey` FOREIGN KEY (`Useruser_id`) REFERENCES `User`(`user_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `User_Room` ADD CONSTRAINT `User_Room_Roomroom_id_fkey` FOREIGN KEY (`Roomroom_id`) REFERENCES `Room`(`room_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Notification` ADD CONSTRAINT `Notification_Useruser_id_fkey` FOREIGN KEY (`Useruser_id`) REFERENCES `User`(`user_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Notification` ADD CONSTRAINT `Notification_Albumalbum_id_fkey` FOREIGN KEY (`Albumalbum_id`) REFERENCES `Album`(`album_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Notification` ADD CONSTRAINT `Notification_Songsong_id_fkey` FOREIGN KEY (`Songsong_id`) REFERENCES `Song`(`song_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Follow` ADD CONSTRAINT `Follow_follower_id_fkey` FOREIGN KEY (`follower_id`) REFERENCES `User`(`user_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Follow` ADD CONSTRAINT `Follow_following_id_fkey` FOREIGN KEY (`following_id`) REFERENCES `User`(`user_id`) ON DELETE RESTRICT ON UPDATE CASCADE;
