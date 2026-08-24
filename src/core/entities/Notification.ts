/**
 * Modul: Entity: Notification
 * Tanggung jawab: Model domain Notification — immutable, tanpa soft-delete.
 */

export interface NotificationProps {
  id: string;
  userId: string;
  title: string;
  message: string;
  isRead: boolean;
  link: string | null;
  createdAt: Date;
}

/** Entity domain Notification; immutable setelah dibuat. */
export class Notification {
  private props: NotificationProps;

  constructor(props: NotificationProps) {
    this.props = props;
  }

  get id() { return this.props.id; }
  get userId() { return this.props.userId; }
  get title() { return this.props.title; }
  get message() { return this.props.message; }
  get isRead() { return this.props.isRead; }
  get link() { return this.props.link; }
  get createdAt() { return this.props.createdAt; }

  /** Kembalikan instance baru dengan isRead = true. */
  markRead(): Notification {
    return new Notification({ ...this.props, isRead: true });
  }

  /** Serialisasi ke plain object untuk respons HTTP. */
  toJSON() {
    return {
      id: this.props.id,
      userId: this.props.userId,
      title: this.props.title,
      message: this.props.message,
      isRead: this.props.isRead,
      link: this.props.link,
      createdAt: this.props.createdAt,
    };
  }
}
