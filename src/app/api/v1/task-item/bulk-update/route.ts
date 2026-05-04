import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/infrastructure/database/prisma/client";
import { auth } from "@/infrastructure/auth/auth";
import { getPegawaiIdFromSession } from "@/shared/utils/check-authorization";
import { evaluateTaskItemAccessPolicy } from "@/application/policies/access-task-item-policy";
import { TaskItemStatusEnum } from "@/shared/validations/task-item.validation";
import { z } from "zod";

const BulkUpdateSchema = z.object({
  ids: z.array(z.string().uuid()).min(1, "At least one ID is required"),
  status: TaskItemStatusEnum.optional(),
  action: z.enum(["UPDATE_STATUS", "DELETE"]),
});

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) {
      return NextResponse.json({ error: "Pegawai not found in session" }, { status: 401 });
    }

    const body = await request.json();
    const validation = BulkUpdateSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "Validation failed", details: validation.error.errors },
        { status: 400 }
      );
    }

    const { ids, status, action } = validation.data;
    const userRole = session.user?.pegawai?.role;
    const isGlobalAdmin = userRole === "PPK" || userRole === "ADMIN_HR";

    if (!isGlobalAdmin) {
      for (const id of ids) {
        const decision = await evaluateTaskItemAccessPolicy(prisma, pegawaiId, id);
        if (!decision.allowed) {
          return NextResponse.json(
            { error: `Forbidden: You don't have access to task ${id}` },
            { status: 403 }
          );
        }
      }
    }

    if (action === "UPDATE_STATUS") {
      if (!status) {
        return NextResponse.json({ error: "Status is required for UPDATE_STATUS action" }, { status: 400 });
      }

      await prisma.taskItem.updateMany({
        where: { id: { in: ids } },
        data: { status, updatedAt: new Date() },
      });
    } else if (action === "DELETE") {
      await prisma.taskItem.updateMany({
        where: { id: { in: ids } },
        data: { deletedAt: new Date(), updatedAt: new Date() },
      });
    }

    return NextResponse.json({
      success: true,
      message: `Successfully processed ${ids.length} tasks`,
    });
  } catch (error) {
    console.error("Error in bulk update:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
