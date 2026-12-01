import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Analytics } from "@vercel/analytics/react";
import { AboutPage } from "./pages/AboutPage";
import { AdminPage } from "./pages/AdminPage";
import { AuthPage } from "./pages/AuthPage";
import { CheckInboxPage } from "./pages/CheckInboxPage";
import { CompleteProfilePage } from "./pages/CompleteProfilePage";
import { ForgotPasswordPage } from "./pages/ForgotPasswordPage";
import { PostsPage } from "./pages/PostsPage";
import { PrivacyPage } from "./pages/PrivacyPage";
import { ProfilePage } from "./pages/ProfilePage";
import { RateUniversityPage } from "./pages/RateUniversityPage";
import { ResetPasswordPage } from "./pages/ResetPasswordPage";
import { RulesPage } from "./pages/RulesPage";
import { TermsPage } from "./pages/TermsPage";
import { UniversityReviewsPage } from "./pages/UniversityReviewsPage";
import { VerifyEduPage } from "./pages/VerifyEduPage";
import { WriteReviewPage } from "./pages/WriteReviewPage";
import "./styles/index.css";

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Root element #root not found.");
}

createRoot(rootElement).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<AuthPage />} />
        <Route path="/posts" element={<PostsPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/write-review" element={<WriteReviewPage />} />
        <Route path="/university-reviews" element={<UniversityReviewsPage />} />
        <Route path="/rate-university" element={<RateUniversityPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/check-email" element={<CheckInboxPage mode="signup" />} />
        <Route
          path="/check-reset-email"
          element={<CheckInboxPage mode="reset" />}
        />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/complete-profile" element={<CompleteProfilePage />} />
        <Route path="/verify-edu" element={<VerifyEduPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/rules" element={<RulesPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Analytics />
    </BrowserRouter>
  </StrictMode>,
);
