-- AlterTable
ALTER TABLE "Genre" ADD COLUMN "nameKm" TEXT;

-- Populate Khmer names for default seeded genres
UPDATE "Genre" SET "nameKm" = 'តន្ត្រីអាគូស្ទីក' WHERE "slug" = 'acoustic-folk' AND "nameKm" IS NULL;
UPDATE "Genre" SET "nameKm" = 'តន្ត្រីសម្រាកអារម្មណ៍' WHERE "slug" = 'ambient-bloom' AND "nameKm" IS NULL;
UPDATE "Genre" SET "nameKm" = 'ព្យាណូបុរាណ' WHERE "slug" = 'classical-piano' AND "nameKm" IS NULL;
UPDATE "Genre" SET "nameKm" = 'ឡូហ្វាយ សម្រាកកាយ' WHERE "slug" = 'lo-fi-chill' AND "nameKm" IS NULL;
UPDATE "Genre" SET "nameKm" = 'ស៊ីនវ៉េវ រ៉ូស' WHERE "slug" = 'synthwave-rose' AND "nameKm" IS NULL;
