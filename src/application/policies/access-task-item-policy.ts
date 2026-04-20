import { PrismaClient } from "@prisma/client";
import { AccessDecision } from "@/application/policies/access-rk-anggota-policy";

export async function evaluateTaskItemAccessPolicy(
  prisma: PrismaClient,
  pegawaiId: string,
  taskItemId: string,
): Promise<AccessDecision> {
  const taskItem = await prisma.taskItem.findUnique({
    where: { id: taskItemId },
    select: {
      rkAnggota: {
        select: {
          pegawaiId: true,
          proyek: {
            select: {
              rkKetua: {
                select: {
                  tim: {
                    select: {
                      anggota: {
                        where: { pegawaiId, isKetua: true, deletedAt: null },
                        select: { id: true },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!taskItem) {
    return { allowed: false, reason: "Task item not found" };
  }

  const isOwner = taskItem.rkAnggota?.pegawaiId === pegawaiId;
  const isKetua = (taskItem.rkAnggota?.proyek?.rkKetua?.tim?.anggota.length ?? 0) > 0;

  return {
    allowed: isOwner || isKetua,
    reason: isOwner || isKetua ? undefined : "Forbidden",
    context: { isOwner, isKetua },
  };
}
