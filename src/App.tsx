import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppLayout } from "@/layouts/AppLayout";
import { AddPurchasePage } from "@/pages/AddPurchasePage";
import { CreditLedgerPage } from "@/pages/CreditLedgerPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { PaymentsPage } from "@/pages/PaymentsPage";
import { PurchaseDetailPage } from "@/pages/PurchaseDetailPage";
import { PurchasesPage } from "@/pages/PurchasesPage";
import { ReportsPage } from "@/pages/ReportsPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { StoresPage } from "@/pages/StoresPage";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="purchases" element={<PurchasesPage />} />
          <Route path="purchases/new" element={<AddPurchasePage />} />
          <Route path="purchases/:purchaseId" element={<PurchaseDetailPage />} />
          <Route path="ledger" element={<CreditLedgerPage />} />
          <Route path="stores" element={<StoresPage />} />
          <Route path="payments" element={<PaymentsPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="customers" element={<Navigate to="/stores" replace />} />
          <Route path="customers/*" element={<Navigate to="/stores" replace />} />
          <Route path="home" element={<Navigate to="/" replace />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
