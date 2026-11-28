import type { ObjectId } from "mongodb";

export const MAX_ACTIVE_CHECKOUTS = 3;
export const LOAN_DAYS = 2;

export const PLATFORMS = ["PS5", "PS4", "Xbox Series", "Xbox One", "Switch", "PC", "iOS", "Android"] as const;
export const REGIONS = ["EU", "US", "JP", "KR", "CN", "Global"] as const;

export type KitType = "device" | "account";
export type Role = "admin" | "tester";

export type DeviceSpecs = {
  model: string;
  firmware: string;
  serial: string;
};

export type AccountSpecs = {
  service: string;
  handle: string;
  environment: string;
  vaultRef: string;
};

export type Holder = {
  checkoutId: ObjectId;
  testerId: ObjectId;
  name: string;
  dueAt: Date;
};

type KitBase = {
  _id: ObjectId;
  tag: string;
  name: string;
  platform: string;
  region: string;
  languages: string[];
  condition: number;
  notes: string;
  addedAt: Date;
  holder: Holder | null;
};

export type DeviceKit = KitBase & { type: "device"; specs: DeviceSpecs };
export type AccountKit = KitBase & { type: "account"; specs: AccountSpecs };
export type Kit = DeviceKit | AccountKit;

export type User = {
  _id: ObjectId;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  location: string;
  role: Role;
  passwordHash: string | null;
  registeredAt: Date;
  activeCount: number;
};

export type KitSnapshot = {
  _id: ObjectId;
  tag: string;
  name: string;
  type: KitType;
  platform: string;
};

export type TesterSnapshot = {
  _id: ObjectId;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
};

export type Checkout = {
  _id: ObjectId;
  kit: KitSnapshot;
  tester: TesterSnapshot;
  active: boolean;
  checkedOutAt: Date;
  dueAt: Date;
  returnedAt: Date | null;
  checkedOutBy: { _id: ObjectId; name: string };
  returnedBy: { _id: ObjectId; name: string } | null;
};

export type Counter = { _id: string; seq: number };

export type FormState = { error?: string; ok?: string } | null;
