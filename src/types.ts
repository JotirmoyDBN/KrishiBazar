import { Timestamp } from 'firebase/firestore';

export type UserRole = 'farmer' | 'buyer' | 'admin';
export type VerificationStatus = 'pending' | 'verified' | 'rejected';
export type OrderStatus = 'pending' | 'accepted' | 'rejected' | 'completed';
export type ProductStatus = 'active' | 'sold';

export interface UserProfile {
  id: string;
  full_name: string;
  phone_number: string;
  nID_number?: string;
  role: UserRole;
  district?: string;
  upazila?: string;
  verified_status: VerificationStatus;
  rating_avg?: number;
  created_at: Timestamp;
}

export interface Product {
  id: string;
  farmer_id: string;
  product_name: string;
  category: string;
  quantity: number;
  unit: string;
  price_per_unit: number;
  district: string;
  upazila: string;
  harvest_date: Timestamp;
  status: ProductStatus;
  image_urls?: string[];
  created_at: Timestamp;
}

export interface Order {
  id: string;
  buyer_id: string;
  farmer_id: string;
  product_id: string;
  quantity_ordered: number;
  agreed_price: number;
  status: OrderStatus;
  pickup_date?: Timestamp;
  created_at: Timestamp;
}

export interface Message {
  id: string;
  sender_id: string;
  receiver_id: string;
  order_id: string;
  content: string;
  is_read: boolean;
  sent_at: Timestamp;
}

export interface Rating {
  id: string;
  user_id: string;
  rater_id: string;
  order_id: string;
  score: number;
  review_text?: string;
  created_at: Timestamp;
}

export interface NIDVerification {
  id: string;
  user_id: string;
  nid_front_url: string;
  nid_back_url: string;
  status: VerificationStatus;
  admin_note?: string;
  reviewed_at?: Timestamp;
  created_at: Timestamp;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string;
    email?: string | null;
    emailVerified?: boolean;
    isAnonymous?: boolean;
    tenantId?: string | null;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}
