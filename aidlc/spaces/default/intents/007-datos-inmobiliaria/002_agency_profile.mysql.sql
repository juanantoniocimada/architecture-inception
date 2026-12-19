-- Volcado MySQL generado desde SQLite (no commitear).
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE IF NOT EXISTS `agency_profile` (
  `id` BIGINT AUTO_INCREMENT NOT NULL,
  `name` LONGTEXT NOT NULL,
  `street_address` LONGTEXT NOT NULL,
  `postal_code` LONGTEXT NOT NULL,
  `locality` LONGTEXT NOT NULL,
  `province` LONGTEXT NOT NULL,
  `phone` LONGTEXT NOT NULL,
  `email` LONGTEXT NOT NULL,
  `opening_hours` LONGTEXT NOT NULL,
  `updated_at` LONGTEXT NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO `agency_profile` (`id`, `name`, `street_address`, `postal_code`, `locality`, `province`, `phone`, `email`, `opening_hours`, `updated_at`) VALUES
(1, 'Ideal Casa', 'Calle Ejemplo, 1', '29400', 'Ronda', 'Málaga', '952 000 000', 'hola@ideal-casa.es', 'Lunes a viernes, 10:00–13:30 y 17:00–20:00', '2026-12-13 15:03:10');

CREATE TABLE IF NOT EXISTS `schema_migrations` (
  `version` VARCHAR(191) NOT NULL,
  `applied_at` LONGTEXT NOT NULL,
  PRIMARY KEY (`version`),
  UNIQUE KEY `sqlite_autoindex_schema_migrations_1` (`version`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO `schema_migrations` (`version`, `applied_at`) VALUES
('002_agency_profile', '2026-12-13 15:03:10');

SET FOREIGN_KEY_CHECKS = 1;