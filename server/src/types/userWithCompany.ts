import { ICompany } from "../models/company/company.model";
import { IUser } from "../models/user.model";
import { CompanyView } from "../services/v1/admin/implementation/adminService";

export type IUserWithCompany = Omit<IUser, "company"> & {
  company?: ICompany | null;
};
export type UserWithCompanyView = Omit<IUserWithCompany, "company"> & {
  company?: CompanyView | null;
};
