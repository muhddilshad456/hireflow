export interface VerificationFormData {
  companyName: string;
  regNumber: string;
  email: string;
  phone: string;
  website?: string;
  address: string;
  description: string;
  country: string;
  state: string;
  city: string;
  zip: string;
  profilePicture?: string;
  document?: { name: string } | null;
}
