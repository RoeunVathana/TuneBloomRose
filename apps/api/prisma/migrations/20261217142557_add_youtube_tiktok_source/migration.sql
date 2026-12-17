-- CreateEnum
CREATE TYPE "SongSourceType" AS ENUM ('UPLOAD', 'YOUTUBE', 'TIKTOK');

-- AlterTable
ALTER TABLE "Song" ADD COLUMN     "externalCoverUrl" TEXT,
ADD COLUMN     "externalId" TEXT,
ADD COLUMN     "externalUrl" TEXT,
ADD COLUMN     "sourceType" "SongSourceType" NOT NULL DEFAULT 'UPLOAD',
ALTER COLUMN "audioKey" DROP NOT NULL;
