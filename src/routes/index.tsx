import { createFileRoute, Link, redirect } from '@tanstack/react-router'
import { Button } from '#/components/ui/button'
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '#/components/ui/card'
import { getSessionUser } from '#/functions/auth.functions'

export const Route = createFileRoute('/')({
  beforeLoad: async () => {
    const user = await getSessionUser()
    if (user) {
      throw redirect({ to: '/space' })
    }
  },
  component: Home,
})

function Home() {
  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <div className="w-full max-w-md">
        <Card>
          <CardHeader>
            <CardTitle>Knowmood</CardTitle>
            <CardDescription>Sign in or create an account to open your space.</CardDescription>
          </CardHeader>
          <CardFooter className='flex gap-2'>
            <Button>
              <Link to="/login">Login</Link>
            </Button>
            <Button variant="outline"> 
              <Link to="/signup">Sign Up</Link>
            </Button>
          </CardFooter>
        </Card>
      </div>
    </main>
  )
}
