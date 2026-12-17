import { IUser } from "../../models/user.model";
import { ICompany } from "../../models/company/company.model";
import { CompanyView } from "../../services/v1/admin/implementation/adminService";

export interface IUserWithCompany extends Omit<IUser, "company"> {
  company: ICompany;
}

export type UserWithCompanyView = Omit<IUserWithCompany, "company"> & {
  company?: CompanyView | null;
};
