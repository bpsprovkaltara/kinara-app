"use client";

import { Pencil, Trash2, Loader2 } from "lucide-react";
import { StatusBadge } from "@/presentation/components/shared/status-badge";
import { Button } from "@/presentation/components/ui/button";
import { Card } from "@/presentation/components/ui/card";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/presentation/components/ui/tooltip";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/ui/table";

interface TaskTableViewProps {
  tasks: any[];
  rkAnggotaList: any[];
  isLoading: boolean;
  onEdit: (task: any) => void;
  onDelete: (task: any) => void;
}

export function TaskTableView({
  tasks,
  rkAnggotaList,
  isLoading,
  onEdit,
  onDelete,
}: TaskTableViewProps) {
  return (
    <Card>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Code</TableHead>
              <TableHead>Task Name</TableHead>
              <TableHead>RK Anggota</TableHead>
              <TableHead>Bobot</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Due Date</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin mx-auto text-navy-400" />
                </TableCell>
              </TableRow>
            ) : tasks.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="text-center py-8 text-navy-400"
                >
                  Tidak ada task ditemukan
                </TableCell>
              </TableRow>
            ) : (
              tasks.map((task: any) => {
                const rkAnggota = rkAnggotaList.find(
                  (rk: any) => rk.id === task.rkAnggotaId,
                );
                return (
                  <TableRow key={task.id}>
                    <TableCell className="font-mono text-sm">
                      {task.code}
                    </TableCell>
                    <TableCell>
                      <div>
                        <p className="font-medium">{task.name}</p>
                        {task.description && (
                          <p className="text-sm text-navy-400 line-clamp-1">
                            {task.description}
                          </p>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      {rkAnggota ? (
                        <div className="text-sm">
                          <p className="font-medium">{rkAnggota.code}</p>
                          <p className="text-navy-400 line-clamp-1">
                            {rkAnggota.name}
                          </p>
                        </div>
                      ) : (
                        <span className="text-navy-400">-</span>
                      )}
                    </TableCell>
                    <TableCell className="text-sm text-navy-500">
                      {task.bobot != null ? `${task.bobot}%` : "-"}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={task.status} />
                    </TableCell>
                    <TableCell className="text-sm text-navy-500">
                      {task.dueDate || "-"}
                    </TableCell>
                    <TableCell className="text-right">
                      <TooltipProvider delayDuration={300}>
                        <div className="flex items-center justify-end gap-1">
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => onEdit(task)}
                              >
                                <Pencil className="h-4 w-4 text-navy-400" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Edit</TooltipContent>
                          </Tooltip>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => onDelete(task)}
                              >
                                <Trash2 className="h-4 w-4 text-red-400" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Hapus</TooltipContent>
                          </Tooltip>
                        </div>
                      </TooltipProvider>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </Card>
  );
}
