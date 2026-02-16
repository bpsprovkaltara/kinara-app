"use client";

import { useState, useMemo, useCallback } from "react";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Loader2,
  ListTodo,
  Clock,
  CheckCircle2,
  AlertCircle,
  List,
  Columns3,
  Calendar,
  GanttChart,
} from "lucide-react";
import { useSession } from "next-auth/react";
import { AppShell } from "@/presentation/components/layout/app-shell";
import { StatCard } from "@/presentation/components/shared/stat-card";
import { Button } from "@/presentation/components/ui/button";
import { Card } from "@/presentation/components/ui/card";
import { Input } from "@/presentation/components/ui/input";
import { Label } from "@/presentation/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/presentation/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/presentation/components/ui/tooltip";
import {
  useTaskItemList,
  useCreateTaskItem,
  useUpdateTaskItem,
  useDeleteTaskItem,
} from "@/presentation/hooks/use-task-item";
import { useRKAnggotaList } from "@/presentation/hooks/use-rk-anggota";

import { TaskTableView } from "@/presentation/components/task/task-table-view";
import { TaskKanbanView } from "@/presentation/components/task/task-kanban-view";
import { TaskCalendarView } from "@/presentation/components/task/task-calendar-view";
import { TaskGanttView } from "@/presentation/components/task/task-gantt-view";
import { Textarea } from "@/presentation/components/ui/textarea";

const initialFormState = {
  rkAnggotaId: "",
  code: "",
  name: "",
  description: "",
  status: "TODO" as const,
  bobot: "",
  startDate: "",
  dueDate: "",
};

type TaskStatus = "TODO" | "IN_PROGRESS" | "DONE" | "BLOCKED";
type ViewMode = "table" | "kanban" | "calendar" | "gantt";

const statusOptions: { value: TaskStatus; label: string }[] = [
  { value: "TODO", label: "Todo" },
  { value: "IN_PROGRESS", label: "In Progress" },
  { value: "DONE", label: "Done" },
  { value: "BLOCKED", label: "Blocked" },
];

const viewModes: { value: ViewMode; label: string; icon: typeof List }[] = [
  { value: "table", label: "Table", icon: List },
  { value: "kanban", label: "Board", icon: Columns3 },
  { value: "calendar", label: "Calendar", icon: Calendar },
  { value: "gantt", label: "Gantt", icon: GanttChart },
];

