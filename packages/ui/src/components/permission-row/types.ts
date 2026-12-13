export type PermissionRowProps = {
  title: string;
  reason: string;
  status: string;
  actionLabel: string;
  actionable: boolean;
  onRequest: () => void;
};
