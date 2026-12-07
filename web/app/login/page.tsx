import SignInButton from "@/components/SignInButton";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <main className="center">
      <h1>KidTube</h1>
      <p>Manage what plays on the TV.</p>
      <SignInButton />
      {error && <p className="error">{error}</p>}
    </main>
  );
}
