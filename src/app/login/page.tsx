import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in · Financial dashboard" };

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-sm flex-col justify-center px-6">
      <h1 className="text-2xl font-semibold">Sign in</h1>
      <p className="mt-2 text-sm text-zinc-600">This dashboard has one owner. There is no sign-up page.</p>
      <LoginForm />
    </main>
  );
}
