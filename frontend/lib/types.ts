export type Role = "admin" | "technician" | "staff";
export type EquipmentStatus = "operational" | "under_repair" | "retired";
export type TicketStatus = "reported" | "assigned" | "fixed";
export type Priority = "low" | "medium" | "high" | "critical";

export interface User {
  id: number;
  name: string;
  role: Role;
}
export interface Equipment {
  id: number;
  asset_tag: string;
  name: string;
  category: string;
  manufacturer: string;
  model: string;
  serial_number: string;
  department: string;
  status: EquipmentStatus;
  calibration_interval_days: number;
  last_calibrated_on: string;
  next_calibration_on: string;
}
export interface AuditEvent {
  id: number;
  action: string;
  detail: string;
  at: string;
  actor: User;
}
export interface Service {
  id: number;
  kind: "calibration" | "preventive" | "repair";
  performed_on: string;
  performed_by: User;
  notes: string;
}
export interface Ticket {
  id: number;
  title: string;
  description: string;
  priority: Priority;
  status: TicketStatus;
  out_of_service: boolean;
  equipment: Pick<Equipment, "id" | "asset_tag" | "name" | "department">;
  reported_by: User;
  assigned_to: User | null;
  reported_at: string;
  assigned_at: string | null;
  fixed_at: string | null;
  resolution: string | null;
}
export type TicketDetail = Ticket & { history: AuditEvent[] };
export type EquipmentDetail = Equipment & {
  services: Service[];
  tickets: Ticket[];
  history: AuditEvent[];
};
export interface Dashboard {
  equipment_total: number;
  under_repair: number;
  open_tickets: number;
  calibration_overdue: number;
  calibration_due_soon: number;
  mean_repair_hours: number | null;
  downtime_hours: number;
  downtime_by_department: { department: string; hours: number }[];
  upcoming_calibrations: Equipment[];
}
