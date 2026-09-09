-- CreateTable
CREATE TABLE "Notification" (
    "id" SERIAL NOT NULL,
    "meterId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Notification_meterId_idx" ON "Notification"("meterId");

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_meterId_fkey" FOREIGN KEY ("meterId") REFERENCES "Meter"("id") ON DELETE CASCADE ON UPDATE CASCADE;
