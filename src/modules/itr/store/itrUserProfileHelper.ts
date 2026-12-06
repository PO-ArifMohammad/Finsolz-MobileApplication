import { authStorage } from "@/modules/authentication/services/authStorage";
import type { ItrPersonalInfo } from "../itr-filing/types/itrFiling.types";

interface AuthUserProfile {
  pan?: string;
  panNumber?: string;
  aadhaar?: string;
  aadhaarNumber?: string;
  name?: string;
  fullName?: string;
  dob?: string;
  dateOfBirth?: string;
  mobile?: string;
  mobileNumber?: string;
  email?: string;
  address?: string;
  addressLine1?: string;
  city?: string;
  state?: string;
  pincode?: string;
  pinCode?: string;
}

export function populatePersonalInfoFromAuth(
  cur: ItrPersonalInfo
): ItrPersonalInfo {
  try {
    const p = authStorage.getUser() as AuthUserProfile | null;
    if (!p) return cur;
    return {
      ...cur,
      pan: cur.pan || p.pan || p.panNumber || "",
      aadhaar: cur.aadhaar || p.aadhaar || p.aadhaarNumber || "",
      name: cur.name || p.name || p.fullName || "",
      dob: cur.dob || p.dob || p.dateOfBirth || "",
      mobile: cur.mobile || p.mobileNumber || p.mobile || "",
      email: cur.email || p.email || "",
      address: cur.address || p.address || p.addressLine1 || "",
      city: cur.city || p.city || "",
      state: cur.state || p.state || "",
      pincode: cur.pincode || p.pincode || p.pinCode || "",
      isAutoVerified: Boolean(cur.pan || p.pan || p.panNumber),
    };
  } catch {
    return cur;
  }
}
