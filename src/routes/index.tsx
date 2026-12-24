import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { Button } from "#/components/ui/button";
import { getSessionUser } from "#/functions/auth.functions";

export const Route = createFileRoute("/")({
  beforeLoad: async () => {
    const user = await getSessionUser();
    if (user) {
      throw redirect({ to: "/space" });
    }
  },
  component: Home,
});

const MOODS = [
  { src: "/moods/happy.webp", alt: "Happy" },
  { src: "/moods/dancing.webp", alt: "Dancing" },
  { src: "/moods/bored.webp", alt: "Bored" },
  { src: "/moods/sad.webp", alt: "Sad" },
  { src: "/moods/angry.webp", alt: "Angry" },
  { src: "/moods/sleepy.webp", alt: "Sleepy" },
  { src: "/moods/tired.webp", alt: "Tired" },
];

function Home() {
  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-6 py-16 text-center">
        <div className="mb-8 flex flex-wrap items-center justify-center gap-3 sm:gap-4">
          {MOODS.map((mood) => (
            <img
              key={mood.alt}
              src={mood.src}
              alt={mood.alt}
              width={56}
              height={56}
              loading="eager"
              decoding="async"
              className="size-12 rounded-2xl object-contain sm:size-14"
            />
          ))}
        </div>

        <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-5xl">
          Know how your people feel.
        </h1>

        <p className="mt-4 max-w-md text-base text-muted-foreground sm:text-lg">
          Share your mood in one tap and stay quietly in sync with the people
          you bond with.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Button size="lg" asChild>
            <Link to="/signup">Get started</Link>
          </Button>
          <Button variant="outline" size="lg" asChild>
            <Link to="/login">I have an account</Link>
          </Button>
        </div>
      </main>
    </div>
  );
}
