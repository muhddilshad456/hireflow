import { Routes, Route } from "react-router-dom";
import Login from "../../../features/admin/auth/pages/Login";
import { AdminLayout } from "./AdminLayout";
import { CompanyManagement } from "../../../features/admin/company-management/pages/CompanyMangement";
import { UserManagement } from "../../../features/admin/user-management/pages/UserManagement";
import { NotFound } from "../../../features/shared/pages/NotFound";
import ForgotPassword from "../../../features/admin/auth/pages/ForgotPassword";
import ResetPassword from "../../../features/admin/auth/pages/ResetPassword";
import ProtectedRoute from "../../../routes/ProtectedRoute";
import PublicRoute from "../../../routes/PublicRoute";
import { CompanyApprovalManagement } from "../../../features/admin/company-management/pages/CompanyApprovalManagement";
import CompanyDetailsReview from "../../../features/admin/company-management/pages/CompanyReqDetails";
import { CompanyEditReqManagement } from "../../../features/admin/company-management/pages/CompanyEditReqManagement";
import JobDetailsPage from "../../../features/admin/job-management/pages/JobDetails";
import { CompanyDetailsPage } from "../../../features/admin/company-management/pages/CompanyDetails";
import { JobManagement } from "../../../features/admin/job-management/pages/JobManagement";
import NotificationsPage from "../../../features/shared/pages/NotificationPage";
import AdminProfilePage from "../../../features/admin/profile/pages/AdminProfilePage";
import { Dashboard } from "../../../features/admin/dashboard/pages/DashBoard";
import { TransactionManagement } from "../../../features/admin/transactions/pages/Transactions";

const AdminRoutes = () => {
  return (
    <>
      <Routes>
        <Route element={<PublicRoute />}>
          <Route path="login" element={<Login />} />
          <Route path="forgot-password" element={<ForgotPassword />} />
          <Route path="reset-password" element={<ResetPassword />} />
        </Route>
        <Route
          element={
            <ProtectedRoute
              allowedRoles={["admin"]}
              redirectTo="/admin/login"
            />
          }
        >
          <Route path="/" element={<AdminLayout />}>
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="companies" element={<CompanyManagement />} />
            <Route path="company/:id" element={<CompanyDetailsPage />} />
            <Route
              path="companies-verify-requests"
              element={<CompanyApprovalManagement />}
            />
            <Route
              path="companies-edit-requests"
              element={<CompanyEditReqManagement />}
            />
            <Route
              path="/companies-verify-request/:id"
              element={<CompanyDetailsReview />}
            />
            <Route path="users" element={<UserManagement />} />
            <Route path="transactions" element={<TransactionManagement />} />
            <Route path="jobs" element={<JobManagement />} />
            <Route path="job/:id" element={<JobDetailsPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="profile" element={<AdminProfilePage />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Route>
      </Routes>
    </>
  );
};

export default AdminRoutes;
