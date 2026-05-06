export interface TaskItemProps {
  id: string;
  rkAnggotaId: string;
  code: string;
  name: string;
  description?: string;
  status: string;
  jenisTask?: string;
  jumlahTarget?: number;
  satuanTarget?: string;
  buktiUrl?: string;
  buktiFilePath?: string;
  startDate?: Date;
  dueDate?: Date;
  completedAt?: Date;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
  rkAnggota?: {
    id: string;
    name: string;
    pegawai?: {
      id: string;
      namaLengkap: string;
      nip: string;
    };
  };
}

export class TaskItem {
  private props: TaskItemProps;

  constructor(props: TaskItemProps) {
    this.props = props;
    this.validate();
  }

  private validate(): void {
    if (!this.props.code || this.props.code.trim().length === 0) {
      throw new Error("TaskItem code is required");
    }
    if (!this.props.name || this.props.name.trim().length === 0) {
      throw new Error("TaskItem name is required");
    }
  }

  get id(): string {
    return this.props.id;
  }
  get rkAnggotaId(): string {
    return this.props.rkAnggotaId;
  }
  get code(): string {
    return this.props.code;
  }
  get name(): string {
    return this.props.name;
  }
  get description(): string | undefined {
    return this.props.description;
  }
  get status(): string {
    return this.props.status;
  }
  get jenisTask(): string | undefined {
    return this.props.jenisTask;
  }
  get jumlahTarget(): number | undefined {
    return this.props.jumlahTarget;
  }
  get satuanTarget(): string | undefined {
    return this.props.satuanTarget;
  }
  get buktiUrl(): string | undefined {
    return this.props.buktiUrl;
  }
  get buktiFilePath(): string | undefined {
    return this.props.buktiFilePath;
  }
  get startDate(): Date | undefined {
    return this.props.startDate;
  }
  get dueDate(): Date | undefined {
    return this.props.dueDate;
  }
  get completedAt(): Date | undefined {
    return this.props.completedAt;
  }
  get sortOrder(): number {
    return this.props.sortOrder;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }
  get deletedAt(): Date | undefined {
    return this.props.deletedAt;
  }

  get isDeleted(): boolean {
    return this.props.deletedAt !== undefined && this.props.deletedAt !== null;
  }

  update(updates: Partial<Omit<TaskItemProps, "id" | "createdAt">>): TaskItem {
    return new TaskItem({ ...this.props, ...updates, updatedAt: new Date() });
  }

  softDelete(): TaskItem {
    if (this.props.deletedAt) throw new Error("TaskItem is already deleted");
    return new TaskItem({
      ...this.props,
      deletedAt: new Date(),
      updatedAt: new Date(),
    });
  }

  restore(): TaskItem {
    if (!this.props.deletedAt) throw new Error("TaskItem is not deleted");
    return new TaskItem({
      ...this.props,
      deletedAt: undefined,
      updatedAt: new Date(),
    });
  }

  toJSON(): TaskItemProps {
    return { ...this.props };
  }
}
