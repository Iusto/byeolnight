-- Hibernate 버전에 따라 달라진 S3 키 컬럼명을 s3_key로 통일한다.
DROP PROCEDURE IF EXISTS migrate_file_s3_key_20261214;
DELIMITER //
CREATE PROCEDURE migrate_file_s3_key_20261214()
SQL SECURITY INVOKER
BEGIN
    DECLARE has_old, has_new BOOLEAN;

    SELECT COUNT(CASE WHEN COLUMN_NAME = 's3key' THEN 1 END),
           COUNT(CASE WHEN COLUMN_NAME = 's3_key' THEN 1 END)
      INTO has_old, has_new
      FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'file';

    IF has_old AND has_new THEN
        START TRANSACTION;
        -- 양쪽 키가 모두 비어 있는 행은 URL에서 키를 추측하지 않고 보존한다.
        UPDATE `file`
           SET `s3_key` = `s3key`
         WHERE OCTET_LENGTH(`s3key`) > 0
           AND (`s3_key` IS NULL OR OCTET_LENGTH(`s3_key`) = 0);

        -- S3 키는 대소문자와 끝 공백까지 바이트 단위로 일치해야 한다.
        IF EXISTS (
            SELECT 1 FROM `file`
             WHERE OCTET_LENGTH(`s3key`) > 0
               AND NOT (CAST(`s3key` AS BINARY) <=> CAST(`s3_key` AS BINARY))
        ) THEN
            ROLLBACK;
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'file.s3key and file.s3_key differ after copy';
        END IF;
        COMMIT;

        ALTER TABLE `file` DROP COLUMN `s3key`;
    ELSEIF has_old THEN
        ALTER TABLE `file` RENAME COLUMN `s3key` TO `s3_key`;
    END IF;
END//
DELIMITER ;
CALL migrate_file_s3_key_20261214();
DROP PROCEDURE migrate_file_s3_key_20261214;
