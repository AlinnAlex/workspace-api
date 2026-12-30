-- AlterTable
ALTER TABLE "organizations" ADD COLUMN     "description" VARCHAR(255),
ADD COLUMN     "timezone" VARCHAR(64) NOT NULL DEFAULT 'UTC';
