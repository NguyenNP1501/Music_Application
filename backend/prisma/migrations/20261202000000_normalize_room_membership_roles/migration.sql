UPDATE `User_Room` AS membership
INNER JOIN `Room` AS room
  ON room.`room_id` = membership.`Roomroom_id`
SET membership.`role` = CASE
  WHEN membership.`Useruser_id` = room.`created_by` THEN 'host'
  ELSE 'member'
END;

ALTER TABLE `User_Room`
  MODIFY `role` VARCHAR(255) NOT NULL DEFAULT 'member';