export default function TaskPage() {
  const { data: session } = useSession();
  const pegawaiId = session?.user?.pegawai?.id;

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [rkAnggotaFilter, setRkAnggotaFilter] = useState<string>("all");
  const [activeView, setActiveView] = useState<ViewMode>("table");
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<any>(null);
  const [form, setForm] = useState(initialFormState);
  const [formError, setFormError] = useState("");

  // Fetch data
  const filters: Record<string, string> = {};
  if (rkAnggotaFilter !== "all") filters.rkAnggotaId = rkAnggotaFilter;
  if (statusFilter !== "all") filters.status = statusFilter;

  const { data: taskListData, isLoading } = useTaskItemList(filters);
  const { data: rkAnggotaListData } = useRKAnggotaList({});
  const createMutation = useCreateTaskItem();
  const updateMutation = useUpdateTaskItem();
  const deleteMutation = useDeleteTaskItem();

  const taskList = taskListData?.data || [];
  const rkAnggotaList = rkAnggotaListData?.data || [];
  const totalTasks = taskListData?.total || 0;

  // Client-side search
  const filteredTasks = useMemo(() => {
    if (!searchQuery) return taskList;
    const query = searchQuery.toLowerCase();
    return taskList.filter(
      (task: any) =>
        task.name.toLowerCase().includes(query) ||
        task.code.toLowerCase().includes(query) ||
        task.description?.toLowerCase().includes(query),
    );
  }, [taskList, searchQuery]);

  // Stats
  const stats = useMemo(() => {
    const all = taskList;
    return {
      total: all.length,
      inProgress: all.filter((t: any) => t.status === "IN_PROGRESS").length,
      completed: all.filter((t: any) => t.status === "DONE").length,
      blocked: all.filter((t: any) => t.status === "BLOCKED").length,
    };
  }, [taskList]);

  const handleViewTabKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      const currentIndex = viewModes.findIndex((m) => m.value === activeView);
      let nextIndex = -1;

      if (e.key === "ArrowRight") {
        nextIndex = (currentIndex + 1) % viewModes.length;
      } else if (e.key === "ArrowLeft") {
        nextIndex = (currentIndex - 1 + viewModes.length) % viewModes.length;
      } else if (e.key === "Home") {
        nextIndex = 0;
      } else if (e.key === "End") {
        nextIndex = viewModes.length - 1;
      }

      if (nextIndex >= 0) {
        e.preventDefault();
        setActiveView(viewModes[nextIndex].value);
        const buttons =
          e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]');
        buttons[nextIndex]?.focus();
      }
    },
    [activeView],
  );

  function handleFormChange(field: string, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFormError("");
  }

  function handleCreate() {
    setForm(initialFormState);
    setFormError("");
    setCreateOpen(true);
  }

  function handleEdit(task: any) {
    setSelectedTask(task);
    setForm({
      rkAnggotaId: task.rkAnggotaId || "",
      code: task.code || "",
      name: task.name || "",
      description: task.description || "",
      status: task.status || "TODO",
      bobot: task.bobot?.toString() || "",
      startDate: task.startDate || "",
      dueDate: task.dueDate || "",
    });
    setFormError("");
    setEditOpen(true);
  }

  function handleDelete(task: any) {
    setSelectedTask(task);
    setDeleteOpen(true);
  }

  async function submitCreate() {
    if (!form.rkAnggotaId || !form.code || !form.name) {
      setFormError("RK Anggota, Code, dan Name harus diisi");
      return;
    }

    try {
      await createMutation.mutateAsync({
        ...form,
        bobot: form.bobot ? Number(form.bobot) : undefined,
      });
      setCreateOpen(false);
      setForm(initialFormState);
    } catch (error: any) {
      setFormError(error.message || "Failed to create task");
    }
  }

  async function submitEdit() {
    if (!form.code || !form.name) {
      setFormError("Code dan Name harus diisi");
      return;
    }

    try {
      await updateMutation.mutateAsync({
        id: selectedTask.id,
        ...form,
        bobot: form.bobot ? Number(form.bobot) : undefined,
      });
      setEditOpen(false);
      setSelectedTask(null);
    } catch (error: any) {
      setFormError(error.message || "Failed to update task");
    }
  }

  async function submitDelete() {
    try {
      await deleteMutation.mutateAsync(selectedTask.id);
      setDeleteOpen(false);
      setSelectedTask(null);
    } catch (error: any) {
      setFormError(error.message || "Failed to delete task");
    }
  }

  const isSubmitting =
    createMutation.isPending ||
    updateMutation.isPending ||
    deleteMutation.isPending;

  return (
    <AppShell title="Task Saya" description="Kelola task pekerjaan Anda">
      <div className="space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Total Tasks"
            value={stats.total}
            icon={ListTodo}
            iconColor="text-navy-500"
            iconBgColor="bg-navy-50"
          />
          <StatCard
            title="In Progress"
            value={stats.inProgress}
            icon={Clock}
            iconColor="text-blue-500"
            iconBgColor="bg-blue-50"
          />
          <StatCard
            title="Completed"
            value={stats.completed}
            icon={CheckCircle2}
            iconColor="text-emerald-500"
            iconBgColor="bg-emerald-50"
          />
          <StatCard
            title="Blocked"
            value={stats.blocked}
            icon={AlertCircle}
            iconColor="text-red-500"
            iconBgColor="bg-red-50"
          />
        </div>

        {/* Toolbar */}
        <Card
          className="overflow-hidden"
          role="toolbar"
          aria-label="Toolbar task"
        >
          {/* View mode tabs */}
          <div
            className="flex items-center gap-1 px-5 pt-4 pb-0"
            role="tablist"
            aria-label="Tampilan task"
            onKeyDown={handleViewTabKeyDown}
          >
            <TooltipProvider delayDuration={300}>
              {viewModes.map((mode) => {
                const Icon = mode.icon;
                const isActive = activeView === mode.value;
                return (
                  <Tooltip key={mode.value}>
                    <TooltipTrigger asChild>
                      <button
                        role="tab"
                        aria-selected={isActive}
                        tabIndex={isActive ? 0 : -1}
                        onClick={() => setActiveView(mode.value)}
                        className={`relative flex items-center gap-1.5 px-3 py-2.5 text-sm font-medium transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500 focus-visible:ring-offset-1 rounded-t-md ${
                          isActive
                            ? "text-navy-900"
                            : "text-navy-400 hover:text-navy-600"
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        <span className="hidden sm:inline">{mode.label}</span>
                        {isActive && (
                          <span className="absolute bottom-0 left-2 right-2 h-0.5 bg-navy-800 rounded-full" />
                        )}
                      </button>
                    </TooltipTrigger>
                    <TooltipContent className="sm:hidden">
                      {mode.label}
                    </TooltipContent>
                  </Tooltip>
                );
              })}
            </TooltipProvider>
          </div>

          {/* Separator */}
          <div className="border-t border-warm-200" />

          {/* Search + Filters + Action */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 px-5 py-3">
            <div className="relative w-full sm:w-[220px] shrink-0">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-navy-400" />
              <Input
                placeholder="Cari task..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-9"
                aria-label="Cari task"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <Select
                value={rkAnggotaFilter}
                onValueChange={setRkAnggotaFilter}
              >
                <SelectTrigger className="w-full sm:w-[180px] h-9">
                  <SelectValue placeholder="Semua RK Anggota" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua RK Anggota</SelectItem>
                  {rkAnggotaList.map((rk: any) => (
                    <SelectItem key={rk.id} value={rk.id}>
                      {rk.code} - {rk.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full sm:w-[150px] h-9">
                  <SelectValue placeholder="Semua Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Status</SelectItem>
                  {statusOptions.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select defaultValue="2025">
                <SelectTrigger className="w-full sm:w-[120px] h-9">
                  <SelectValue placeholder="Periode" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="2025">2025</SelectItem>
                  <SelectItem value="2024">2024</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button
              onClick={handleCreate}
              size="sm"
              className="whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4 mr-1.5" />
              Tambah Task
            </Button>
          </div>
        </Card>

        {/* Views */}
        {activeView === "table" && (
          <TaskTableView
            tasks={filteredTasks}
            rkAnggotaList={rkAnggotaList}
            isLoading={isLoading}
            onEdit={handleEdit}
            onDelete={handleDelete}
          />
        )}

        {activeView === "kanban" && (
          <TaskKanbanView
            tasks={filteredTasks}
            rkAnggotaList={rkAnggotaList}
            isLoading={isLoading}
            onEdit={handleEdit}
            onDelete={handleDelete}
          />
        )}

        {activeView === "calendar" && (
          <TaskCalendarView
            tasks={filteredTasks}
            rkAnggotaList={rkAnggotaList}
            isLoading={isLoading}
            onEdit={handleEdit}
            onDelete={handleDelete}
          />
        )}

        {activeView === "gantt" && (
          <TaskGanttView
            tasks={filteredTasks}
            rkAnggotaList={rkAnggotaList}
            isLoading={isLoading}
            onEdit={handleEdit}
            onDelete={handleDelete}
          />
        )}

        {/* Create Dialog */}
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Tambah Task Baru</DialogTitle>
              <DialogDescription>
                Tambahkan task pekerjaan baru untuk RK Anggota
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="rkAnggotaId">
                    RK Anggota <span className="text-red-500">*</span>
                  </Label>
                  <Select
                    value={form.rkAnggotaId}
                    onValueChange={(val) =>
                      handleFormChange("rkAnggotaId", val)
                    }
                  >
                    <SelectTrigger id="rkAnggotaId">
                      <SelectValue placeholder="Pilih RK Anggota" />
                    </SelectTrigger>
                    <SelectContent>
                      {rkAnggotaList.map((rk: any) => (
                        <SelectItem key={rk.id} value={rk.id}>
                          {rk.code} - {rk.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="code">
                    Code <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="code"
                    value={form.code}
                    onChange={(e) => handleFormChange("code", e.target.value)}
                    placeholder="T-001"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="name">
                  Nama Task <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="name"
                  value={form.name}
                  onChange={(e) => handleFormChange("name", e.target.value)}
                  placeholder="Nama task"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Deskripsi</Label>
                <Textarea
                  id="description"
                  value={form.description}
                  onChange={(e) =>
                    handleFormChange("description", e.target.value)
                  }
                  placeholder="Deskripsi task (opsional)"
                  rows={3}
                />
              </div>
              <div className="grid grid-cols-4 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="status">Status</Label>
                  <Select
                    value={form.status}
                    onValueChange={(val) => handleFormChange("status", val)}
                  >
                    <SelectTrigger id="status">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {statusOptions.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="bobot">Bobot (%)</Label>
                  <Input
                    id="bobot"
                    type="number"
                    min="0"
                    max="100"
                    value={form.bobot}
                    onChange={(e) => handleFormChange("bobot", e.target.value)}
                    placeholder="0-100"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="startDate">Tanggal Mulai</Label>
                  <Input
                    id="startDate"
                    type="date"
                    value={form.startDate}
                    onChange={(e) =>
                      handleFormChange("startDate", e.target.value)
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="dueDate">Tanggal Selesai</Label>
                  <Input
                    id="dueDate"
                    type="date"
                    value={form.dueDate}
                    onChange={(e) =>
                      handleFormChange("dueDate", e.target.value)
                    }
                  />
                </div>
              </div>
              {formError && <p className="text-sm text-red-600">{formError}</p>}
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setCreateOpen(false)}
                disabled={isSubmitting}
              >
                Batal
              </Button>
              <Button onClick={submitCreate} disabled={isSubmitting}>
                {isSubmitting && (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                )}
                Simpan
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Edit Dialog */}
        <Dialog open={editOpen} onOpenChange={setEditOpen}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Edit Task</DialogTitle>
              <DialogDescription>
                Ubah informasi task pekerjaan
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-code">
                    Code <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="edit-code"
                    value={form.code}
                    onChange={(e) => handleFormChange("code", e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-status">Status</Label>
                  <Select
                    value={form.status}
                    onValueChange={(val) => handleFormChange("status", val)}
                  >
                    <SelectTrigger id="edit-status">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {statusOptions.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-name">
                  Nama Task <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="edit-name"
                  value={form.name}
                  onChange={(e) => handleFormChange("name", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-description">Deskripsi</Label>
                <Textarea
                  id="edit-description"
                  value={form.description}
                  onChange={(e) =>
                    handleFormChange("description", e.target.value)
                  }
                  rows={3}
                />
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-bobot">Bobot (%)</Label>
                  <Input
                    id="edit-bobot"
                    type="number"
                    min="0"
                    max="100"
                    value={form.bobot}
                    onChange={(e) => handleFormChange("bobot", e.target.value)}
                    placeholder="0-100"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-startDate">Tanggal Mulai</Label>
                  <Input
                    id="edit-startDate"
                    type="date"
                    value={form.startDate}
                    onChange={(e) =>
                      handleFormChange("startDate", e.target.value)
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-dueDate">Tanggal Selesai</Label>
                  <Input
                    id="edit-dueDate"
                    type="date"
                    value={form.dueDate}
                    onChange={(e) =>
                      handleFormChange("dueDate", e.target.value)
                    }
                  />
                </div>
              </div>
              {formError && <p className="text-sm text-red-600">{formError}</p>}
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setEditOpen(false)}
                disabled={isSubmitting}
              >
                Batal
              </Button>
              <Button onClick={submitEdit} disabled={isSubmitting}>
                {isSubmitting && (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                )}
                Simpan Perubahan
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Dialog */}
        <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Hapus Task</DialogTitle>
              <DialogDescription>
                Apakah Anda yakin ingin menghapus task &quot;
                {selectedTask?.name}&quot;? Tindakan ini tidak dapat dibatalkan.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setDeleteOpen(false)}
                disabled={isSubmitting}
              >
                Batal
              </Button>
              <Button
                variant="destructive"
                onClick={submitDelete}
                disabled={isSubmitting}
              >
                {isSubmitting && (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                )}
                Hapus
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AppShell>
  );
}
