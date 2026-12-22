import { createFileRoute, Link, redirect } from '@tanstack/react-router'
import { Bell, Lock, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { MOOD_IMAGE_URLS, MOODS, type Mood } from '#/components/space/mood'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '#/components/ui/accordion'
import { Button } from '#/components/ui/button'
import { sessionUserQueryOptions } from '#/lib/queries'

export const Route = createFileRoute('/')({
  beforeLoad: async ({ context }) => {
    const user = await context.queryClient.ensureQueryData(
      sessionUserQueryOptions,
    )
    if (user) {
      throw redirect({ to: '/space' })
    }
  },
  component: LandingPage,
})

const MOOD_LABELS: Record<Mood, string> = {
  happy: 'Happy',
  sad: 'Sad',
  angry: 'Angry',
  bored: 'Bored',
}

const BENEFITS = [
  {
    icon: Sparkles,
    title: 'Instant mood sharing',
    description:
      'Pick how you feel in one tap and your bonded circle sees the update live without a long message.',
  },
  {
    icon: Lock,
    title: 'Exclusive Bonds',
    description:
      'Keep multiple bonds open or lock an Exclusive Bond so only the person you choose can connect.',
  },
  {
    icon: Bell,
    title: 'Quiet push alerts',
    description:
      'Receive a single clean notification line the moment someone you care about changes their mood.',
  },
]

const STEPS = [
  {
    step: '01',
    title: 'Create your space',
    description:
      'Sign up in seconds, pick a username, and upload a square profile photo.',
  },
  {
    step: '02',
    title: 'Send a bond request',
    description:
      'Search by name or username and decide if the bond should stay open or become exclusive.',
  },
  {
    step: '03',
    title: 'Share moods live',
    description:
      'Tap a mood whenever your day shifts and check back through the last 24 hours of history.',
  },
]

const FAQS = [
  {
    q: 'What is an Exclusive Bond?',
    a: 'When you send a bond request, you can mark it as Exclusive. Once accepted, that person cannot send or receive other bond requests until the bond ends.',
  },
  {
    q: 'Can I bond with more than one person?',
    a: 'Yes. Standard bonds stay open so you can connect with multiple people unless you accept an Exclusive Bond.',
  },
  {
    q: 'How long is mood history kept?',
    a: 'Knowmood keeps a rolling 24 hour timeline so your space stays light, current, and focused on today.',
  },
  {
    q: 'Is Knowmood free to use?',
    a: 'Yes. Create an account, invite your people, and enable push alerts at no cost.',
  },
]

function LandingPage() {
  const [previewMood, setPreviewMood] = useState<Mood>('happy')

  return (
    <main className="min-h-dvh bg-background text-foreground">
      {/* Hero */}
      <section className="mx-auto flex w-full max-w-5xl flex-col items-center px-6 pt-28 pb-20 text-center md:pt-36 md:pb-28">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-muted/50 px-3 py-1 text-xs font-medium text-muted-foreground">
          <span className="size-2 rounded-full bg-emerald-500" />
          Live mood updates for your closest circle
        </div>

        <h1 className="max-w-3xl text-balance text-4xl font-semibold tracking-tight md:text-6xl">
          Know how your people feel without asking
        </h1>

        <p className="mt-5 max-w-xl text-pretty text-base text-muted-foreground md:text-lg">
          Knowmood is a quiet space for close friends and partners to share live
          moods, build Exclusive Bonds, and get gentle push alerts in real time.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Button size="lg" asChild>
            <Link to="/signup">Create your space</Link>
          </Button>
          <Button size="lg" variant="outline" asChild>
            <Link to="/login">Sign in</Link>
          </Button>
        </div>

        <p className="mt-4 text-xs text-muted-foreground">
          Free to start. Works on mobile and desktop as a PWA.
        </p>

        {/* Interactive Mood Preview */}
        <div className="mt-12 w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-sm">
          <div className="flex flex-col items-center gap-4">
            <img
              src={MOOD_IMAGE_URLS[previewMood]}
              alt={MOOD_LABELS[previewMood]}
              width={96}
              height={96}
              className="size-24 object-contain"
            />
            <div className="space-y-1">
              <p className="text-lg font-semibold">
                {MOOD_LABELS[previewMood]}
              </p>
              <p className="text-xs text-muted-foreground">
                Tap a mood below to preview your live status
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              {MOODS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPreviewMood(m)}
                  className={
                    previewMood === m
                      ? 'flex items-center gap-1.5 rounded-full border border-primary bg-primary/10 px-3 py-1.5 text-sm font-medium text-foreground transition-colors'
                      : 'flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground'
                  }
                >
                  <img
                    src={MOOD_IMAGE_URLS[m]}
                    alt={MOOD_LABELS[m]}
                    className="size-4 object-contain"
                  />
                  {MOOD_LABELS[m]}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Tagline Reveal */}
      <section className="border-y border-border bg-muted/30 px-6 py-20 text-center">
        <p className="mx-auto max-w-2xl text-balance text-2xl font-semibold tracking-tight md:text-4xl">
          One tap says more than a dozen unread texts.
        </p>
      </section>

      {/* Benefits */}
      <section className="mx-auto w-full max-w-5xl px-6 py-20 md:py-24">
        <div className="mb-12 max-w-xl space-y-2">
          <h2 className="text-balance text-3xl font-semibold tracking-tight">
            Built for quiet connection
          </h2>
          <p className="text-pretty text-base text-muted-foreground">
            No feeds, no likes, and no noise. Just the people who matter most.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {BENEFITS.map(({ icon: Icon, title, description }) => (
            <div
              key={title}
              className="rounded-2xl border border-border bg-card p-6"
            >
              <div className="mb-4 flex size-10 items-center justify-center rounded-xl bg-muted text-foreground">
                <Icon className="size-5" />
              </div>
              <h3 className="text-lg font-medium">{title}</h3>
              <p className="mt-2 text-pretty text-sm text-muted-foreground">
                {description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section className="border-t border-border px-6 py-20 md:py-24">
        <div className="mx-auto w-full max-w-5xl">
          <div className="mb-12 max-w-xl space-y-2">
            <h2 className="text-balance text-3xl font-semibold tracking-tight">
              How Knowmood works
            </h2>
            <p className="text-pretty text-base text-muted-foreground">
              Three simple steps to stay close throughout the day.
            </p>
          </div>

          <div className="grid gap-8 md:grid-cols-3">
            {STEPS.map((item) => (
              <div key={item.step} className="space-y-2">
                <p className="text-xs font-semibold text-muted-foreground">
                  {item.step}
                </p>
                <h3 className="text-lg font-medium">{item.title}</h3>
                <p className="text-pretty text-sm text-muted-foreground">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="border-t border-border px-6 py-20 md:py-24">
        <div className="mx-auto w-full max-w-2xl">
          <h2 className="mb-8 text-center text-balance text-3xl font-semibold tracking-tight">
            Frequently asked questions
          </h2>

          <Accordion type="single" collapsible className="w-full">
            {FAQS.map((faq, idx) => (
              <AccordionItem key={faq.q} value={`faq-${idx}`}>
                <AccordionTrigger>{faq.q}</AccordionTrigger>
                <AccordionContent className="text-muted-foreground">
                  {faq.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

      {/* Final CTA */}
      <section className="border-t border-border bg-muted/30 px-6 py-20 text-center">
        <div className="mx-auto max-w-xl space-y-5">
          <h2 className="text-balance text-3xl font-semibold tracking-tight md:text-4xl">
            Start sharing moods with your people today
          </h2>
          <p className="text-pretty text-base text-muted-foreground">
            Create your free Knowmood space in seconds and invite your partner
            or closest friends.
          </p>
          <div className="pt-2">
            <Button size="lg" asChild>
              <Link to="/signup">Create your space</Link>
            </Button>
          </div>
        </div>
      </section>
    </main>
  )
}
