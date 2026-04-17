import { ProfileSetupForm } from "@/components/profile/profile-setup-form";

export default function ProfileSetupPage() {
  return (
    <div className="flex flex-col items-center">
      <div className="w-full max-w-xl">
        <ProfileSetupForm />
      </div>
    </div>
  );
}
